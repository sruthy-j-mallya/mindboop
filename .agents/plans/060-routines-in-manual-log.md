# 060 — Log a routine's time from the Calendar

Status: done
Date: 2026-12-01

## Goal

When logging time by hand from the Calendar, typing in the popover offers matching routines next to matching tasks,
so a session can be logged on a routine.

## Decisions

| Area | Choice |
| --- | --- |
| Server | No change: `POST /api/time_logs` already takes `mode: "manual"` with `routine_id` (plan 048), refuses an archived routine (404), and keeps the overlap and future-time rules |
| Form | The `task` field becomes `link: { kind: "task" \| "routine", id, title, emoji? } \| null`. A link wins over a typed title; `buildLogTimePayload` sends `taskId` or `routineId` |
| Matching | Routines are matched on the client from `useRoutines` (a user keeps a handful), active only, by title, ignoring case. Tasks are still searched on the server. Both use the debounced term, up to `SUGGESTION_LIMIT` (5) each |
| UI | One "Or link a routine or task" list (`Suggestions`), routines first with their emoji, tasks with the link icon. The picked one shows as "Logged to 📝 Morning pages" with an Unlink button |
