# Minassa — daily content (2 videos + 3 images / day)

Everything shows the **real Minassa app** (the live `alhawal` Vercel deployment, run locally with demo data from `mock_sb.js`, no real accounts or payment numbers).

| Post | Content | Languages |
|---|---|---|
| img1 | Real "Envoyer" screen + headline | rotates ar → fr → wo → ff |
| img2 | Real screen of one feature (rate, tracking, payment, resend, history, beneficiary) | ar / fr alternating |
| img3 | Rate of the day (real home screens SN + SL, live rates from Supabase `config`) | the other of ar / fr |
| vid1, vid2 | ~18 s 4K walkthrough with voiceover (voice/vo_ar.mp3 Mansour, voice/vo_fr.mp3 Tony) of the real app: rate → amount → beneficiary → payment → tracking → delivered | one ar, one fr; destinations SN / SL alternate |

Run: `ads/daily/run_daily.sh 2026-12-04 '{"XOF":13.33,"SLE":0.535}' 0.001`
→ `out/<date>/plan.json` with captions and public URLs (`https://minassa-media.vercel.app/<date>/…`).
Publishing goes through the Windsor.ai Facebook Page connector (scheduled task).

Files: `fetch_app.py` (download real app) · `capture.js` (real screens) · `real_video.html` + `render_real.js` (video) · `build.py` (images, plan) · `deploy.py` (hosting) · `mock_sb.js` (demo data).
