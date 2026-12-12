#!/usr/bin/env bash
# تشغيل/تركيب على لينكس: ./start.sh
cd "$(dirname "$0")"
[ -d venv ] || { python3 -m venv venv && venv/bin/pip install -q -r requirements.txt; }
mkdir -p data
[ -f data/password.txt ] || { read -rsp "اختر كلمة مرور للتطبيق: " p; echo; echo "$p" > data/password.txt; chmod 600 data/password.txt; }
CG_PASSWORD="$(cat data/password.txt)" exec venv/bin/python app.py
