#!/usr/bin/env python3
"""
Create the Minassa Facebook + Instagram campaign (PAUSED) via the Meta Marketing API.

Structure:
  Campaign  "Minassa – Sénégal Transfers"  (OUTCOME_TRAFFIC, Advantage campaign budget 5 USD/day, PAUSED)
   ├─ Ad set "MR – AR"  (Mauritania, Arabic speakers, Facebook + Instagram)
   │    └─ Ad "Minassa – AR"
   └─ Ad set "MR – FR"  (Mauritania, French speakers, Facebook + Instagram)
        └─ Ad "Minassa – FR"

Everything is created with status PAUSED. Nothing spends until you activate it in Ads Manager.

Usage:
  export META_ACCESS_TOKEN=...          # token with ads_management + pages_read_engagement
  python3 ads/minassa_campaign.py --image path/to/creative.jpg [--page-id ID] [--ig-user-id ID] [--dry-run]
"""
import argparse
import json
import os
import sys

import requests

API_VERSION = os.environ.get("META_API_VERSION", "v23.0")
GRAPH = f"https://graph.facebook.com/{API_VERSION}"

AD_ACCOUNT_NAME = "Minassa Exchange"
LINK = "https://minassa-mr.vercel.app/"
DAILY_BUDGET_CENTS = 500          # 5 USD/day (the account currency must be USD)
COUNTRY = "MR"                    # Mauritania
CTA_PREFERRED = "INSTALL_MOBILE_APP"
CTA_FALLBACK = "DOWNLOAD"         # Meta accepts INSTALL_MOBILE_APP only for app-store links

# Meta locale IDs: 28 = Arabic, 9 = French (France), 44 = French (Canada)
VARIANTS = [
    {
        "key": "AR",
        "locales": [28],
        "message": "حوّل أموالك إلى السنغال في دقائق، وبسعر واضح من دون مفاجآت. حمّل Minassa الآن.",
        "headline": "حوالات سريعة نحو السنغال",
        "description": "سعر معلن، وتتبع لحظي لحوالتك",
    },
    {
        "key": "FR",
        "locales": [9, 44],
        "message": "Envoyez de l'argent de la Mauritanie vers le Sénégal en quelques minutes, avec un taux clair et affiché.",
        "headline": "Transferts rapides vers le Sénégal",
        "description": "Suivez votre envoi en temps réel",
    },
]


class Api:
    def __init__(self, token, dry_run=False):
        self.token = token
        self.dry_run = dry_run
        self._n = 0

    def get(self, path, **params):
        params["access_token"] = self.token
        r = requests.get(f"{GRAPH}/{path}", params=params, timeout=60)
        return self._check(r)

    def post(self, path, data=None, files=None):
        if self.dry_run:
            self._n += 1
            fake = f"DRYRUN_{self._n}"
            print(f"[dry-run] POST {path}\n{json.dumps(data, ensure_ascii=False, indent=2)}")
            if path.endswith("/adimages"):
                return {"images": {"x": {"hash": fake}}}
            return {"id": fake}
        payload = {k: (json.dumps(v, ensure_ascii=False) if isinstance(v, (dict, list)) else v)
                   for k, v in (data or {}).items()}
        payload["access_token"] = self.token
        r = requests.post(f"{GRAPH}/{path}", data=payload, files=files, timeout=120)
        return self._check(r)

    @staticmethod
    def _check(r):
        body = r.json()
        if "error" in body:
            raise RuntimeError(json.dumps(body["error"], ensure_ascii=False, indent=2))
        return body


def find_ad_account(api):
    accts = api.get("me/adaccounts", fields="id,name,currency,account_status", limit=200)["data"]
    for a in accts:
        if a["name"].strip().lower() == AD_ACCOUNT_NAME.lower():
            if a["currency"] != "USD":
                print(f"WARNING: account currency is {a['currency']}, budget of {DAILY_BUDGET_CENTS} "
                      f"minor units will NOT equal 5 USD.", file=sys.stderr)
            return a["id"]
    names = ", ".join(a["name"] for a in accts) or "(none)"
    sys.exit(f"Ad account '{AD_ACCOUNT_NAME}' not found. Accounts visible to this token: {names}")


