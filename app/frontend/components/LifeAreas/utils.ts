import {
  type Active,
  type Announcements,
  type ClientRect,
  closestCenter,
  type Collision,
  type CollisionDetection,
  defaultKeyboardCoordinateGetter,
  type KeyboardCoordinateGetter,
  type Over,
  pointerWithin,
  rectIntersection,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";

import type { TaskCount, TaskPlace } from "@/apis/types";

import { BESIDE_EDGE_RATIO, DRAG_TYPES, DROP_ZONES, INBOX_DROP_ID, TASK_KEYBOARD_STEP } from "./constants";
import type { DragData, DropData, DropMove, DropTarget, DropZone, TaskDragData, TaskDropData } from "./types";

export const getTargetId = ({ lifeAreaId }: DropTarget) => lifeAreaId ?? INBOX_DROP_ID;

// The count for an area, or for the Inbox (null).
export const getTasksCount = (taskCounts: TaskCount[], lifeAreaId: string | null) =>
  taskCounts.find((taskCount) => taskCount.lifeAreaId === lifeAreaId)?.tasksCount ?? 0;

export const getTasksCountLabel = (count: number) => (count === 1 ? "1 task" : `${count} tasks`);

export const getAddAreasLabel = (count: number) => {
  if (count === 0) return "Add areas";

  return count === 1 ? "Add 1 area" : `Add ${count} areas`;
};

export const getDragData = (active: Pick<Active, "data"> | null) =>
  active?.data.current as DragData | undefined;

export const getDropTarget = (over: Pick<Over, "data"> | null) =>
  (over?.data.current as DropData | undefined)?.target;

// The task row a task is over, if it's over one rather than an area. Areas carry a `type` too, for being dragged
// themselves, so a row is told apart by its `listParent`.
export const getTaskDropData = (over: Pick<Over, "data"> | null) => {
  const data = over?.data.current as TaskDropData | DropData | undefined;

  return data && "listParent" in data ? data : undefined;
};

export const getTaskDragData = (active: Pick<Active, "data"> | null) => {
  const data = getDragData(active);

  return data?.type === DRAG_TYPES.TASK ? data : undefined;
};

// Where on a row a point is: near its top or bottom edge, or in its middle.
export const getDropZone = (rect: Pick<ClientRect, "top" | "bottom" | "height">, y: number): DropZone => {
  const edge = rect.height * BESIDE_EDGE_RATIO;
  if (y < rect.top + edge) return DROP_ZONES.ABOVE;

  return y > rect.bottom - edge ? DROP_ZONES.BELOW : DROP_ZONES.INSIDE;
};

// The zone of the row the dragged task is over, which the collision detection works out.
export const getCollisionZone = (collisions: Collision[] | null) =>
  collisions?.[0]?.data?.zone as DropZone | undefined;

const isAreaDrag = (active: Pick<Active, "data"> | null) => getDragData(active)?.type === DRAG_TYPES.AREA;

// The place an area lands on when dropped on another, or null when that's nowhere new.
export const getAreaPosition = (areaIds: string[], id: string, target: DropTarget | undefined) => {
  if (!target?.lifeAreaId || target.lifeAreaId === id) return null;

  const position = areaIds.indexOf(target.lifeAreaId);

  return position === -1 ? null : position;
};

// Where a dropped task goes. Into a row, it goes last among the row's subtasks. Beside a subtask, it goes just above or
// below it, under the same parent. Beside a top-level row it goes to the top, where lists are sorted by date, so there's
// no place to pick. Undefined when the drop changes nothing.
export const getDropMove = (
  { task, listParentId }: TaskDragData,
  { task: row, listParent, neighbours }: TaskDropData,
  zone: DropZone,
): DropMove | undefined => {
  if (zone === DROP_ZONES.INSIDE) {
    return row.id === listParentId || row.id === task.id
      ? undefined
      : { parent: { id: row.id, title: row.title } };
  }

  const isSameParent = (listParent?.id ?? null) === listParentId;
  if (!listParent) return isSameParent ? undefined : { parent: null };

  const isAbove = zone === DROP_ZONES.ABOVE;
  // Just above the row below it, or just below the row above it, is where it already is.
  if (isSameParent && (isAbove ? neighbours.previousId : neighbours.nextId) === task.id) return undefined;

  return { parent: listParent, place: isAbove ? { beforeId: row.id } : { afterId: row.id } };
};

// Where a dragged task was among its neighbours, so undoing a move puts it back: before the one below it, or else after
// the one above it. A top-level task has no place to go back to, as its list is sorted by date.
export const getPreviousPlace = ({ listParentId, neighbours }: TaskDragData): TaskPlace | undefined => {
  if (!listParentId) return undefined;
  if (neighbours.nextId) return { beforeId: neighbours.nextId };

  return neighbours.previousId ? { afterId: neighbours.previousId } : undefined;
};

const getCenterY = ({ top, height }: Pick<ClientRect, "top" | "height">) => top + height / 2;

// Notes which part of a task row each hit is, so the row can show where the task would go and the drop can follow it.
const withDropZones = (collisions: Collision[], args: Parameters<CollisionDetection>[0], y: number) =>
  collisions.map((collision) => {
    const rect = args.droppableRects.get(collision.id);
    const container = args.droppableContainers.find(({ id }) => id === collision.id);
    if (!rect || !getTaskDropData(container ?? null)) return collision;

    return { ...collision, data: { ...collision.data, zone: getDropZone(rect, y) } };
  });

// An area always has a nearest place to land. A task goes where the pointer is, over a row or an area; dragged with the
// keyboard, where the most of it is, judged by its middle.
export const detectCollisions: CollisionDetection = (args) => {
  if (isAreaDrag(args.active)) return closestCenter(args);
  if (args.pointerCoordinates) return withDropZones(pointerWithin(args), args, args.pointerCoordinates.y);

  return withDropZones(rectIntersection(args), args, getCenterY(args.collisionRect));
};

// The arrow keys take an area from place to place. A task goes up and down in small steps, so it can stop above, inside
// and below each row, and sideways a little further, towards the areas.
export const getKeyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
  if (isAreaDrag(args.context.active)) return sortableKeyboardCoordinates(event, args);

  const { currentCoordinates } = args;
  if (event.code === "ArrowDown")
    return { ...currentCoordinates, y: currentCoordinates.y + TASK_KEYBOARD_STEP };
  if (event.code === "ArrowUp")
    return { ...currentCoordinates, y: currentCoordinates.y - TASK_KEYBOARD_STEP };

  return defaultKeyboardCoordinateGetter(event, args);
};

