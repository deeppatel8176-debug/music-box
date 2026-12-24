# MusicBox Landing Page, Android APK & Apple PWA

This `website/` folder contains:

- `index.html` — Simple landing page with the MusicBox logo, Android `.apk` download button, and Apple iPhone/iPad PWA install guide.
- `app/` — Standalone **MusicBox PWA player** (`index.html`, `styles.css`, `app.js`) that works 100% offline with IndexedDB storage, playlists, favourites, shuffle/repeat, EQ, and sleep timer.
- `manifest.webmanifest` — Sets `start_url` to `./app/` so **opening the installed Apple/Android PWA launches the player directly — NEVER the landing page**.
- `sw.js` — Service Worker caching the app shell for offline use.
- `icons/` — Clean full-bleed PNG icons generated from `assets/icon.png` on `#11213B` navy background (no white corners):
  - `apple-touch-icon.png` (180×180 — iOS Home Screen icon)
  - `icon-192.png` (192×192)
  - `icon-512.png` (512×512)
  - `icon-maskable-512.png` (512×512 — Android adaptive/maskable icon)
  - `logo.png` (256×256)
  - `favicon-64.png` (64×64)

## Adding the Android APK (keeping the exact same logo)

1. Build your signed Android APK (e.g. via Capacitor wrapping `website/app/` or your Android project).
2. Before building the APK, set the Android launcher icon using `website/icons/icon-512.png` (and `#11213B` as the adaptive icon background color, with `website/icons/icon-maskable-512.png` as foreground):
   - In Android Studio: **Right-click `res` → New → Image Asset → Launcher Icons (Adaptive and Legacy)** → pick `website/icons/icon-maskable-512.png` as Foreground Layer and `#11213B` as Background Color.
   - Or with Capacitor: put `icon.png` (copy of `website/icons/icon-512.png`) in `resources/` and run `npx @capacitor/assets generate --android --iconBackgroundColor #11213B`.
3. Copy the resulting signed APK to:
   ```text
   website/downloads/MusicBox.apk
   ```
4. Once `website/downloads/MusicBox.apk` exists, the landing page automatically enables direct download, shows its file size in MB, and keeps the exact same MusicBox logo after install.

## Apple (iOS / iPadOS) PWA

1. Host the `website/` folder over **HTTPS** (e.g., GitHub Pages, Netlify, or Vercel — iOS Safari requires HTTPS for Service Workers & PWA install).
2. Open the URL in **Safari** on iPhone/iPad.
3. Tap **Install for iPhone / iPad (PWA)** → **Open Player** → **Share → Add to Home Screen**.
4. The Home Screen icon uses the exact MusicBox logo (`apple-touch-icon.png`) and **always opens `./app/` directly**, never the landing page.
