# Live Instagram Sync Setup (`@ilovevisnagar`)

Aapki website Official Instagram API + free GitHub Actions ke through har **1 ghante** mein automatically live sync hoti hai. Token kabhi bhi code ya website mein expose nahi hota — woh **GitHub Secrets** mein safely stored rehta hai.

Script **dono Meta setups** support karta hai aur token dekhkar khud detect kar leta hai:

- **Unified Login** (naye apps, 2026+) → `graph.facebook.com` — `instagram_*` permissions
- **Instagram Login** (purane apps) → `graph.instagram.com` — `instagram_business_*` permissions

> **Prerequisite:** `@ilovevisnagar` ek **Creator ya Business** (professional) account hona chahiye aur public ho.

---

## Step 1 — Meta Dashboard se Token Generate Karo (Free)

### Naya app (Unified Login — 2026+)
1. [Meta for Developers](https://developers.facebook.com/apps/) → **Create App**.
2. Use case mein **"Manage messaging & content on Instagram"** choose karo (Marketing API ki zaroorat nahi).
3. App Dashboard → **Use cases → Manage messaging & content on Instagram → Customize → API setup with Unified login**.
4. Business portfolio attach karo (free hai, verified hona zaroori nahi). Agar Instagram account portfolio mein nahi hai: [Meta Business Suite](https://business.facebook.com) → Settings → Business settings → Accounts → Instagram accounts → **+ Add** → `@ilovevisnagar` login karke add karo.
5. **1. Configure your app** → **Create new configuration** → default permissions ke saath **Create from template**. Token type "never expires" (system-user token) hota hai.
6. **2. Generate access tokens** → **Add account** → **Continue** → `@ilovevisnagar` ko **Instagram Tester** role assign karo.
7. Instagram (browser) mein `@ilovevisnagar` se login → **Settings → Website permissions → Apps and websites → Tester Invites** → invite accept karo. (Instagram mobile app mein ye option nahi hota, browser use karo.)
8. Dashboard refresh karo → account ke saamne **Generate token** → login (Continue with Instagram/Facebook) → business portfolio aur `@ilovevisnagar` select karo → token copy karo.

### Purana app (Instagram Login)
1. App Dashboard → **Instagram → API setup with Instagram Login**.
2. `@ilovevisnagar` account add karo → **Generate token** → copy.
3. Ye token ~60 din valid rehta hai (renew karna padta hai).

> Token sirf ek baar dikhta hai — turant copy karo. Kabhi bhi chat, code files ya public repo mein paste mat karna.

## Step 2 — GitHub Secret Add Karo (Secure!)
1. Repo kholo: `https://github.com/Gov6455/Gov6455`
2. **Settings → Secrets and variables → Actions → New repository secret**
3. **Name:** `IG_ACCESS_TOKEN`
4. **Secret:** Step 1 wala token paste karo → **Add secret**

> Optional: Agar ek hi token se multiple Instagram accounts accessible hain, to `IG_USER_ID` naam se ek aur secret mein `@ilovevisnagar` ka Instagram account ID daal do. Warna script pehla assigned account use kar leta hai.

## Step 3 — Pehla Live Sync Chalao!
1. Repo → **Actions** → **Sync Instagram Live** → **Run workflow**.
2. ~20–60 seconds mein:
   - Latest 24 Reels/posts fetch honge
   - Cover photos `assets/ig/` mein save hongi (expired CDN URL ka issue khatam)
   - `js/ig-feed.json` update hokar auto-commit ho jayega
   - **https://gov6455.github.io/Gov6455/** par real Reels aur clickable embed previews live aa jayenge

Uske baad ye **har 1 ghante** automatically run hota rahega.

---

### Promo Reels Auto-Tagging Tip
Jis bhi Reel ke caption mein `#promo`, `#promotion`, `#sponsored`, `#paidpromo`, `#ad`, `#collab`, `#collaboration`, `#brandfeature`, ya `#grandopening` likhoge, woh automatically website ke **Promotion Reels** section mein bhi aa jayegi.

### Token Renewal
- **Unified Login system-user token:** default configuration mein expire nahi hota; tab tak valid hai jab tak app ko business portfolio se remove na karo ya IG account doosre portfolio mein move na ho.
- **Instagram Login token:** ~60 din mein expire hota hai — Meta Dashboard se naya token generate karke `IG_ACCESS_TOKEN` secret update kar dena.

### Troubleshooting
- Workflow log mein `Connected via unified_login as @ilovevisnagar` ya `Connected via instagram_login as @ilovevisnagar` dikhna chahiye.
- `has no assigned Instagram account` → Step 1 mein token generate karte waqt `@ilovevisnagar` share/select nahi hua; token dobara generate karo.
- `HTTP 400 / 190` → token galat ya expire ho gaya hai; naya token generate karo.
