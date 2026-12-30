# AI VIDEO STUDIO — Setup, API, Database & Android APK Build Guide

## 1. Architecture Overview
- **Frontend**: React 19 + Vite + Tailwind CSS v4 + `vite-plugin-pwa` (installable on Android, iOS, and desktop).
- **Backend**: Express + TypeScript (`server.ts`) keeping `GEMINI_API_KEY` strictly on the server with rate limiting, `zod` input validation, Firebase ID token verification, and asynchronous job polling.
- **Database & Auth**: Firebase Auth (Google Sign-In) + Cloud Firestore (rules defined in `firestore.rules` and schema documented in `firebase-blueprint.json`).
- **Editing Studio**: Local browser-based HTML5 Canvas + `MediaRecorder` timeline editor exporting real `.webm` videos with transitions, subtitles, color grades, and synchronized audio tracks.

## 2. Environment Variables
Configure these in your server environment (or AI Studio **Settings > Secrets**):
- `GEMINI_API_KEY` — Gemini API key used server-side by `server.ts`.
  - **Free tier works for**: Prompt Enhancement (`gemini-helium`), Multi-Scene Storyboards (`gemini-helium`), and Hindi/English AI Voice Generation (`gemini-3.8-flash-lite-tts` / `gemini-3.8-flash-tts`).
  - **Paid billing-enabled tier required for**: Video Generation (`gemini-omni-1.2-flash`), Image Generation/Editing (`gemini-3.1-flash-lite-image`, `gemini-nano-banana-3`), and Music Generation (`lyria-3-clip-preview` / `lyria-4`).
- `APP_URL` — Hosted origin URL.
- `PORT` — HTTP server port (defaults to `3000`).

## 3. Running & Building
```bash
# Install dependencies
npm install

# Run full-stack development server (Express + Vite on port 3000)
npm run dev

# Build production frontend bundle
npm run build

# Start production server
npm start

# Type-check & lint Firestore rules
npm run lint
npx eslint firestore.rules
```

## 4. Database Schema (Firestore)
Collections (all owner-scoped with `request.auth.uid`):
- `/users/{userId}` — Private profile, plan (`free` | `creator` | `studio`), credit balances, language/aspect preferences.
- `/projects/{projectId}` — Saved projects, tool ID, prompt, camera/style config, storyboard notes.
- `/generations/{generationId}` — Append-only job history logs with model names, status, and errors.
- `/favoritePrompts/{promptId}` — Reusable bookmarked prompts.
- `/creditLedger/{entryId}` — Immutable transparent credit usage ledger.

Deploy updated rules anytime with Firebase CLI or AI Studio rules deployment:
```bash
firebase deploy --only firestore:rules
```

## 5. Android APK Build Support (Capacitor)
AI VIDEO STUDIO is already configured as a responsive **Progressive Web App (PWA)** with standalone manifest and Android-compliant icons (`192x192`, `512x512`, maskable `512x512`). Users can install it directly from Chrome on Android via the **Install App** button.

To package a native **Android APK / AAB** using Capacitor:
```bash
# 1. Build the web app
npm run build

# 2. Install Capacitor
npm install @capacitor/core @capacitor/android
npm install -D @capacitor/cli

# 3. Initialize Capacitor project
npx cap init "AI VIDEO STUDIO" "com.aivideostudio.app" --web-dir=dist

# 4. Add Android platform and sync assets
npx cap add android
npx cap sync android

# 5. Open in Android Studio to build signed APK/AAB
npx cap open android
```
> Note: For a packaged APK calling `/api/*`, point API fetches to your deployed HTTPS backend origin (`https://your-service-domain.run.app`) and allowlist that origin in Express CORS + Firebase Auth Authorized Domains.
