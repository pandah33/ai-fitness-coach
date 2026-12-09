---
id: 004
title: Web app V1 — profile, log, today, week, ask the coach
status: approved   # by the owner's standing delegation (2026-12-04)
risk: normal
owner: Yann
branch: feat/web-app
---

## Problem
The engine and the coach need a simple, phone-friendly interface.

## Outcome
A single-page web app: set up a profile, log runs and strength sessions, see today's session and the
week, check in (sleep, fatigue, pain), and ask the coach.

## Acceptance criteria
- [ ] AC1 — Profile: age, sex, height, weight, max HR (or estimate), goal (event + date, or weight),
      equipment, sessions per week → stored in the browser only
- [ ] AC2 — Today screen shows the session from `src/core/` (not from the model) and updates after a check-in
- [ ] AC3 — Week screen shows the plan with zones and the volume rule applied
- [ ] AC4 — Log: add/edit/delete runs and strength sessions; export/import as a JSON file
- [ ] AC5 — Ask the coach calls `api/coach` with a summary of profile and recent log; errors are shown
- [ ] AC6 — Works at 390 px width; keyboard accessible; text contrast ≥ 4.5:1
- [ ] AC7 — A demo mode with a fictional profile, so the app can be shown without personal data

## Out of scope
Accounts, sync, Garmin/Strava import, deployment of `api/coach` (needs access protection first).

## Build notes
- One screen with five tabs (Today, Week, Log, Coach, Profile), everything stored in `localStorage` under one key; the session token for the coach is stored separately.
- Imported files go through the same validation as the coach endpoint, entry by entry; a bad file is refused with a message.
- The demo profile is fictional and its race date moves with today (20 weeks ahead), so the demo never shows a past goal.
- An error boundary offers to reset this browser's data if stored data ever breaks a screen.
- AC6: contrast is checked by a unit test on the CSS colour pairs (WCAG formula); layout checked at 390 px in a headless browser (no horizontal scroll, no page errors). Tap targets are 44 px.
- The Coach tab shows the endpoint's error until `api/coach` is deployed (owner decision pending).

### Judge round 1 (opus) → fixes
- Log entries can be edited (form filled from the entry, replaced in place); strength entries have focus and heavy-legs fields. Exercises and loads per set are kept when editing but not editable yet (follow-up).
- Every new entry goes through the endpoint's validator; the date is required. `load()` drops saved entries, profiles and check-ins that fail validation, so one bad entry can't break every screen.
- Profile limits come from the validator (`LIMITS`); day counts are integers 2–6 runs and 0–3 strength sessions in both places.
- Imported check-ins are validated and keyed by ISO day.
- The runner's block shows sets × reps from `src/core`, not a hard-coded string.
- "Delete my data" also removes the coach access code.
- Switching tabs moves focus to the section heading. Demo race date asserted 20 weeks ahead. 85 tests.

### Judge round 2 (opus) → fixes, verified by command only (last round)
- Edit keeps a reference to the entry, not its position; deleting another row or importing a file no longer redirects the edit. Checked in a headless browser with the judge's scenario (edit, delete the oldest row, save): no entry lost.
- A stored profile that is only out of range (older form allowed 300 kg) is clamped to `LIMITS`; one that can't be repaired is copied to a backup key before anything is saved, never dropped silently.
- Profile tab has a focusable h1 when a profile exists. Limits tests tightened (both inputs, 1/7 runs and 4 strength sessions refused). 87 tests.
