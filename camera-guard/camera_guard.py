#!/usr/bin/env python3
"""حارس الكاميرا: يراقب الزبائن؛ من أخذ من الرف ولم يدفع ثم عبر الباب => صفارة.

    pip install -r requirements.txt
    python camera_guard.py --source rtsp://user:pass@192.168.1.10/stream --setup   # مرة واحدة: رسم المناطق
    python camera_guard.py --source rtsp://... --show                               # التشغيل
"""
import argparse, json, sys, time
from pathlib import Path

from logic import Config, Detector
import alarm



def setup(cv2, source, CFG):
    cap = cv2.VideoCapture(source); ok, frame = cap.read(); cap.release()
    if not ok: sys.exit("تعذّر قراءة الكاميرا")
    steps = [("منطقة الرفوف: انقر على زواياها ثم اضغط Enter", 3),
             ("منطقة الدفع (الكاشير): انقر على زواياها ثم Enter", 3),
             ("خط الباب: انقر نقطتين فقط", 2),
             ("انقر نقطة واحدة خارج المبنى (لتحديد اتجاه الخروج)", 1)]
    out = []
    for title, need in steps:
        pts = []
        def click(e, x, y, *_):
            if e == cv2.EVENT_LBUTTONDOWN: pts.append([x, y])
        cv2.namedWindow("setup"); cv2.setMouseCallback("setup", click)
        while True:
            img = frame.copy()
            for p in pts: cv2.circle(img, tuple(p), 5, (0, 255, 0), -1)
            cv2.putText(img, title, (10, 30), cv2.FONT_HERSHEY_SIMPLEX, .7, (0, 255, 255), 2)
            cv2.imshow("setup", img)
            k = cv2.waitKey(30)
            if (need in (1, 2) and len(pts) == need) or (k == 13 and len(pts) >= need): break
        out.append(pts)
    CFG.write_text(json.dumps({"shelf": out[0], "checkout": out[1], "exit_line": out[2],
                               "outside_point": out[3][0]}, indent=1))
    print("حُفظت المناطق في", CFG)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", default="0", help="رقم الكاميرا أو رابط RTSP أو ملف فيديو")
    ap.add_argument("--model", default="yolov8n-pose.pt")
    ap.add_argument("--zones", default="zones.json", help="ملف مناطق خاص بكل كاميرا، مثل zones-door1.json")
    ap.add_argument("--setup", action="store_true")
    ap.add_argument("--show", action="store_true", help="عرض الفيديو مع المناطق")
    a = ap.parse_args()
    import cv2
    src = int(a.source) if a.source.isdigit() else a.source
    CFG = Path(a.zones)
    if a.setup: return setup(cv2, src, CFG)
    if not CFG.exists(): sys.exit("شغّل أولًا مع --setup لتحديد المناطق")
    from ultralytics import YOLO
    det = Detector(Config(**json.loads(CFG.read_text())))
    model, cap, prev = YOLO(a.model), cv2.VideoCapture(src), time.time()
    while True:
        ok, frame = cap.read()
        if not ok: time.sleep(1); cap = cv2.VideoCapture(src); continue
        now = time.time(); dt, prev = now - prev, now
        r = model.track(frame, persist=True, classes=[0], verbose=False)[0]
        if r.boxes is not None and r.boxes.id is not None:
            ids = r.boxes.id.int().tolist()
            for i, pid in enumerate(ids):
                x1, y1, x2, y2 = r.boxes.xyxy[i].tolist()
                foot = ((x1 + x2) / 2, y2)
                wr = []
                if r.keypoints is not None:
                    kp, cf = r.keypoints.xy[i].tolist(), r.keypoints.conf[i].tolist()
                    wr = [tuple(kp[j]) for j in (9, 10) if cf[j] > .4]   # المعصمان
                if det.update(pid, foot, wr, dt) == "ALARM":
                    alarm.trigger(r.plot(), cv2)
        if a.show:
            img = r.plot()
            z = det.cfg
            for poly, col in ((z.shelf, (255, 160, 0)), (z.checkout, (0, 200, 0))):
                cv2.polylines(img, [__import__("numpy").array(poly, int)], True, col, 2)
            cv2.line(img, tuple(map(int, z.exit_line[0])), tuple(map(int, z.exit_line[1])), (0, 0, 255), 3)
            cv2.imshow("camera-guard", img)
            if cv2.waitKey(1) == 27: break


if __name__ == "__main__":
    main()
