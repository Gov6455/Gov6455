#!/usr/bin/env python3
"""
Sync latest Reels and promo posts from the official Instagram API.

Supports both Meta setups automatically:
  1. Instagram API with Instagram Login  -> graph.instagram.com  (legacy apps)
  2. Instagram API with Unified Login    -> graph.facebook.com   (new apps, 2026+)

Usage:
  IG_ACCESS_TOKEN="..." python3 scripts/sync_instagram.py

Optional:
  IG_USER_ID="<instagram_account_id>"   (only needed if a Unified Login token
                                         can access multiple IG accounts)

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
API_IG = "https://graph.instagram.com"
API_FB_VERSION = os.environ.get("IG_API_VERSION", "v27.0").strip() or "v27.0"
API_FB = f"https://graph.facebook.com/{API_FB_VERSION}"
MEDIA_LIMIT = 24
MEDIA_FIELDS = "id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count"


def redact(text: str, token: str) -> str:
    if not token:
        return text
    return text.replace(token, "[REDACTED]")


def api_get(base: str, path: str, params: dict[str, str], token: str) -> dict:
    query = dict(params)
    query["access_token"] = token
    url = f"{base}{path}?{urllib.parse.urlencode(query)}"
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


def fetch_profile(base: str, path: str, token: str) -> dict:
    # Try extended fields first; fall back cleanly if a scope isn't enabled
    for fields in (
        "username,account_type,media_count,followers_count,follows_count,biography",
        "username,account_type,media_count",
        "username",
    ):
        try:
            return api_get(base, path, {"fields": fields}, token)
        except RuntimeError:
            continue
    return {}


def fetch_via_instagram_login(token: str) -> tuple[dict, list]:
    """Instagram API with Instagram Login (graph.instagram.com, /me endpoints)."""
    profile = fetch_profile(API_IG, "/me", token)
    if not profile:
        raise RuntimeError("Instagram Login token did not return a profile")
    media_resp = api_get(
        API_IG,
        "/me/media",
        {"fields": MEDIA_FIELDS, "limit": str(MEDIA_LIMIT)},
        token,
    )
    return profile, media_resp.get("data", [])


def fetch_via_unified_login(token: str) -> tuple[dict, list]:
    """Instagram API with Unified Login (graph.facebook.com, /me is a system user)."""
    accounts_resp = api_get(API_FB, "/me/assigned_instagram_accounts", {"fields": "id,username"}, token)
    accounts = accounts_resp.get("data", []) or []
    if not accounts:
        raise RuntimeError(
            "Unified Login token has no assigned Instagram account. "
            "In Meta Dashboard > Generate access tokens, share @ilovevisnagar with the app."
        )
    wanted = os.environ.get("IG_USER_ID", "").strip()
    account = next((a for a in accounts if str(a.get("id")) == wanted), None) if wanted else None
    if account is None:
        account = accounts[0]
    ig_id = str(account.get("id") or "")
    if not ig_id:
        raise RuntimeError("Could not determine the Instagram account ID")

    profile = fetch_profile(API_FB, f"/{ig_id}", token)
    if not profile.get("username") and account.get("username"):
        profile["username"] = account["username"]
    if not profile.get("id"):
        profile["id"] = ig_id
    media_resp = api_get(
        API_FB,
        f"/{ig_id}/media",
        {"fields": MEDIA_FIELDS, "limit": str(MEDIA_LIMIT)},
        token,
    )
    return profile, media_resp.get("data", [])


def fetch_reach(base: str, ig_id: str, token: str) -> tuple[int | None, str | None]:
    """Try to read account reach from the Insights edge.

    Scope/permission varies by app review level, so each query is optional and
    failures fall through silently. Returns (value, human_label).
    """
    if not ig_id:
        return None, None
    attempts = (
        ({"metric": "reach", "period": "day", "metric_type": "total_value"}, "28-day reach"),
        ({"metric": "reach", "period": "days_28"}, "28-day reach"),
        ({"metric": "reach", "period": "week"}, "weekly reach"),
        ({"metric": "reach", "period": "day"}, "recent reach"),
    )
    for params, label in attempts:
        try:
            resp = api_get(base, f"/{ig_id}/insights", params, token)
        except RuntimeError:
            continue
        data = resp.get("data") or []
        if not data:
            continue
        item = data[0]
        total = item.get("total_value") or {}
        if isinstance(total, dict) and isinstance(total.get("value"), (int, float)):
            return int(total["value"]), label
        values = item.get("values") or []
        nums = [v.get("value") for v in values if isinstance(v, dict) and isinstance(v.get("value"), (int, float))]
        if nums:
            if params.get("period") == "day":
                return int(sum(nums)), "30-day reach (sum of daily)"
            return int(nums[-1]), label
    return None, None


def fetch_media_views(base: str, media_id: str, token: str) -> int | None:
    """Read a single media object's view count from its Insights edge (if allowed)."""
    for metric in ("views", "plays"):
        try:
            resp = api_get(base, f"/{media_id}/insights", {"metric": metric}, token)
        except RuntimeError:
            continue
        data = resp.get("data") or []
        for item in data:
            total = item.get("total_value") or {}
            if isinstance(total, dict) and isinstance(total.get("value"), (int, float)):
                return int(total["value"])
            values = item.get("values") or []
            nums = [v.get("value") for v in values if isinstance(v, dict) and isinstance(v.get("value"), (int, float))]
            if nums:
                return int(sum(nums))
    return None


