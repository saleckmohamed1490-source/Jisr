"""فتح مصدر الكاميرا: رابط RTSP/HTTP عادي أو رقم كاميرا، أو كاميرا هاتف تُرسل الإطارات
عبر المتصفح (المصدر عندها "push:<token>"). يوحّد الواجهة (read/release) حتى لا يحتاج
worker.py أو مسار صورة الإعداد لمعرفة الفرق."""
import time

import cv2
import numpy as np

import pushcam

STALE_SECS = 10  # إن لم يرسل الهاتف إطارًا جديدًا منذ هذه المدة نعتبره منقطعًا


def _src(s):
    return int(s) if str(s).isdigit() else s


class PushCapture:
    def __init__(self, token):
        self.token = token

    def read(self):
        item = pushcam.latest_jpg(self.token)
        if not item or time.time() - item[1] > STALE_SECS:
            time.sleep(0.3)
            return False, None
        frame = cv2.imdecode(np.frombuffer(item[0], np.uint8), cv2.IMREAD_COLOR)
        return (frame is not None), frame

    def release(self):
        pass


def open_capture(source):
    s = str(source)
    if s.startswith("push:"):
        return PushCapture(s[5:])
    return cv2.VideoCapture(_src(source))


def read_once(source):
    """لقطة واحدة فقط (لصورة ضبط المناطق)، بلا فتح اتصال دائم."""
    s = str(source)
    if s.startswith("push:"):
        item = pushcam.latest_jpg(s[5:])
        if not item:
            return None
        return cv2.imdecode(np.frombuffer(item[0], np.uint8), cv2.IMREAD_COLOR)
    cap = cv2.VideoCapture(int(s) if s.isdigit() else s)
    frame = None
    for _ in range(5):
        ok, frame = cap.read()
    cap.release()
    return frame
