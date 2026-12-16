package com.cameraguard.app;

import java.util.List;

/**
 * منطق الحارس الذاتي (الحارس بلا حاسوب): نفس منطق logic.py في نسخة الحاسوب،
 * لكن لشخص واحد فقط (الشخص الذي تراه كاميرا الهاتف في كل لحظة)، بلا أي مكتبات خارجية
 * حتى يُختبر على JVM عادية.
 *
 * الإحداثيات كلها مُطبَّعة (0..1) بالنسبة لإطار الكاميرا: x من اليسار لليمين، y من الأعلى للأسفل.
 */
public class GuardEngine {

    /** نقطة ثنائية الأبعاد. */
    public static final class Pt {
        public final double x, y;
        public Pt(double x, double y) { this.x = x; this.y = y; }
    }

    /** إعداد المناطق والعتبات الزمنية. */
    public static final class Config {
        public List<Pt> shelf;        // مضلع منطقة الرف
        public List<Pt> checkout;     // مضلع منطقة الدفع (اختياري: قد يكون فارغًا)
        public Pt exitA, exitB;       // خط الباب
        public Pt outsidePoint;       // نقطة تقع خارج الباب، لتحديد اتجاه الخروج
        public double pickSeconds = 0.3; // لمسة سريعة تكفي لتُحتسب أخذًا؛ ليس المطلوب إبقاء اليد ثوانٍ طويلة
        public double paySeconds = 3.0;
        public int minPickups = 1;

        public Config(List<Pt> shelf, List<Pt> checkout, Pt exitA, Pt exitB, Pt outsidePoint) {
            this.shelf = shelf; this.checkout = checkout; this.exitA = exitA; this.exitB = exitB;
            this.outsidePoint = outsidePoint;
        }
    }

    private static boolean inside(List<Pt> poly, Pt p) {
        boolean c = false;
        int n = poly.size();
        for (int i = 0; i < n; i++) {
            Pt a = poly.get(i), b = poly.get((i + 1) % n);
            if ((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c;
        }
        return c;
    }

    private static int side(Pt a, Pt b, Pt p) {
        double v = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
        return v > 0 ? 1 : (v < 0 ? -1 : 0);
    }

    private final Config cfg;
    private final int outSign;
    private double shelfDwell = 0, payDwell = 0;
    private int pickups = 0, lastSide = 0;
    private boolean alarmed = false;

    public GuardEngine(Config cfg) {
        this.cfg = cfg;
        this.outSign = side(cfg.exitA, cfg.exitB, cfg.outsidePoint);
    }

    /** يُعاد الضبط لبدء تتبع شخص جديد (مثلًا بعد غياب الشخص عن الإطار بضع ثوانٍ، أو بعد التعامل مع إنذار). */
    public void reset() {
        shelfDwell = 0; payDwell = 0; pickups = 0; lastSide = 0; alarmed = false;
    }

    public boolean isAlarmed() { return alarmed; }
    public int pickups() { return pickups; }

    /**
     * يُرجع إعداد المناطق للتعديل المباشر (مثلًا تحديث مواضع المضلعات كل إطار من تتبع AR
     * حتى تبقى المناطق فوق مكانها الحقيقي رغم حركة الهاتف). التحديث لا يصفّر حالة التتبع الحالية.
     */
    public Config config() { return cfg; }

    /**
     * foot: موضع قدمي الشخص (أو مركز جسمه). wrists: مواضع معصميه. dt: الزمن منذ الإطار السابق (ثوانٍ).
     * يرجع true فقط في اللحظة التي يُطلق فيها الإنذار.
     */
    public boolean update(Pt foot, List<Pt> wrists, double dt) {
        boolean atShelf = false;
        for (Pt w : wrists) if (inside(cfg.shelf, w)) { atShelf = true; break; }
        if (atShelf) {
            shelfDwell += dt;
        } else {
            if (shelfDwell >= cfg.pickSeconds) { pickups++; payDwell = 0; }
            shelfDwell = 0;
        }
        if (cfg.checkout != null && !cfg.checkout.isEmpty() && inside(cfg.checkout, foot)) {
            payDwell += dt;
            if (payDwell >= cfg.paySeconds) pickups = 0;
        }
        int s = side(cfg.exitA, cfg.exitB, foot);
        boolean event = false;
        if (s != 0) {
            if (lastSide != 0 && s != lastSide && s == outSign) {
                if (pickups >= cfg.minPickups && !alarmed) { alarmed = true; event = true; }
            }
            lastSide = s;
        }
        return event;
    }
}
