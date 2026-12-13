#!/usr/bin/env bash
# تشغيل شاشة التلفاز بملء الشاشة (حاسوب صغير على لينكس). الاستخدام: ./tv-kiosk.sh http://IP:8080 [اسم-الشاشة]
URL="${1:?اكتب عنوان الخادم مثل http://192.168.1.10:8080}/tv${2:+?name=$2}"
for b in google-chrome chromium chromium-browser; do
  command -v "$b" >/dev/null && exec "$b" --kiosk --noerrdialogs --disable-infobars --autoplay-policy=no-user-gesture-required "$URL"
done
echo "ثبّت Chrome أو Chromium"; exit 1
