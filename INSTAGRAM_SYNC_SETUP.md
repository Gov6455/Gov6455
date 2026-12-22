# Live Instagram Sync Setup (`@ilovevisnagar`)

Aapki website ab **Official Instagram API + free GitHub Actions** ke through har **1 ghante** mein automatically live sync hone ke liye ready hai! Token kabhi bhi code ya website mein expose nahi hota — woh **GitHub Secrets** mein safely stored rehta hai.

> **Prerequisite:** `@ilovevisnagar` ek **Creator ya Business** account hona chahiye (jo aapka pehle se hai!).

---

## Step 1 — Meta Developer Token Generate Karo (5 min, Free)
1. [Meta for Developers](https://developers.facebook.com/apps/) par login karo aur **Create App** par click karo.
2. App type / use case mein **Other → Business** (ya **Instagram**) choose karo aur app ka naam rakho (e.g., `ilovevisnagar-site`).
3. App Dashboard mein **Instagram** product add karo → **API setup with Instagram login** kholo.
4. **Add or remove Instagram testers** mein `@ilovevisnagar` add karo (phir Instagram App → **Settings → Website permissions → Apps and websites → Tester invites** mein accept karo).
5. Meta Dashboard par wapas aakar `@ilovevisnagar` ke saamne **Generate token** par click karo aur token copy kar lo. *(Yeh 60-day long-lived token hota hai.)*

## Step 2 — GitHub Secret Add Karo (Secure!)
> **Token kabhi bhi chat ya code files mein paste mat karna.**

1. Apna repo kholo: `https://github.com/Gov6455/Gov6455`
2. Jao **Settings → Secrets and variables → Actions → New repository secret**
3. **Name:** `IG_ACCESS_TOKEN`
4. **Secret:** Step 1 wala token paste karo → **Add secret** dabao.

## Step 3 — Pehla Live Sync Chalao!
1. Repo mein **Actions** tab kholo → **Sync Instagram Live** par click karo.
2. **Run workflow → Run workflow** dabao.
3. ~20 seconds mein:
   - Latest 24 Reels/posts fetch honge
   - Unki cover photos `assets/ig/` mein save hongi (expired URL ka issue khatam!)
   - `js/ig-feed.json` update hokar auto-commit ho jayega
   - **https://gov6455.github.io/Gov6455/** par real Reels aur clickable embed previews live aa jayenge!

Uske baad yeh **har 1 ghante** automatically run hota rahega!

---

### Promo Reels Auto-Tagging Tip
Jis bhi Instagram Reel ke caption mein `#promo`, `#promotion`, `#sponsored`, `#collab`, ya `#grandopening` likhoge, woh automatically website ke **Promotion Reels** section mein bhi aa jayegi!

### Token Renewal (Har ~60 Din)
Meta ke long-lived Instagram tokens ~60 din valid rehte hain. Expire hone se pehle Meta Dashboard se naya token generate karke **Settings → Secrets → `IG_ACCESS_TOKEN`** update kar dena — baaki sab automatic chalta rahega.

*(Optional: Agar aap chahte ho ki commit hone par GitHub Pages rebuild hamesha trigger ho, to note karein: GitHub Actions ka default commit message `[skip ci]` sirf Actions loop rokta hai; GitHub Pages `main` push par automatic rebuild karta hai — agar kisi wajah se GitHub Pages `GITHUB_TOKEN` push par rebuild skip kare, to hum `gh pages` build API step ya deploy action bhi add kar sakte hain!)*
