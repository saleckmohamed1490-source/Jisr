# Minassa 30-day campaign (from 2026-12-11 to 2027-01-09)

Every day: 4 images + 4 videos for West Africans living in Mauritania (SN, ML, CI, BF, NE, SL): 2 French, 1 Wolof, 1 Pular of each. No Arabic — the audience does not read it.

- `content.py`: phrase tables (4 languages), 10 video scripts, 8 image layouts, rotation over countries/palettes/amounts, captions, daily slots (UTC = Nouakchott).
- `video.html` / `image.html`: motion-graphics and image engines (spec injected as JSON).
- `make_day.py DAY '{"XOF":..,"SLE":..,"USD":..}'`: renders `out/DAY/` (4 jpg + 4 mp4 + plan.json), ~3 min.
- `deploy.py DAY`: hosts the files on Vercel (`https://minassa-media.vercel.app/c/DAY/...`) and adds URLs to plan.json. `manifest.json` keeps every uploaded file listed so older URLs stay online: commit it after each deploy.

Daily slots: 08:00 image fr · 09:30 video fr · 11:00 image fr · 12:30 video fr · 14:30 image wo · 16:30 video wo · 19:00 image ff · 21:00 video ff.
Wolof / Pular texts are machine-written: have them reviewed by native speakers.
