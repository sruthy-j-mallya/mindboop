# 065 — Put subtasks in order

Status: done
Date: 2026-12-01

## Goal

Let the user set the order of a task's subtasks, by dragging them in the task pane and in the Inbox and area lists.

## Decisions

| Area | Choice |
| --- | --- |
| Model | `tasks.position` (integer, not null, index `[parent_id, position]`), added in the branch's `20261130120000_add_parent_and_position_to_tasks` migration (edited in place, backfilled by `created_at`). `Task` includes `Positionable` with `positioned_within :user_id, :parent_id`; `Positionable` now takes several owner keys |
| New and moved | A new subtask goes last. A task given a new parent (or moved to the top) goes last there (`place_last_under_new_parent`). Positioning under a parent locks the parent row first, so two subtasks added at once can't take the same position |
| Placing | `Task#move_beside!(sibling_id, after:)` works out the sibling's index among the kept siblings and calls `move_to!`. A sibling under another parent raises a validation error |
| API | `PATCH /api/tasks/:id` takes `before_id` or `after_id`, applied after any `parent_id` change in the same transaction (422 "Can only be placed beside a task under the same parent", with nothing saved). `GET /api/tasks?parent_id=` lists in position order. Top-level lists stay sorted by date |
| Pane | Each tree level is its own sortable `DndContext` (as with steps): subtasks still to do get a hover handle (`Reorder <title>`) and move within their level, taking their subtasks with them. Completed ones stay below them and can't be dragged. `useDroppedOrder` shows the drop at once, and its new `clearMove` puts the order back if the save fails |
| List | Beside a subtask row, the top and bottom edges now mean just above or below it (`before_id` / `after_id`). Rows carry their `neighbours`, so a drop that leaves a task in place does nothing. Beside a top-level row still only sets the level, as that list is sorted by date |
| Undo | The undo toast puts a moved subtask back before its old next sibling, or after its old previous one (`getPreviousPlace`) |
| Toasts | `Moved “X” under “P”`, `to the top`, `above “R”` or `below “R”` (`describeMove`). The keyboard announcements say where a task would go in the same words |
