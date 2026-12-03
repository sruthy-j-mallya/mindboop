# 064 — Drag tasks to nest them and change their level

Status: done
Date: 2026-12-01

## Goal

In the Inbox and area lists, nest a task under another or move it to a different level by dragging its row, alongside
the existing drag onto an area.

## Decisions

| Area | Choice |
| --- | --- |
| Drop zones | Each task row is a drop target. The top and bottom 30% of a row (`BESIDE_EDGE_RATIO`) put the task beside the row, at the row's level (under the row's list parent, or at the top). The middle makes it the row's subtask. Lists are sorted by date, so "beside" sets the level, not a position |
| Indicators | Inside: the row gets the primary ring. Beside: a primary line along the row's top or bottom edge, at its indent. Only a drop that would change something shows one |
| Invalid drops | The dragged row and every row below it in the tree are disabled drop targets (`ancestorIds`, passed down through `SubtaskList`). A drop that leaves the task where it is does nothing |
| Collisions | Task drags use `pointerWithin`, so the pointer picks the row or area, and the zone comes from the pointer's height on the row. Keyboard drags have no pointer, so they fall back to `rectIntersection` and the dragged row's middle. The zone travels as collision `data.zone` and is read by the rows and the drop |
| Keyboard | Up and down move a task in 8px steps (`TASK_KEYBOARD_STEP`), so they can stop in each zone. Moves over a row are announced as where the task would go |
| Drag node | The row `div` (not the `li`) is both the draggable and the droppable, so subtasks aren't part of its rect. The whole `li` fades while dragged, because the subtasks move with it |
| Drop | `useNestDroppedTask` uses `useNestTask` from 063, so a drop shows `Moved “X” under “Y”` or `Moved “X” to the top` with Undo. A failure shows as an error toast |
| API | No change: `PATCH /api/tasks/:id { parent_id }` |

## Out of scope

- The pane's subtask tree isn't draggable.
- Reordering within a level: list order still comes from due dates.
