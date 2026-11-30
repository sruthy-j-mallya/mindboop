# 059 — Pick a date while adding a task

Status: done
Date: 2026-11-30

## Goal

Let users set a date or duration on a task as they add it from a list (an area of life or the Inbox), instead of
adding it and then opening it to schedule it.

## Decisions

| Area | Choice |
| --- | --- |
| Picker | The shared `SchedulePicker` (Date / Duration tabs), so it behaves like the row and pane pickers. Its Clear reads "Remove date" |
| Trigger | Inside the add-task field on the right: a calendar icon button ("Set a date for the new task") until a date is picked, then a chip with the `ScheduleLabel`, styled like a task row's date chip. The field is a wrapper styled as the `Input`, with a borderless `<input>` inside |
| Focus | Closing the picker returns focus to the title (`SchedulePicker` now takes `onCloseAutoFocus`), so Enter adds the task |
| Payload | The schedule fields go with `create` only when a date is picked; an undated task sends just the title and area, as before |
| After sending | Title and date clear together. On failure both come back if the title is still empty |
| Bug fixed | The picker's form is portalled, but React bubbles its submit through the portal into any form the trigger sits in, so OK submitted the add-task form. `SchedulePicker` now stops the submit's propagation |

No backend change: `Api::TasksController#create` already permits the schedule fields and validates the start.
