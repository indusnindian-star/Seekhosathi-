# SeekhoSaathi AI v0.4.1 — Functional PWA update

A mobile-friendly, installable learning web app for Indian students in Classes 7–9.

## Included
- Mathematics and Science lessons in English and Hindi.
- Class 7, 8 and 9 selector, topic navigation and practice quizzes.
- Hints, answer explanations, lesson completion and practice points.
- Progress and learning preferences saved locally in the browser. Existing v0.3 progress is migrated on first use.
- PWA manifest, app icons, install prompt and offline app-shell caching.
- Optional live AI tutor through a server-side OpenAI Responses API connection. Demo tutor remains available when the AI service is not configured or cannot be reached.
- Backend health endpoint at `/api/health`, request validation, request-size limit, timeout, safe static-file path handling and correct web manifest MIME type.

## Run locally
Requires Node.js 18 or newer. From this folder:

```bash
npm start
```

Open `http://localhost:3000`. Check server syntax with `npm run check`.

## Enable live AI tutoring
Set environment variables on the server (do not put secrets in browser files):

```bash
OPENAI_API_KEY=your_secret_key
OPENAI_MODEL=gpt-4.1-mini
PORT=3000
```

Restart the server. Visit `/api/health`; `aiConfigured` should be `true`. AI calls require internet access and an API account with billing/usage enabled. Never share your API key publicly.

## Install on Android
Deploy the Node app to an HTTPS host, open its URL in Chrome on Android, then choose **Install app** or Chrome menu → **Add to Home screen**. HTTPS is required for PWA installation outside localhost.

## Important limitations
- This release does not include user accounts or cloud-synced progress. Progress is stored on the current browser/device.
- It is a PWA, not a signed APK.
- Lessons and quizzes are a starter library, not complete coverage of every chapter in the Indian curriculum.
- Live AI is optional and needs your own server-side API key.
