# 063 — Nested tasks: quieter pane, tree view, linking existing tasks

Status: done
Date: 2026-12-01

## Goal

Rework the UI from 062 so subtasks feel like an add-on rather than a core part of every task:

1. Adding a subtask moves into the task's `⋯` menu.
2. The pane shows nothing about subtasks until a task has some: no `Subtasks` heading, no `New subtask` field.
3. A task with subtasks shows them in the pane as the same tree the lists use. The task's direct subtasks are listed;
   anything deeper stays collapsed until opened.
4. Two tasks that already exist can be linked as parent and child, from either side, and a subtask can be moved back
   to the top.

## Design

### Pane, task without subtasks

The pane looks the same as it did before 062. Subtasks only show up in the menu.

```
 Plan the trip / Book travel                       ← trail (subtasks only, unchanged)
 ☐  Book the train                    ⋯  ▶ Start
    📅 Fri 5 Dec   🏷 Personal   ⏱ 30m

    Steps …
    Breadcrumbs …
    Description …
```

### `⋯` menu

```
 ┌──────────────────────────────┐
 │ ☑  Add step                  │   (only while there are no steps, as now)
 │ ⊞  Add subtask             ▸ │──┐
 │ ↳  Move under a task…        │  │  ┌───────────────────────┐
 │ ↰  Move out of “Book travel” │  └─▶│ ＋ New subtask        │
 │ ──────────────────────────── │     │ ⌕  Existing task…     │
 │ 🗑 Delete task               │     └───────────────────────┘
 └──────────────────────────────┘
```

- **Add subtask ▸ New subtask** adds an empty subtask row at the end of the tree and focuses it, the way `Add step`
  adds a step draft. Enter saves it and opens the next draft row. Escape, or leaving the row empty, discards it.
  The task's first subtask makes the tree appear.
- **Add subtask ▸ Existing task…** opens the task picker and puts the picked task under this one.
- **Move under a task…** opens the task picker and makes this task a subtask of the one picked.
- **Move out of “Parent”** only appears on a subtask. It sets `parentId: null`, which moves the task to the top.
- The Timer pane (`isOnTimer`) leaves out all of the subtask items, the same way it already leaves out the tree.

`DropdownMenuSub` is already in `components/ui/dropdown-menu.tsx`. A submenu keeps the menu at five entries. It
also groups the two ways of adding a child, which leaves `Move under…` as the one way of choosing a parent.

### Pane, task with subtasks: the tree

The tree goes under the steps, where the `Subtasks` section is now, with no heading. A visually hidden label
(`<section aria-label="Subtasks">`) names it for screen readers.

```
 ☐  Plan the weekend trip                         ⋯  ▶ Start
    📅 Sat 6 Dec   🏷 Personal

    ☐ Pack the bag                                     ← steps
    ☐ Water the plants

  ▸ ☐ Book travel                  Fri 5 Dec   2       ← direct subtasks, always listed
    ☐ Pick a campsite                                  (no chevron: no subtasks)
  ▾ ☐ Plan meals                               3       ← opened by the user
    │ ☐ Buy groceries
    │ ▸ ☐ Prep breakfasts                      1       ← deeper levels start collapsed
    │ ☑ ~~Make a menu~~
    ☑ ~~Choose dates~~                                 ← completed last, struck through

    Breadcrumbs …
```

- Every row matches the list rows: chevron slot, checkbox, title, date chip, and the count of open subtasks. Lower
  levels are indented and have the same rail down the side (`ml-7 border-l`).
- The task's own subtasks are always listed. Each subtask's own subtasks start collapsed. The chevron opens or
  closes one level. A level loads when it is opened (`useInfiniteTasks({ parentId }, { enabled: isExpanded })`).
  Expanded state is local and resets when another task is opened, since `TaskDetails` is keyed by task.
- The checkbox completes or reopens the subtask in place. The title links to the subtask's own pane, where the
  trail leads back up.
- Each level lists open subtasks first, then completed ones (current `sortSubtasks`). A collapsed row's count is
  `openSubtasksCount`. The chevron shows whenever `subtasksCount > 0`, so completed children can still be reached.
- No `2 of 5 done` progress line. The number on each row is enough.

### Task picker (Existing task… / Move under a task…)