const getDragName = (active: Active) => {
  const data = getDragData(active);
  if (!data) return "";

  return data.type === DRAG_TYPES.TASK ? data.task.title : data.lifeArea.name;
};

// Where a move takes a task, in words, for the toast once it's done and for screen readers while dragging. Under the
// same parent, it's the row it goes above or below.
export const describeMove = ({ parent, place }: DropMove, rowTitle: string, listParentId: string | null) => {
  if (!parent) return "to the top";
  if (!place || parent.id !== listParentId) return `under “${parent.title}”`;

  return "beforeId" in place ? `above “${rowTitle}”` : `below “${rowTitle}”`;
};

// What dropping a task on a row would do, judged by the middle of the dragged task, as the keyboard moves it.
const describeTaskDrop = (active: Active, over: Over) => {
  const dragged = getTaskDragData(active);
  const drop = getTaskDropData(over);
  const rect = active.rect.current.translated;
  if (!dragged || !drop || !rect) return undefined;

  const { title } = dragged.task;
  const move = getDropMove(dragged, drop, getDropZone(over.rect, getCenterY(rect)));
  if (!move) return `${title} is over ${drop.task.title}, where it already is.`;

  return `${title} would go ${describeMove(move, drop.task.title, dragged.listParentId)}.`;
};

const describeDragOver = ({ active, over }: { active: Active; over: Over | null }) => {
  if (!over || active.id === over.id) return undefined;
  if (getTaskDropData(over)) return describeTaskDrop(active, over);

  const target = getDropTarget(over);

  return target ? `${getDragName(active)} moved over ${target.name}.` : undefined;
};

// dnd-kit announces raw ids by default, which are meaningless UUIDs. Over a task row, the part of the row changes as
// the task moves, so moves are announced too; a repeat of the same words isn't read out again.
export const DRAG_ANNOUNCEMENTS: Announcements = {
  onDragStart: ({ active }) => `Picked up ${getDragName(active)}.`,
  onDragMove: describeDragOver,
  onDragOver: describeDragOver,
  onDragEnd: ({ active, over }) => {
    if (over && getTaskDropData(over)) return `${getDragName(active)} dropped.`;

    const target = getDropTarget(over);
    if (!target || active.id === over?.id) return `${getDragName(active)} dropped.`;

    return `${getDragName(active)} dropped over ${target.name}.`;
  },
  onDragCancel: ({ active }) => `Cancelled. ${getDragName(active)} went back to where it was.`,
};