def find_page(api):
    pages = api.get("me/accounts", fields="id,name", limit=200)["data"]
    for p in pages:
        if "minassa" in p["name"].lower():
            return p["id"]
    sys.exit("No Facebook Page containing 'Minassa' found; pass --page-id.")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--image", required=True, help="Ad image (1080x1080 recommended)")
    ap.add_argument("--page-id")
    ap.add_argument("--ig-user-id", help="Instagram account ID (optional; otherwise Page-backed)")
    ap.add_argument("--ad-account-id", help="act_XXXX (skips lookup by name)")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    token = os.environ.get("META_ACCESS_TOKEN")
    if not token:
        sys.exit("Set META_ACCESS_TOKEN")
    api = Api(token, dry_run=args.dry_run)

    if args.dry_run:
        act = args.ad_account_id or "act_DRYRUN"
        page_id = args.page_id or "PAGE_DRYRUN"
    else:
        act = args.ad_account_id or find_ad_account(api)
        page_id = args.page_id or find_page(api)
    print(f"Ad account: {act}  Page: {page_id}")

    # 1) Upload image
    with open(args.image, "rb") as f:
        img = api.post(f"{act}/adimages", files={"filename": f} if not args.dry_run else None,
                       data={} if not args.dry_run else {"filename": args.image})
    image_hash = next(iter(img["images"].values()))["hash"]

    # 2) Campaign (Advantage campaign budget, PAUSED)
    campaign = api.post(f"{act}/campaigns", {
        "name": "Minassa – Sénégal Transfers",
        "objective": "OUTCOME_TRAFFIC",
        "status": "PAUSED",
        "special_ad_categories": [],
        "daily_budget": DAILY_BUDGET_CENTS,
        "bid_strategy": "LOWEST_COST_WITHOUT_CAP",
    })
    print("Campaign:", campaign["id"])

    for v in VARIANTS:
        # 3) Ad set per language
        adset = api.post(f"{act}/adsets", {
            "name": f"MR – {v['key']}",
            "campaign_id": campaign["id"],
            "status": "PAUSED",
            "billing_event": "IMPRESSIONS",
            "optimization_goal": "LINK_CLICKS",
            "destination_type": "WEBSITE",
            "targeting": {
                "geo_locations": {"countries": [COUNTRY]},
                "locales": v["locales"],
                "age_min": 18,
                "age_max": 65,
                "publisher_platforms": ["facebook", "instagram"],
                "facebook_positions": ["feed", "story", "facebook_reels"],
                "instagram_positions": ["stream", "story", "reels", "explore"],
            },
        })
        print(f"Ad set {v['key']}:", adset["id"])

        # 4) Creative + ad (try Install CTA, fall back to Download)
        for cta in (CTA_PREFERRED, CTA_FALLBACK):
            spec = {
                "page_id": page_id,
                "link_data": {
                    "link": LINK,
                    "message": v["message"],
                    "name": v["headline"],
                    "description": v["description"],
                    "image_hash": image_hash,
                    "call_to_action": {"type": cta, "value": {"link": LINK}},
                },
            }
            if args.ig_user_id:
                spec["instagram_user_id"] = args.ig_user_id
            try:
                creative = api.post(f"{act}/adcreatives", {
                    "name": f"Minassa – {v['key']} creative",
                    "object_story_spec": spec,
                })
                break
            except RuntimeError as e:
                if cta == CTA_FALLBACK:
                    raise
                print(f"CTA {cta} rejected, retrying with {CTA_FALLBACK}:\n{e}", file=sys.stderr)

        ad = api.post(f"{act}/ads", {
            "name": f"Minassa – {v['key']}",
            "adset_id": adset["id"],
            "creative": {"creative_id": creative["id"]},
            "status": "PAUSED",
        })
        print(f"Ad {v['key']}:", ad["id"], f"(CTA {cta})")

    print("\nDone. Everything is PAUSED. Review it in Ads Manager, then activate.")


if __name__ == "__main__":
    main()