def main() -> int:
    token = os.environ.get("IG_ACCESS_TOKEN", "").strip()
    if not token:
        print("IG_ACCESS_TOKEN is not set. Skipping Instagram sync.")
        return 0

    ASSETS_IG.mkdir(parents=True, exist_ok=True)

    # Auto-detect which Meta setup issued the token. New apps (2026+) use
    # Unified Login tokens that only work on graph.facebook.com.
    errors: list[str] = []
    profile: dict = {}
    items: list = []
    mode = ""
    for name, fetcher in (
        ("unified_login", fetch_via_unified_login),
        ("instagram_login", fetch_via_instagram_login),
    ):
        try:
            profile, items = fetcher(token)
            # /me on graph.instagram.com can return just {"id": ...} for a
            # Unified token; treat an empty media list on that path as failure
            # only if the other setup hasn't been tried yet.
            mode = name
            if name == "instagram_login" and not profile.get("username"):
                raise RuntimeError("Instagram Login token did not return username")
            break
        except RuntimeError as exc:
            errors.append(f"{name}: {exc}")
            continue
    else:
        raise RuntimeError("Instagram sync failed for both API setups -> " + " | ".join(errors))

    expected = os.environ.get("IG_EXPECTED_USERNAME", "ilovevisnagar").strip().lower()
    got = str(profile.get("username") or "").strip().lower()
    if expected and got and got != expected:
        raise RuntimeError(
            f"Token belongs to @{got}, but this website expects @{expected}. "
            f"Generate a token for @{expected} and update IG_ACCESS_TOKEN."
        )

    print(f"Connected via {mode} as @{profile.get('username', 'ilovevisnagar')}.")

    base = API_FB if mode == "unified_login" else API_IG
    ig_id = str(profile.get("id") or "")
    reach, reach_period = fetch_reach(base, ig_id, token)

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

    # ---- Views: per-media insights with a circuit breaker (permission may be missing) ----
    views_vals: list[int] = []
    consecutive_failures = 0
    for item in items:
        if consecutive_failures >= 2:
            break
        media_id = str(item.get("id", "")).strip()
        if not media_id:
            continue
        v = fetch_media_views(base, media_id, token)
        if v is None:
            consecutive_failures += 1
        else:
            consecutive_failures = 0
            views_vals.append(v)
    avg_views = round(sum(views_vals) / len(views_vals)) if views_vals else None

    # Clean up old downloaded thumbnails no longer in feed
    for f in ASSETS_IG.glob("*.jpg"):
        if f.name not in kept_files:
            try:
                f.unlink()
            except OSError:
                pass

    # ---- Insights: average likes/comments across the synced posts ----
    likes_vals = [i.get("like_count") for i in items if isinstance(i.get("like_count"), int)]
    comments_vals = [i.get("comments_count") for i in items if isinstance(i.get("comments_count"), int)]
    avg_likes = round(sum(likes_vals) / len(likes_vals)) if likes_vals else None
    avg_comments = round(sum(comments_vals) / len(comments_vals)) if comments_vals else None
    followers = profile.get("followers_count")
    engagement_rate = None
    if isinstance(followers, int) and followers > 0 and avg_likes is not None:
        engagement_rate = round(((avg_likes + (avg_comments or 0)) / followers) * 100, 2)

    insights = {
        "reach": reach,
        "reachPeriod": reach_period,
        "avgLikes": avg_likes,
        "avgComments": avg_comments,
        "avgViews": avg_views,
        "totalLikes": sum(likes_vals) if likes_vals else None,
        "totalViews": sum(views_vals) if views_vals else None,
        "engagementRate": engagement_rate,
        "sampleSize": len(likes_vals),
        "viewsSampleSize": len(views_vals),
        "followersCount": followers,
    }
    print(
        "Insights: "
        f"reach={reach if reach is not None else 'n/a'}"
        f"{(' (' + reach_period + ')') if reach_period else ''}, "
        f"avgLikes={avg_likes if avg_likes is not None else 'n/a'}, "
        f"avgComments={avg_comments if avg_comments is not None else 'n/a'}, "
        f"avgViews={avg_views if avg_views is not None else 'n/a'}, "
        f"engagement={engagement_rate if engagement_rate is not None else 'n/a'}%, "
        f"followers={followers if followers is not None else 'n/a'}."
    )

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
        "insights": insights,
        "reels": live_reels,
        "promos": promo_reels,
    }

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Synced {len(live_reels)} posts/reels ({len(promo_reels)} promo-tagged) for @{payload['username']}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
