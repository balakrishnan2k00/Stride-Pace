<div align="center">
  <img src="public/pwa-192x192.png" alt="Stride & Pace App Icon" width="72" height="72" />
  <h1>Stride &amp; Pace</h1>
  <p><strong>Private Gym Routine, Machine Console Calibration Logger &amp; 21-Day+ Habit Tracker PWA</strong></p>
</div>

![Modern gym floor with elliptical cross-trainer, treadmill, and dumbbells](src/assets/images/readme_hero_banner_1797234471774.jpg)

## Overview

**Stride & Pace** is a mobile-first Progressive Web App (PWA) built for private, single-owner gym tracking via Google Sign-In and Firebase Firestore. It pairs exact console logging for **Cross-Trainer (Elliptical)** and **Turbuster Treadmill** workouts with a full four-phase gym routine checklist covering **Warm-Up**, **Weightlifting**, **Cardio**, and **Ending & Cooldown**—plus daily Web Push reminders and a **21-Day+ Habit Journey** tracker.

---

## Key Features

- **Exclusive Google Sign-In & Firestore Lock**: Authenticated exclusively with Google Sign-In (`signInWithPopup`) and enforced end-to-end by hardened Firestore security rules (`firestore.rules`).
- **Two-Machine Console Calibration Logger**:
  - **Cross-Trainer (Elliptical)**: `TIME (MM:SS)`, `DISTANCE (km)`, `CALORIES (kcal)`, `RPM`, `RESISTANCE / MODE (P or level)`, `WATT`, `SPEED (km/h)`, and optional `PULSE (bpm)`.
  - **Turbuster Treadmill**: Quick keys for `INCLINE % (0–15)` and `SPEED km/h (1–15)`, `CALORIES (kcal)`, `DISTANCE (km)`, optional `HEART RATE (bpm)`, and `TIME (min:sec)`.
  - Includes a built-in **Live Gym Timer**, **Repeat Last** one-tap prefill, **Personal Best (PR)** detection, and live pace (`/km`) and burn-rate (`kcal/min`) readouts.
- **Complete 4-Phase Gym Routine & Check-Off System**:
  - Switch between **Full Body**, **Push**, **Pull**, **Legs & Core**, and **Cardio Mix** splits.
  - Check off exercises across **1. Warm-Up & Mobility**, **2. Weightlifting & Strength** (with `Sets × Reps × Weight kg` logging and a built-in **Rest Timer**), **3. Cardio Finisher** (with one-tap jumps to machine console loggers, Spin Bike, and Rowing Machine), and **4. Ending & Cooldown** stretches.
  - Add custom exercises, cardio sessions, or recovery items to any routine split.
- **21-Day+ Habit Tracker & History**:
  - Interactive check-in grid that advances automatically through `21 → 30 → 60 → 90+` day milestones, counting both cardio machine logs and checked-off gym routines.
  - 7-day / 14-day calorie charts, progressive overload strength logs, and one-click **CSV / JSON** export.
- **Daily Web Push Reminders & Offline PWA**:
  - VAPID-backed Express push scheduling (`/api/push/*`) paired with local notification fallbacks, **Morning** and **Evening Gym Routine** presets, a custom reminder builder, and Workbox Service Worker caching.

---

## Strength, Cardio & Recovery Flow

![Strength training dumbbells, running shoes, recovery mat, and water bottle](src/assets/images/readme_strength_recovery_1797234472151.jpg)

---

## Machine Console Reference Photos

Real gym machine console calibrations supported by the **Console Photos** inspector and one-tap importer:

| Cross-Trainer (48:43 · 3.52 km · 74 kcal) | Cross-Trainer (31:54 · 3.22 km · 64 kcal) |
| :---: | :---: |
| <img src="public/assets/aistudio/WhatsApp_Image_2026-12-14_at_12.23.00_PM__3__2268541d.jpeg" alt="Cross-Trainer console reading 48:43, 3.52 km, 74 kcal" width="320" /> | <img src="public/assets/aistudio/WhatsApp_Image_2026-12-14_at_12.23.00_PM__1__f72c84a2.jpeg" alt="Cross-Trainer console reading 31:54, 3.22 km, 64 kcal" width="320" /> |

| Turbuster Treadmill (20:23 · 1.30 km · 84.0 kcal) | Turbuster Quick Incline & Speed Keypad |
| :---: | :---: |
| <img src="public/assets/aistudio/WhatsApp_Image_2026-12-14_at_12.23.00_PM_3ed7f9d7.jpeg" alt="Turbuster treadmill console reading 20:23, 1.30 km, 84.0 kcal" width="320" /> | <img src="public/assets/aistudio/WhatsApp_Image_2026-12-14_at_12.23.00_PM__2__c52f7613.jpeg" alt="Turbuster treadmill keypad quick keys" width="320" /> |

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide React
- **Backend & Push**: Node.js, Express, `web-push` (VAPID)
- **Auth & Database**: Firebase Authentication (Google Sign-In) & Cloud Firestore (`machineLogs`, `ownerSettings`, `routineCheckins`, `strengthLogs`, `customRoutineItems`)
- **PWA**: `vite-plugin-pwa`, Workbox (`injectManifest`)

---

## Project Structure

```text
├── firestore.rules              # Hardened owner-locked Firestore security rules
├── firebase-blueprint.json      # Firestore collection & entity schema definitions
├── server.ts                    # Express server + VAPID Web Push scheduler & API routes
├── public/assets/aistudio/      # Machine console calibration reference photos
└── src/
    ├── App.tsx                  # Root app shell, navigation & auth gate
    ├── firebase.ts              # Firebase Auth + Firestore initialization
    ├── sw.ts                    # Custom Service Worker for offline & push notifications
    ├── data/
    │   ├── gymRoutines.ts       # 5 workout splits across Warm-up, Lifting, Cardio & Ending
    │   └── machineSpecs.ts      # Cross-Trainer & Treadmill specs, presets & bounds
    ├── hooks/
    │   ├── useMachineLogs.ts    # Firestore sync for machine logs & targets
    │   ├── useGymRoutine.ts     # Firestore sync for routine check-ins & strength logs
    │   └── usePushNotifications.ts
    └── components/              # LogView, RoutineView, HistoryView, RemindersView, SettingsView
```

---

## Getting Started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment**

   Copy `.env.example` to `.env` if running locally outside AI Studio and ensure `firebase-applet-config.json` is present.

3. **Run development server** (port `3000`)

   ```bash
   npm run dev
   ```

4. **Type-check, build, and validate Firestore rules**

   ```bash
   npm run lint
   npm run build
   npx eslint firestore.rules
   ```
