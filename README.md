<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/7250c51b-a12f-427d-8ba0-2b3eee983d7b
## Problem Statement
People face sudden, time-critical crises every day — a medical emergency,
a missed deadline, a vehicle breakdown, a fraud call — with no fast,
intelligent way to know what to do next. Every second of confusion costs.

## Solution
RescueNow is an AI-powered emergency response web app that accepts any
last-minute crisis in plain language, identifies the crisis type automatically,
rates its severity, and returns the exact 3 steps to take — in under 3 seconds.

No categories to select. No registration required. Works offline for emergency
numbers. Installable as a PWA.

## Key Features
- **Universal crisis detection** — AI classifies any emergency dynamically
- **Pre-classifier layer** — critical keywords (cardiac arrest, fire, suicide)
  trigger emergency numbers in under 200ms, before the AI responds
- **Streaming AI response** — steps appear as Gemini generates them
- **Nearby services map** — OpenStreetMap + Nominatim finds hospitals,
  mechanics, pharmacies near the user's GPS location
- **Action generator** — drafts WhatsApp/email message, downloadable checklist,
  step alternatives, 4-language translation (Hindi, Tamil, Telugu, Kannada)
- **Crisis history** — saves past crises locally + syncs to Firestore
- **Offline fallback** — service worker caches emergency numbers for zero-network
- **Voice input** — Web Speech API with en-IN dialect
- **PWA** — installable on Android/iOS home screen

## Tech Stack
| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS, Framer Motion |
| AI | Gemini 1.5 Flash via Google AI Studio API |
| Maps | Leaflet.js + OpenStreetMap + Nominatim |
| Backend | Express.js + TypeScript |
| Database | Firebase Firestore |
| Auth | Firebase Auth (Google Sign-In, optional) |
| Hosting | Google Cloud (via AI Studio deploy) |
| PWA | Web App Manifest + Service Worker |

## Google Technologies Used
- Gemini 1.5 Flash API (via Google AI Studio)
- Firebase Firestore
- Firebase Authentication
- Google Cloud hosting
- Web Speech API (en-IN locale)

## Accuracy Architecture
1. JS pre-classifier — instant keyword triage before any API call
2. `responseMimeType: "application/json"` — forces valid JSON output
3. `temperature: 0.2` — low randomness for high factual accuracy
4. Few-shot examples in system prompt — calibrated on Indian emergency scenarios
5. Confidence score validation — re-prompts if confidence < 0.55
6. Output validator — enforces exactly 3 steps, injects emergency numbers if missing

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`
