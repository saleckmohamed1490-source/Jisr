"""منطق الكشف (بدون أي مكتبات خارجية): من أخذ شيئًا ولم يدفع ثم عبر الباب؟"""
from dataclasses import dataclass, field


def inside(poly, p):
    """هل النقطة داخل المضلع؟ (ray casting)"""
    x, y, n, c = p[0], p[1], len(poly), False
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def side(line, p):
    """+1 / -1 حسب جهة الخط، 0 على الخط"""
    (x1, y1), (x2, y2) = line
    v = (x2 - x1) * (p[1] - y1) - (y2 - y1) * (p[0] - x1)
    return (v > 0) - (v < 0)


@dataclass
class Config:
    shelf: list            # مضلع منطقة الرفوف
    checkout: list         # مضلع منطقة الدفع
    exit_line: list        # [[x1,y1],[x2,y2]] خط الباب
    outside_point: list    # نقطة تقع خارج الباب (لتحديد اتجاه الخروج)
    pick_seconds: float = 0.8      # مدة بقاء اليد عند الرف لنعدّها "أخذ"
    pay_seconds: float = 3.0       # مدة الوقوف عند الدفع لنعدّها "دفع"
    min_pickups: int = 1           # عدد مرات الأخذ قبل الاشتباه


@dataclass
class Person:
    shelf_dwell: float = 0.0
    pickups: int = 0
    pay_dwell: float = 0.0
    last_side: int = 0
    alarmed: bool = False


class Detector:
    def __init__(self, cfg: Config):
        self.cfg = cfg
        self.out_sign = side(cfg.exit_line, cfg.outside_point)
        self.people: dict[int, Person] = {}

    def update(self, pid, foot, wrists, dt):
        """foot=(x,y) قدما الشخص، wrists=[(x,y),...]، dt=الزمن منذ الإطار السابق.
        يرجع 'ALARM' عند عبور الباب بمشتريات غير مدفوعة، وإلا None."""
        c, p = self.cfg, self.people.setdefault(pid, Person())
        # أخذ من الرف: اليد تبقى عند الرف ثم تغادره
        if any(inside(c.shelf, w) for w in wrists):
            p.shelf_dwell += dt
        else:
            if p.shelf_dwell >= c.pick_seconds:
                p.pickups += 1
                p.pay_dwell = 0.0   # أخذ شيئًا جديدًا بعد الدفع => غير مدفوع
            p.shelf_dwell = 0.0
        # الدفع: الوقوف في منطقة الكاشير مدة كافية يصفّر المشتريات
        if inside(c.checkout, foot):
            p.pay_dwell += dt
            if p.pay_dwell >= c.pay_seconds:
                p.pickups = 0
        # عبور الباب إلى الخارج
        s = side(c.exit_line, foot)
        event = None
        if s != 0:
            if p.last_side and s != p.last_side and s == self.out_sign:
                if p.pickups >= c.min_pickups and not p.alarmed:
                    p.alarmed = True
                    event = "ALARM"
            p.last_side = s
        return event

    def forget(self, active_ids):
        for pid in [k for k in self.people if k not in active_ids]:
            # نبقيهم قليلًا لتفادي فقد الهوية؛ تنظيف بسيط عند كثرتهم
            if len(self.people) > 500:
                del self.people[pid]
