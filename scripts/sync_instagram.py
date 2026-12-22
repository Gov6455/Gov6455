#!/usr/bin/env python3
"""
Sync latest Reels and promo posts from the official Instagram API
(Instagram API with Instagram Login — graph.instagram.com).

Usage:
  IG_ACCESS_TOKEN="..." python3 scripts/sync_instagram.py

Outputs:
  - js/ig-feed.json
  - assets/ig/<media_id>.jpg  (downloaded thumbnails so CDN links never expire)

Never prints or stores IG_ACCESS_TOKEN in any output or file.
"""

from __future__ import annotations

import datetime as dt
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_JSON = ROOT / "js" / "ig-feed.json"
ASSETS_IG = ROOT / "assets" / "ig"
API_BASE = "https://graph.instagram.com"
MEDIA_LIMIT = 24


def redact(text: str, token: str) -> str:
    if not token:
        return text
    return text.replace(token, "[REDACTED]")


def api_get(path: str, params: dict[str, str], token: str) -> dict:
    query = dict(params)
    query["access_token"] = token
    url = f"{API_BASE}{path}?{urllib.parse.urlencode(query)}"
    req = urllib.request.Request(url, headers={"User-Agent": "ilovevisnagar-sync/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Instagram API HTTP {exc.code}: {redact(body, token)[:300]}") from None
    except Exception as exc:
        raise RuntimeError(f"Instagram API request failed: {redact(str(exc), token)[:200]}") from None


def download_image(url: str, dest: Path) -> bool:
    if not url:
        return False
    req = urllib.request.Request(url, headers={"User-Agent": "ilovevisnagar-sync/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            data = resp.read()
        if len(data) < 256:
            return False
        dest.write_bytes(data)
        return True
    except Exception as exc:
        print(f"Warning: could not download thumbnail {dest.name}: {exc}", file=sys.stderr)
        return False


def format_count(n: int | None) -> str:
    if n is None:
        return ""
    if n >= 1_000_000:
        return f"{n / 1_000_000:.1f}M"
    if n >= 1_000:
        return f"{n / 1_000:.1f}K"
    return str(n)


def extract_title(caption: str, media_type: str) -> str:
    for line in (caption or "").splitlines():
        clean = re.sub(r"#\w+", "", line).strip(" ·-|")
        if clean:
            return clean[:72] + ("…" if len(clean) > 72 else "")
    return "Live Reel from Visnagar" if media_type == "VIDEO" else "Latest Update from Visnagar"


def detect_category(caption: str) -> str:
    low = (caption or "").lower()
    if any(k in low for k in ("food", "chai", "cafe", "coffee", "jalebi", "fafda", "restaurant", "dining", "burger", "pizza", "streetfood", "foodie", "thali")):
        return "food"
    if any(k in low for k in ("garba", "navratri", "event", "concert", "launch", "opening", "festival", "utsav", "mela", "dj", "show", "night")):
        return "events"
    if any(k in low for k in ("temple", "mandir", "heritage", "darwaja", "brass", "copper", "kansara", "lake", "history", "toran", "stepwell", "vav", "taranga")):
        return "heritage"
    return "culture"


def is_promo_post(caption: str) -> bool:
    low = (caption or "").lower()
    return any(tag in low for tag in ("#promo", "#promotion", "#sponsored", "#paidpromo", "#ad ", "#collab", "#collaboration", "#brandfeature", "#grandopening"))


def format_schedule(ts_str: str) -> tuple[str, str]:
    try:
        # Instagram returns ISO8601 like 2026-12-22T10:00:00+0000
        normalized = ts_str.replace("+0000", "+00:00")
        post_dt = dt.datetime.fromisoformat(normalized)
        if post_dt.tzinfo is None:
            post_dt = post_dt.replace(tzinfo=dt.timezone.utc)
        now = dt.datetime.now(dt.timezone.utc)
        diff_hours = (now - post_dt).total_seconds() / 3600
        if diff_hours <= 36:
            return "live", f"LIVE · {post_dt.strftime('%d %b')}"
        days = int(diff_hours // 24)
        if days <= 1:
            return "posted", "POSTED · YESTERDAY"
        if days < 14:
            return "posted", f"POSTED · {days}D AGO"
        return "posted", f"POSTED · {post_dt.strftime('%d %b %Y').upper()}"
    except Exception:
        return "posted", "INSTAGRAM REEL"


def fetch_profile(token: str) -> dict:
    # Try extended fields first; fall back cleanly if a scope isn't enabled
    for fields in (
        "id,username,account_type,media_count,followers_count,follows_count,biography",
        "id,username,account_type,media_count",
        "id,username",
    ):
        try:
            return api_get("/me", {"fields": fields}, token)
        except RuntimeError:
            continue
    return {}


def main() -> int:
    token = os.environ.get("IG_ACCESS_TOKEN", "").strip()
    if not token:
        print("IG_ACCESS_TOKEN is not set. Skipping Instagram sync.")
        return 0

    ASSETS_IG.mkdir(parents=True, exist_ok=True)
    profile = fetch_profile(token)

    media_resp = api_get(
        "/me/media",
        {
            "fields": "id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count",
            "limit": str(MEDIA_LIMIT),
        },
        token,
    )
    items = media_resp.get("data", [])

    live_reels = []
    promo_reels = []
    kept_files: set[str] = set()

    for idx, item in enumerate(items):
        media_id = str(item.get("id", "")).strip()
        if not media_id:
            continue

        media_type = str(item.get("media_type", "")).upper()
        product_type = str(item.get("media_product_type", "")).upper()
        is_reel = product_type == "REELS" or media_type == "VIDEO"
        caption = str(item.get("caption", "") or "")
        permalink = str(item.get("permalink", "") or "")
        timestamp = str(item.get("timestamp", "") or "")
        likes = item.get("like_count")
        comments = item.get("comments_count")

        thumb_url = str(item.get("thumbnail_url") or "") if media_type == "VIDEO" else str(item.get("media_url") or "")
        if not thumb_url:
            thumb_url = str(item.get("media_url") or "")

        img_name = f"{re.sub(r'[^A-Za-z0-9_-]', '', media_id)}.jpg"
        img_dest = ASSETS_IG / img_name
        local_img = ""
        if img_dest.exists() and img_dest.stat().st_size > 256:
            local_img = f"assets/ig/{img_name}"
            kept_files.add(img_name)
        elif download_image(thumb_url, img_dest):
            local_img = f"assets/ig/{img_name}"
            kept_files.add(img_name)

        status, schedule = format_schedule(timestamp)
        title = extract_title(caption, media_type)
        category = detect_category(caption)
        stats_text = f"{format_count(likes)} ♥" if likes is not None else ("REEL" if is_reel else "POST")

        reel_obj = {
            "id": f"ig-{media_id}",
            "source": "instagram",
            "isReel": is_reel,
            "featured": idx == 0,
            "status": status,
            "category": category,
            "title": {
                "en": title,
                "hg": title,
                "gu": title,
                "hi": title,
            },
            "caption": {
                "en": caption,
                "hg": caption,
                "gu": caption,
                "hi": caption,
            },
            "location": "Visnagar, Gujarat",
            "schedule": schedule,
            "views": stats_text,
            "likesCount": likes,
            "commentsCount": comments,
            "timestamp": timestamp,
            "image": local_img or "assets/reel_brass_craft.jpg",
            "instagramUrl": permalink or f"https://www.instagram.com/{profile.get('username', 'ilovevisnagar')}/",
        }
        live_reels.append(reel_obj)

        if is_promo_post(caption):
            promo_reels.append({
                "id": f"ig-promo-{media_id}",
                "source": "instagram",
                "client": title[:40],
                "category": category.title(),
                "title": "Sponsored Instagram Feature",
                "summary": caption[:240] + ("…" if len(caption) > 240 else ""),
                "packageUsed": "Promo Reel",
                "reach": format_count(likes * 8) if isinstance(likes, int) and likes > 0 else "Live",
                "likes": format_count(likes) if likes is not None else "—",
                "saves": format_count(comments) if comments is not None else "—",
                "image": local_img or "assets/promo_cafe_launch.jpg",
                "instagramUrl": permalink,
            })

    # Clean up old downloaded thumbnails no longer in feed
    for f in ASSETS_IG.glob("*.jpg"):
        if f.name not in kept_files:
            try:
                f.unlink()
            except OSError:
                pass

    payload = {
        "status": "synced",
        "syncedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "username": profile.get("username") or "ilovevisnagar",
        "profile": {
            "accountType": profile.get("account_type"),
            "mediaCount": profile.get("media_count"),
            "followersCount": profile.get("followers_count"),
            "followsCount": profile.get("follows_count"),
            "biography": profile.get("biography"),
        },
        "reels": live_reels,
        "promos": promo_reels,
    }

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Synced {len(live_reels)} posts/reels ({len(promo_reels)} promo-tagged) for @{payload['username']}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
