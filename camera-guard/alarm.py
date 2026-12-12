"""الصفارة وحفظ الإنذارات (صورة + ملف وصف)."""
import json, math, os, shutil, struct, subprocess, sys, threading, time, urllib.request, uuid, wave
from pathlib import Path

OUT = Path(__file__).parent / "data" / "alerts"      # يضبطها التطبيق
COOLDOWN = 10.0
_last: dict = {}
HOOKS: list = []          # دوال تُستدعى عند كل إنذار: (id, camera, jpg_path, settings)


def _wav():
    OUT.mkdir(parents=True, exist_ok=True)
    p = OUT.parent / "siren.wav"
    if not p.exists():
        rate = 22050
        with wave.open(str(p), "w") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
            for i in range(rate * 3):
                f = 900 + 500 * math.sin(2 * math.pi * 2 * i / rate)   # صفارة متذبذبة
                w.writeframes(struct.pack("<h", int(20000 * math.sin(2 * math.pi * f * i / rate))))
    return p


def play_siren(settings):
    """يشغّل الصوت على الجهاز و/أو يستدعي رابط صفارة شبكية. يرجع وصف ما حدث."""
    done = []
    p = _wav()
    if sys.platform.startswith("win"):
        import winsound; winsound.PlaySound(str(p), winsound.SND_FILENAME | winsound.SND_ASYNC); done.append("local")
    else:
        for cmd in (["afplay"], ["paplay"], ["aplay", "-q"], ["ffplay", "-nodisp", "-autoexit", "-loglevel", "quiet"]):
            if shutil.which(cmd[0]):
                subprocess.Popen(cmd + [str(p)], stderr=subprocess.DEVNULL); done.append("local"); break
    url = settings.get("siren_url", "")
    if url:
        try: urllib.request.urlopen(url, timeout=2); done.append("url")
        except Exception as e: print("تعذر الاتصال بالصفارة:", e)
    return done


def trigger(frame, cam_name, cam_id, settings):
    """يحفظ الصورة ويطلق الصفارة (إن فُعّلت). يرجع id الإنذار أو None أثناء المهلة."""
    import cv2
    if time.time() - _last.get(cam_id, 0) < COOLDOWN:
        return None
    _last[cam_id] = time.time()
    OUT.mkdir(parents=True, exist_ok=True)
    aid = time.strftime("%Y%m%d-%H%M%S-") + uuid.uuid4().hex[:4]
    cv2.imwrite(str(OUT / f"{aid}.jpg"), frame)
    (OUT / f"{aid}.json").write_text(json.dumps(
        {"id": aid, "ts": time.strftime("%Y-%m-%d %H:%M:%S"), "camera": cam_name, "label": None,
         "siren": bool(settings.get("auto_siren"))}, ensure_ascii=False))
    print(f"🚨 {aid} {cam_name}")
    if settings.get("auto_siren"):
        play_siren(settings)
    for cb in HOOKS:
        threading.Thread(target=cb, args=(aid, cam_name, OUT / f"{aid}.jpg", dict(settings)), daemon=True).start()
    return aid
