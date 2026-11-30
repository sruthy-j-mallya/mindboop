# 059 — Recurring tasks

Status: done
Date: 2026-11-30

## Goal

Let a scheduled task repeat ("every 2 weeks on Mon and Wed", "the last workday of the month"), set from the schedule
picker with a preview of its dates, drawn at each occurrence on the Calendar, with single occurrences skippable there.

## Decisions

| Area | Choice |
| --- | --- |
| Model | One task per series. `starts_at` is always the occurrence due now; completing it moves the task on to the next occurrence and unticks its steps (`is_completed` stays false until a series with `UNTIL`/`COUNT` runs out). Home, Inbox and overdue lists needed no change |
| Storage | `tasks.recurrence_rule` (RFC 5545 RRULE without DTSTART), `recurrence_time_zone` (the browser's IANA zone), `recurrence_anchor_at` (DTSTART, where the series was last set, so `INTERVAL` stays aligned while `starts_at` moves) and `skipped_occurrences` (datetime[]) |
| Rules | Only what the picker builds: `FREQ` + `INTERVAL`, `BYDAY` (with positions), `BYMONTHDAY` (-1 = last day), `BYMONTH`, `BYSETPOS`, `UNTIL` or `COUNT`. "Skip weekends" drops weekend dates (`BYDAY=MO,…,FR` as a filter), rather than moving them to a workday |
| Server expansion | `Recurring` concern on `Task`, using the `rrule` gem in the task's zone. `RRule::Rule#from(limit:)` miscounts for COUNT/INTERVAL rules, so the concern walks `#each` lazily instead. A long-overdue task completes on to its next date from today |
| Anchoring | A new rule, zone or `recurrence_anchor_at` restarts the series there and snaps `starts_at` to its first date. The picker sends the anchor only when the rule or start changed. Moving `starts_at` alone (Calendar drag) moves just the occurrence due now; moving it back to an earlier occurrence is allowed even in the past, so Undo works |
| Skips | `POST/DELETE /api/tasks/:task_id/skipped_occurrences(/:starts_at)` (`TaskSkippedOccurrencesController`, `Task#skip_occurrence!`/`#unskip_occurrence!`). Skipping the current occurrence moves the task on; Undo moves it back |
| Client expansion | `utils/recurrence` wraps rrule.js in floating UTC (wall-clock times in, wall-clock times out) so 9am stays 9am across DST; also `toRRule`/`fromRRule` (round-trip), `describeRecurrence`, `getRecurrenceError` |
| Picker | Below the tabs (Date and Duration): a Repeat row opening a menu of Daily, Weekly (start's day), Monthly (start's date), Yearly, Every weekday, Custom, and Don't repeat once set; then an "Endlessly" row (Never / On a date / After N times). Custom opens a panel below the row with Cancel/OK: "Every [N] [unit]", weekday circles, monthly Each (1–31 + Last day, Skip weekends) / On the (First…Last + weekday, day, weekend day) / Workday (First…Last workday), yearly Each (month pager + dates) / On the (month + position). No "By due dates" mode |
| Preview | The Date tab's calendar fills each occurrence day softly; the Duration tab has no preview |
| Calendar | `calendar_events` also returns repeating tasks starting before `to`; `toCalendarEvents` draws each occurrence in the visible range. Only the current occurrence can be dragged. Events show a repeat icon; clicking any occurrence opens the task with "Skip this occurrence" in its menu |
| Completion | `useCompleteTask`: a repeating task stays in its list; the toast names the next date and Undo moves the date back (steps stay unticked) |
| Labels | `ScheduleLabel` shows a repeat icon named by the repeat |
| Sample data | `SampleData::Seeders::TasksSeeder` adds a repeating task of each kind for the demo user (every weekday with one skipped occurrence, weekly with COUNT, every other week, last workday of the month, dates skipping weekends, second Tuesday until a date, yearly, and an overdue weekly one), so `bin/setup` shows repeats on every screen |
