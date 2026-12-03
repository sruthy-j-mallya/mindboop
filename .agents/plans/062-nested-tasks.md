# 062 — Nested tasks (subtasks)

Status: done
Date: 2026-11-30

## Goal

Let a task have subtasks, and those subtasks their own, to any depth. Show the tasks as a tree in the Inbox and area
lists, list a task's subtasks in its pane, and show a trail of parent tasks above a subtask's title.

## Decisions

| Area | Choice |
| --- | --- |
| Model | `tasks.parent_id` (uuid, self-referencing, `on_delete: :nullify`, indexed). `Task belongs_to :parent` (optional) and `has_many :subtasks`. The parent must be the user's own and undeleted, and can't be the task itself or one of its subtasks (no loops) |
| Tree queries | Recursive CTEs: `Task.descendants_of(task)` (the whole subtree) and `Task#ancestors` (top of the tree down to the parent) |
| Areas | A task and its subtasks share one area (or the Inbox). A new (or re-parented) subtask goes in its parent's area, whatever area is sent. Moving a task to another area moves its whole subtree. Moving a subtask on its own to another area detaches it from its parent (it goes to the top there, with its own subtasks) |
| Delete / undo | Deleting a task deletes its whole subtree (each subtask is discarded in turn, so a session on it ends). Restoring it brings back the subtasks deleted at that time or after, not those deleted on their own before. A subtask restored while its parent is still deleted comes back at the top |
| Completion | Cascaded: completing a task completes its open (undeleted) subtasks at any depth, stamping them with its `completed_at`. Reopening it (the Undo in the toast) reopens only the subtasks with that same `completed_at`, so those completed on their own before stay completed. An open subtask whose parent is completed (reopened or added later) shows at the top of its list |
| API | `parent_id` is a writable task field (`null` moves a subtask to the top). `GET /api/tasks` takes `parent_id` (one level down) and `is_top_level` (tasks whose parent isn't in the same filtered list). Every task has `parent_id`, `subtasks_count` and `open_subtasks_count`; a task on its own (show, create, update, restore) also has `ancestors` (`{ id, title, life_area_id }`) |
| List UI | `TaskList` asks for `isTopLevel`. A row with open subtasks has a chevron (`Hide/Show subtasks of <title>`, open by default) and renders `SubtaskList` under it: the same list filters plus `parentId`, indented with a rail, recursively |
| Pane UI | `TaskDetails` shows `TaskTrail` (a `Parent tasks` nav above the title, each ancestor a link to its pane) and `Subtasks` (open first, then completed; tick to complete or reopen; title opens the subtask; `New subtask` field). The Timer leaves the subtasks out. A task without subtasks skips the request |
| Cache | Task mutations also invalidate the other open task details (`QUERY_KEYS.TASKS.DETAILS`), since a change can alter another task's subtasks or trail |
| Sample data | `TasksSeeder#subtasks`: a three-level tree under "Plan the weekend trip" (with a completed and a deleted subtask), and subtasks under the quarterly report and the garage |
