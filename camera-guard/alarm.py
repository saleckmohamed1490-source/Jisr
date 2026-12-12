"""الصفارة: صوت على الجهاز + (اختياري) رابط لصفارة ذكية/ريليه + حفظ صورة."""
import math, os, shutil, struct, subprocess, sys, time, urllib.request, wave
from pathlib import Path

SIREN_URL = os.environ.get("SIREN_URL", "")      # مثال: http://192.168.1.50/relay/0?turn=on&timer=10
AUTO_SIREN = os.environ.get("AUTO_SIREN", "1") == "1"
COOLDOWN = 10.0
OUT = Path(__file__).parent / "alerts"
WAV = OUT / "siren.wav"
_last = 0.0


def _make_wav():
    OUT.mkdir(exist_ok=True)
    if WAV.exists():
        return
    rate, secs = 22050, 3
    with wave.open(str(WAV), "w") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
        for i in range(rate * secs):
            f = 900 + 500 * math.sin(2 * math.pi * 2 * i / rate)   # صفارة متذبذبة
            w.writeframes(struct.pack("<h", int(20000 * math.sin(2 * math.pi * f * i / rate))))


def _play():
    _make_wav()
    if sys.platform.startswith("win"):
        import winsound; winsound.PlaySound(str(WAV), winsound.SND_FILENAME | winsound.SND_ASYNC); return
    for cmd in (["afplay"], ["paplay"], ["aplay", "-q"], ["ffplay", "-nodisp", "-autoexit", "-loglevel", "quiet"]):
        if shutil.which(cmd[0]):
            subprocess.Popen(cmd + [str(WAV)]); return
    print("\a[تحذير] لا يوجد مشغّل صوت؛ استخدم SIREN_URL لصفارة خارجية")


def trigger(frame=None, cv2=None, reason="شخص عبر الباب بمشتريات غير مدفوعة"):
    """يرجع True إن أُطلق الإنذار (مع مهلة بين الإنذارات)."""
    global _last
    if time.time() - _last < COOLDOWN:
        return False
    _last = time.time()
    OUT.mkdir(exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    if frame is not None and cv2 is not None:
        cv2.imwrite(str(OUT / f"alarm-{stamp}.jpg"), frame)
    print(f"🚨 {stamp} {reason}")
    if AUTO_SIREN:
        _play()
        if SIREN_URL:
            try: urllib.request.urlopen(SIREN_URL, timeout=2)
            except Exception as e: print("تعذر الاتصال بالصفارة:", e)
    return True
