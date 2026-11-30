# 059 — Routine archiving

Status: done
Date: 2026-11-30

## Goal

Put away routines the user isn't doing for now without deleting them: an Archive option in each routine's `...` menu,
and Active and Archived tabs on the Routines page (Active by default).

## Decisions

| Area | Choice |
| --- | --- |
| Model | `routines.archived_at` (datetime, null). `Routine.active` / `Routine.archived` scopes, `archive!` (keeps the first date) and `unarchive!`. Independent of Discard: a deleted routine is gone, an archived one is only put away |
| API | `POST` / `DELETE /api/routines/:routine_id/archive` (`RoutineArchivesController`, authorized as `update?`), answering with the routine. `GET /api/routines` lists archived ones too, with `archived_at`: a user keeps a handful, and the pane, Timer and starting sound look routines up by id |
| Sessions | An archived routine takes no new session, started or logged by hand: `TimeLogsController` finds the routine through `active` (404). A session already running carries on |
| Order | An archived routine keeps its `position`, so it comes back where it was. The Active tab drags among the active ones but sends the index among all of them (archived included), which keeps the active ones in the order dropped |
| UI: list | `RoutineList` has Active / Archived tabs (component state, Active first; New switches to Active). Active is the sortable list (`ActiveList`), with ideas only while there's no routine at all, and a hint when every routine is archived. Archived (`ArchivedList`) shows the latest archived first, without drag handles or Start |
| UI: actions | Archive / Unarchive sits between Edit and Delete in the row's `...` menu (`EditDeleteMenu` takes extra items as `children`), its right-click menu and the pane's `...` menu. Archiving shows a toast with Undo; unarchiving a short confirmation (`useRoutineArchiving`, promise-based so it survives the row unmounting) |
| UI: pane | An archived routine's pane hides Start and the reminder, shows a note with Unarchive, and its month grid is view-only |
| Reminders | `isReminderDue` skips archived routines; their reminder settings stay for when they're back |
| Fix | `RoutinePane` keyed `Steps` and `MonthActivity` with the same `routine.id`. The new conditional slot before them made React fall back to keyed matching and leave stale `Steps` copies behind (the checklist e2e flaked). They now have distinct keys |
| Out of scope | Remembering the tab across reloads or in the URL, bulk archiving, archiving from the Timer |
