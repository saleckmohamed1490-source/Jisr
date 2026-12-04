# Minassa skit: "the old way vs Minassa" (realistic, 9:16, Hassaniya)

Characters (fictional, Canva assets):
- Hero (street): Mauritanian man ~30, light blue daraa, white trousers, sandals. Canva media MAHcxXHE_Nc
- Home man: Mauritanian man ~35, white daraa, living room with colourful mattresses. Canva media MAHcxSUKotw

Rules: no lettering/logos in generated shots (no real bank logos), no music in street scenes,
prices in old ouguiya. App rate (Supabase config): 5000 CFA = 375 MRU ≈ 3 750 old UM (+0.1% fee).

| # | Scene (15 s) | Dialogue | Status |
|---|---|---|---|
| 1 | Sidewalk, hails taxi; old beige/green Mercedes taxi stops; driver names price; hero shows one note; taxi leaves | "كلينيك! كلينيك!" / driver: "كلينيك؟ ميتين أوقية." / "ما عندي غير مية أوقية." | DONE (Canva video VAHcxZ3T98g) |
| 2 | Plain blue city bus arrives, he waves, boards, squeezed between passengers, sweat, pinches nose at smell | none | todo |
| 3 | Gets off near Clinique, row of shops, exchange office, queue, his turn | "بكم خمسة آلاف سيفا؟" / cashier: "ثلاثة آلاف وثمانمية أوقية." | todo |
| 4 | Pushes cash through slot, shows phone, waits on plastic chair (~10 min), gets paper receipt | "هذا رقم الويف." | todo |
| 5 | (Motion graphic, built locally) "كل هذا كلّفك 4100 أوقية" vs "مع Minassa: 5000 CFA ≈ 3750 أوقية" + real app in iPhone | VO Arabic | todo |
| 6 | Home man on cushion with tea, taps phone, sends, looks at camera, laughs | "Minassa حلّت عليّ مشاكل كثيرة!" | todo |
| 7 | Close-up from phone POV, last tap, calls mother | "يا الوالدة، الفلوس جاتك. امشي اشري اللي تبغي، يا حبيبتي." | todo |

Then: concat scenes (ffmpeg), end card from real_video.html end card, publish via Windsor create_reel.

## Animated version (built locally)
- `skit_tpl.html` – illustrated scenes (street/taxi, bus, exchange queue, counter, wait+receipt, cost comparison, Minassa real app in iPhone, home, call to mother, end card); `make.py` fills the iPhone frame -> `out/skit.html`.
- App screens: `node ../daily/capture.js '{"dest":"XOF","amt":375,...}' out/cap` (375 MRU -> 4 995 CFA).
- Voices in `voice/` (ElevenLabs eleven_v4: Dawood = hero, Ilyas = driver/cashier, Tareq = narrator, Mansour = home man).
- Mix: see commit; render: `DSF=2 node ../daily/render_page.js out/skit.html out/minassa_skit_ar.mp4 out/mix_a.wav`.
