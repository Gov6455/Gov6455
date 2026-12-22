# @ilovevisnagar — Live Reels & Promotion Hub

Official static website prototype for the **`@ilovevisnagar`** Instagram page (Visnagar, Mehsana · Gujarat).

## Features
- **4 Languages (instant switcher):** English (`EN`), Hinglish (`HG`), ગુજરાતી (`ગુજ`), and हिन्दी (`हिं`)
- **Live Reels Feed:** Live Now, Upcoming, and Posted reels with category filters (`Food`, `Heritage`, `Events`, `Culture`), search bar, timeline spotlight, and Instagram Reel embed/preview modal.
- **Promotion Reels Showcase:** Featured local business collaboration stage with progress selector tabs, KPIs (`Reach`, `Likes`, `Saves / Shares`), and campaign grid.
- **Promotion Packages & Booking Desk:** Editable pricing tiers + add-ons, interactive direct channel tuner (`WhatsApp`, `Instagram`, `Phone`, `Email`), booking form saving straight to the Admin Inbox, and one-tap pre-filled WhatsApp launch.
- **Owner Admin Studio (Default PIN: `2026`):**
  - Add, edit, delete, and feature **Live Reels** (with photo presets, custom URLs, or local photo upload)
  - Add, edit, and delete **Promotion Reels**
  - Edit **Packages & Prices**, contact info, WhatsApp number, reach stats, and **Owner PIN**
  - Manage incoming **Booking Inquiries** (`New` → `Contacted` → `Confirmed` → `Completed`) with one-click WhatsApp reply
  - **Backup / Code Export:** Download updated `js/data.js` or JSON backup anytime!

## How to Run Locally
Open `index.html` directly or serve with:
```bash
python3 -m http.server 8080
```

## How to Update Permanently
1. Click **Admin** in the top bar (default demo PIN: `2026`).
2. Add your real reels, Instagram Reel URLs, WhatsApp number, and prices.
3. Go to **Backup / Code** → **Download `js/data.js`**.
4. Replace `js/data.js` in your repository and push to GitHub Pages (or Netlify/Vercel).

> Note: Because this version runs purely as a static site with zero backend required, edits made in Admin Studio are saved in your browser's `localStorage` until you export `js/data.js` (or connect a cloud backend like Firebase/Firestore later for multi-device live sync).
