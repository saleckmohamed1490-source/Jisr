"""خيط مراقبة لكل كاميرا: يقرأ الفيديو، يتتبع الأشخاص، ويطبّق منطق logic.py."""
import threading, time

import cv2
import numpy as np

import alarm
from logic import Config, Detector

now, sleep = time.time, time.sleep          # قابلة للاستبدال في الاختبارات
MAX_W = 960                                 # تصغير الإطار لتخفيف الحمل
MIN_FRAME_GAP = 0.12                        # ~8 إطارات/ث كحد أقصى


def load_model():
    from ultralytics import YOLO
    return YOLO("yolov8n-pose.pt")


def _src(s):
    return int(s) if str(s).isdigit() else s


class CameraWorker(threading.Thread):
    def __init__(self, cam, settings_fn, model_factory=None):
        super().__init__(daemon=True)
        self.cam, self.settings_fn, self.model_factory = cam, settings_fn, model_factory
        self.stop_evt = threading.Event()
        self.status, self.people, self.alarms = "جارٍ التشغيل", 0, 0
        self.jpg = None       # آخر إطار مُعلَّم للبث الحي
        self.raw = None       # آخر إطار خام (لصورة الإعداد)

    def stop(self):
        self.stop_evt.set()

    def _config(self, w, h):
        z, s = self.cam["zones"], self.settings_fn()
        sc = lambda pts: [[x * w, y * h] for x, y in pts]
        return Config(shelf=sc(z["shelf"]), checkout=sc(z["checkout"]), exit_line=sc(z["exit_line"]),
                      outside_point=[z["outside_point"][0] * w, z["outside_point"][1] * h],
                      pick_seconds=s["pick_seconds"], pay_seconds=s["pay_seconds"], min_pickups=s["min_pickups"])

    def run(self):
        try:
            self._loop()
        except Exception as e:                      # لا نترك الخيط يموت بصمت
            self.status = f"خطأ: {e}"
            print("worker error", self.cam["name"], repr(e))

    def _loop(self):
        model = (self.model_factory or load_model)()
        cap, det, prev = cv2.VideoCapture(_src(self.cam["source"])), None, now()
        while not self.stop_evt.is_set():
            ok, frame = cap.read()
            if not ok:
                self.status = "إعادة الاتصال بالكاميرا…"
                cap.release(); sleep(2); cap = cv2.VideoCapture(_src(self.cam["source"])); continue
            h, w = frame.shape[:2]
            if w > MAX_W:
                frame = cv2.resize(frame, (MAX_W, int(h * MAX_W / w))); h, w = frame.shape[:2]
            self.raw = frame
            if det is None:
                det = Detector(self._config(w, h))
            t = now(); dt, prev = t - prev, t
            r = model.track(frame, persist=True, classes=[0], verbose=False)[0]
            ids = r.boxes.id.int().tolist() if r.boxes is not None and r.boxes.id is not None else []
            self.people, fired = len(ids), False
            for i, pid in enumerate(ids):
                x1, y1, x2, y2 = r.boxes.xyxy[i].tolist()
                wr = []
                if r.keypoints is not None:
                    kp, cf = r.keypoints.xy[i].tolist(), r.keypoints.conf[i].tolist()
                    wr = [tuple(kp[j]) for j in (9, 10) if cf[j] > .4]
                if det.update(pid, ((x1 + x2) / 2, y2), wr, dt) == "ALARM":
                    fired = True
            img = r.plot()
            c = det.cfg
            cv2.polylines(img, [np.array(c.shelf, int)], True, (255, 160, 0), 2)
            cv2.polylines(img, [np.array(c.checkout, int)], True, (0, 200, 0), 2)
            cv2.line(img, tuple(map(int, c.exit_line[0])), tuple(map(int, c.exit_line[1])), (0, 0, 255), 3)
            if fired:
                if alarm.trigger(img, self.cam["name"], self.cam["id"], self.settings_fn()):
                    self.alarms += 1
                cv2.putText(img, "ALARM", (20, 50), cv2.FONT_HERSHEY_SIMPLEX, 1.4, (0, 0, 255), 4)
            self.jpg = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 70])[1].tobytes()
            self.status = "يعمل"
            gap = MIN_FRAME_GAP - (now() - t)
            if gap > 0: sleep(gap)
        cap.release()
        self.status = "متوقف"
