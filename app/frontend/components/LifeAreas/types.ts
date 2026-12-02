import type { LifeArea, Task, TaskPlace } from "@/apis/types";

import type { DRAG_TYPES, DROP_ZONES } from "./constants";

// Where a dragged task can be dropped, or a deleted area's tasks moved: an area, or the Inbox (no area).
export type DropTarget = { lifeAreaId: string | null; name: string };

// The task a row is listed under (null at the top of its list).
export type ListParent = Pick<Task, "id" | "title"> | null;

// The rows listed just before and after a row under the same parent, where there are any.
export type Neighbours = { previousId?: string; nextId?: string };

// What a dragged task row carries: the task, the task it's listed under, and its neighbours there, to put it back.
export type TaskDragData = {
  type: typeof DRAG_TYPES.TASK;
  task: Task;
  listParentId: string | null;
  neighbours: Neighbours;
};

// What a dragged task row or area carries.
export type DragData = TaskDragData | { type: typeof DRAG_TYPES.AREA; lifeArea: LifeArea };

// What the Inbox or an area carries as a drop target.
export type DropData = { target: DropTarget };

// What a task row carries as a drop target: a task dropped on it goes under it or beside it.
export type TaskDropData = {
  type: typeof DRAG_TYPES.TASK;
  task: Task;
  listParent: ListParent;
  neighbours: Neighbours;
};

// Where a dropped task goes: under which task (null at the top), and where among its subtasks.
export type DropMove = { parent: ListParent; place?: TaskPlace };

// Where on a row a dragged task is: its top or bottom edge puts the task beside the row, its middle under it.
export type DropZone = (typeof DROP_ZONES)[keyof typeof DROP_ZONES];
