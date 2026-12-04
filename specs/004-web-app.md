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
