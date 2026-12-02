# AI Receptionist for Restaurants

Answers a restaurant's phone calls, website chat and Instagram/Facebook DMs 24/7,
takes reservations and pickup orders, and sends the owner a summary.

**Status:** Phase 1 done (database + admin dashboard + restaurant owner dashboard).

---

## What is inside (Phase 1)

| Who | Page | What they can do |
|---|---|---|
| You (admin) | `/admin` | See all restaurants, trial status, conversation count, monthly revenue. Add/edit/remove restaurants. Create the owner's login. |
| Restaurant owner | `/dashboard` | Edit opening hours, menu, FAQs, details. See conversations, reservations, orders. Confirm/cancel them. Change password. |
| Both | `/login` | Email + password login. |

**Security in one sentence:** the browser can't read the database at all. Every
page and button runs on our server, which first checks "is this the admin, or the
owner of THIS restaurant?" and only then reads/writes data with the secret key.

---

## Setup (step by step)

You need: [Node.js 22+](https://nodejs.org) and a free [Supabase](https://supabase.com) account.

### 1. The database
> ✅ **Already done:** the tables and the demo restaurant are installed in your existing
> Supabase project **"jisr"** (next to the Jisr money-transfer tables, which were not touched).
> Skip to step 2. The steps below are only if you ever move to a separate project.

> ⚠️ **Shared logins:** the "jisr" project's logins are shared by both apps. To protect Jisr
> customers, the app never resets the password of an account that is not already a restaurant
> owner, and `create-user` refuses to change an existing password unless you add `--reset`.

#### (Only for a new, separate project)
1. Go to supabase.com → **New project**. Name: `ai-receptionist`. Region: **East US** (your customers are in the US).
   Save the database password somewhere safe.
2. Open **SQL Editor** → **New query**. Open the file `supabase/migrations/20261202000000_init.sql`,
   copy everything, paste, click **Run**. You should see "Success".
3. (Optional, recommended) New query again → paste `supabase/seed.sql` → **Run**.
   This adds the demo restaurant "Saleck's Grill" with a full menu, FAQs and sample conversations.

### 2. Put your keys in `.env.local`
```bash
cd receptionist
cp .env.example .env.local
```
In Supabase open the **jisr** project → **Project Settings → API Keys**. Copy into `.env.local`:
- `SUPABASE_URL` → `https://vhebmnoiqwqilpnqutmm.supabase.co`
- `SUPABASE_PUBLISHABLE_KEY` → the **publishable** key (`sb_publishable_tHJo…`)
- `SUPABASE_SECRET_KEY` → the **secret** key (never share this!)
- `ADMIN_EMAILS` → your own email

### 3. Install and create your login
```bash
npm install
npm run create-user -- you@example.com "choose-a-strong-password"
```
(Use the same email you put in `ADMIN_EMAILS`.) If that email already has a Jisr account,
you don't need this step — just log in with your existing Jisr password.

To try the demo owner view too:
```bash
npm run create-user -- demo-owner@example.com "demo-password-123"
```

### 4. Start the app
```bash
npm run dev
```
Open http://localhost:3000/login and log in.

---

## How to test Phase 1 (5 minutes)

1. Log in with your admin email → you land on **/admin**.
2. Click **+ Add restaurant**, fill in a name, save. You are taken to its page.
3. In **Owner login**, type an email → **Create login / reset password**. Copy the temporary password shown.
4. Click **Open restaurant dashboard** → add a few menu items, FAQs and opening hours.
5. Open a private/incognito window, go to `/login`, log in with the owner email + temporary password.
   The owner sees ONLY their restaurant. Try `/admin` → they are sent back.
6. Log in as `demo-owner@example.com` to see the demo data: confirm a reservation,
   mark an order picked up, open a conversation and read the transcript.

Automated checks:
```bash
npm test          # unit tests (hours, validation, timezones, trial status)
npm run typecheck # TypeScript
npm run lint
npm run build
```

---

## Everyday tasks

- **Owner forgot their password:** /admin → the restaurant → *Create login / reset password*.
- **Trial:** new restaurants get a 7-day trial automatically. Change status to *active* when they pay, or *paused* if they stop.
- **Remove a restaurant:** /admin → the restaurant → bottom of page (type the name to confirm).
  Prefer *paused* if you may need the data later.

---

## Folder map

```
receptionist/
├── supabase/migrations/   database tables (run once)
├── supabase/seed.sql      demo restaurant "Saleck's Grill"
├── scripts/create-user.mjs   create a login from the terminal
├── src/proxy.ts           keeps people logged in, sends visitors to /login
├── src/lib/auth.ts        WHO can see WHAT (the important security file)
├── src/lib/validation.ts  form rules (prices, emails, phone numbers…)
├── src/lib/hours.ts       opening hours helpers
├── src/app/admin/         your admin pages
├── src/app/dashboard/     restaurant owner pages
└── tests/                 automated tests
```

## Errors and logs
Every server error is printed as one JSON line, e.g.
`{"level":"error","event":"dashboard.save_menu_item_failed",...}`.
Locally they appear in the terminal running `npm run dev`; on Vercel under **Project → Logs**.

## Running Supabase on your own computer (optional, for developers)
`npx supabase start` runs a local copy of the database using Docker (settings in `supabase/config.jsonc`),
applies the migration and the seed automatically. Then use the local URL/keys from `npx supabase status`.


---

## Phase 2 — Website chat (the chat bubble)

**What it does:** a chat bubble on the restaurant's website. The AI answers questions from the menu, hours and FAQs, and can save **reservations** and **pickup orders** (they appear in the dashboard) or flag **"call me back"**.

**How it is safe:**
- The AI only *asks* for an action. Our code re-checks everything (opening hours, past dates, phone number, menu, sold-out dishes) and calculates prices from *your* menu, never from the AI.
- Your AI key stays on the server. The browser only talks to `/api/chat`.
- Limits: 20 messages/minute per visitor, 60 messages per chat, 1000 characters per message. Paused restaurants, expired trials and Starter plans get "chat not available".

**Keys you need (put them in `.env.local`, and in Vercel -> Settings -> Environment Variables):**
| Variable | What it is |
|---|---|
| `OPENROUTER_API_KEY` | Create at openrouter.ai/keys, then add a few dollars of credit |
| `AI_MODEL` | Exact model id from openrouter.ai (e.g. search "Ergo" or a Claude model) |
| `APP_URL` | Your public address, e.g. `https://ai-receptionist-nine-gamma.vercel.app` |

**Switch models any time** by changing `AI_MODEL` — no code change. Test each model on the same questions (book a table, order, ask for something off-menu) and keep the best one that is cheap enough.

**Test it:**
1. Fill the 3 variables, run `npm run dev`.
2. Open `http://localhost:3000/chat/salecks-grill` and chat: *"Table for 3 on Friday at 7, name Sam, 713-555-0100"*.
3. Log in as the owner -> Conversations / Reservations: the booking is there.
4. Dashboard -> Hours & settings -> "Website chat" shows the one-line snippet for the restaurant's site.
5. Automated tests: `npm test`.

**Cost estimate:** one chat of ~10 messages is roughly 10–30k tokens in total because the menu is re-sent each time. Check the model's price per million tokens on OpenRouter; a typical small model is about $0.01–0.05 per chat, a premium model $0.05–0.20. A restaurant with 300 chats/month is therefore about $3–$60 of AI cost against a $400 plan. Set a monthly spending limit in OpenRouter.
