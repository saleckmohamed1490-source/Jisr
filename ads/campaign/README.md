# Minassa 30-day campaign (from 2026-12-11 to 2027-01-09)

Videos only (user request 2026-12-13): 4 videos a day for West Africans living in Mauritania (SN, ML, CI, BF, NE, SL): 2 French, 1 Wolof, 1 Pular. No Arabic. 14 scripts incl. formats taken from short-video research: quiz, POV text story, before/after, exchange-board "taux du jour", true/false myth-busting.

- `content.py`: phrase tables (4 languages), 10 video scripts, 8 image layouts, rotation over countries/palettes/amounts, captions, daily slots (UTC = Nouakchott).
- `video.html` / `image.html`: motion-graphics and image engines (spec injected as JSON).
- `make_day.py DAY '{"XOF":..,"SLE":..,"USD":..}'`: renders `out/DAY/` (4 jpg + 4 mp4 + plan.json), ~3 min.
- `deploy.py DAY`: hosts the files on Vercel (`https://minassa-media.vercel.app/c/DAY/...`) and adds URLs to plan.json. `manifest.json` keeps every uploaded file listed so older URLs stay online: commit it after each deploy.

Daily slots (UTC = Nouakchott): 09:30 fr · 13:00 wo · 18:00 fr · 21:00 ff. The whole month is pre-rendered and pre-scheduled on Facebook.
Wolof / Pular texts are machine-written: have them reviewed by native speakers.