This is a small dialog with a search combobox. It reuses the keyboard behaviour of the Timer's `TaskSearch`, but
it has no create option.

```
 ┌ Move “Book the train” under… ───────────────┐
 │ ⌕ Search tasks                              │
 │ ─────────────────────────────────────────── │
 │ Plan the weekend trip          🏕 Personal  │
 │ Quarterly report                💼 Work     │
 │ Clear out the garage            🏠 Home     │
 │ Showing the first 25. Keep typing…          │
 └─────────────────────────────────────────────┘
```

- It lists open tasks from every area and the Inbox, with each task's area beside it.
- Tasks that can't be linked are left out:
  - **Move under:** the task itself and its whole subtree, plus its current parent (picking that would do
    nothing). The server filters out the subtree (see API).
  - **Existing task:** the task itself and its ancestors (the client already has `task.ancestors`), plus tasks that
    are already its direct subtasks.
- After a pick, a toast says `Moved under “X”` or `Added “X” as a subtask` and offers **Undo**. Undo puts back the
  previous `parentId` and `lifeAreaId`, because a task moved under a parent in another area moves into that area too.
- The pane follows a moved task to its new list when its area changes, the same way `TaskLifeAreaPicker` already
  does.

### Lists (Inbox / areas)

No change in this plan. Rows keep their chevron and `SubtaskList`.

## API

- `GET /api/tasks` gets a new filter, `exclude_subtree_of` (task id). It drops that task and every task below it,
  using `Task.descendants_of`. Add it to `Tasks::FilterService::FILTERS` and `TaskFilters`, and document it in
  `docs/api.md`.
- Nothing else changes. Linking and unlinking are `PATCH /api/tasks/:id { parent_id }`, which already validates
  ownership, deleted parents and loops.

## Components

| File | Change |
| --- | --- |
| `commons/TaskDetails/TaskActionsMenu.tsx` | `Add subtask ▸ New / Existing…`, `Move under a task…` and `Move out of “Parent”`; new `canNest` prop (false on the Timer) and an `onAddSubtask` callback. A new step or subtask row opens in `onCloseAutoFocus`, after the menu's exit animation, because the item under the pointer would otherwise take focus back and blur the row |
| `commons/TaskDetails/index.tsx` | Holds the subtask draft state (like `stepDraft`) and renders `SubtaskTree` only when `subtasksCount > 0` or a draft is open |
| `commons/TaskDetails/SubtaskTree/index.tsx` | Replaces `Subtasks/`: the unlabelled section, the direct subtasks and the draft row |
| `commons/TaskDetails/SubtaskTree/Node.tsx` | One row (built from today's `SubtaskRow`) with a chevron. When open, it renders its own children with the same `Node`, recursively |
| `commons/TaskDetails/SubtaskTree/DraftRow.tsx` | Inline new-subtask input (replaces `AddSubtaskForm`) |
| `commons/TaskPicker/index.tsx` | Dialog plus search combobox, `onPick(task)`, `isExcluded(task)`, `excludeSubtreeOf` |
| `commons/TaskDetails/MoveUnderDialog.tsx`, `AddExistingSubtaskDialog.tsx` | Connect the picker to `useNestTask` for each direction |
| `hooks/useNestTask.tsx` | Sets `parentId`, then shows the undo toast and follows the task to its new list. Resolves to the error, or null |

## Tests

- Vitest:
  - The menu items show up in the right situations (no `Move out` on a top-level task, none of the subtask items
    on the Timer).
  - No heading or field shows without subtasks.
  - Only the direct level shows at first, and a chevron opens the next one.
  - The draft row works with Enter and Escape.
  - The picker leaves out the right tasks and sends `parentId`.
  - Undo restores the previous parent and area.
- Rails: `exclude_subtree_of` drops the task and everything below it, and leaves other tasks in.
- e2e: rewrite the `inbox.spec.ts` nesting test around the menu. Add a test that moves one existing task under
  another and undoes it.

## Open questions

- Should the lists take the same rule as the pane, with top-level rows open and deeper levels collapsed? Today
  every level in the lists starts open.
- Later: drag a row onto another row in the list to nest it, using the dnd-kit setup that already drops rows on
  areas.
- Later: deleting a task with subtasks deletes the whole subtree. The undo toast or the delete dialog could say
  `and its 3 subtasks`.
