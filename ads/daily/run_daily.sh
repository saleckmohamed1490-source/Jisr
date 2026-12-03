#!/usr/bin/env bash
# Usage: ads/daily/run_daily.sh YYYY-MM-DD '<rates json {"XOF":..,"SLE":..}>' <fee_pct>
# Builds 3 images + 2 videos from the REAL app (4K), hosts them on Vercel, writes out/<date>/plan.json with URLs.
set -euo pipefail
cd "$(dirname "$0")"
python3 fetch_app.py
python3 build.py "$1" "$2" "${3:-0.001}"
python3 deploy.py "$1"
