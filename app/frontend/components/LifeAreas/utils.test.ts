import { describe, expect, it } from "vitest";

import type { Task } from "@/apis/types";

import { DRAG_TYPES, DROP_ZONES, INBOX_TARGET } from "./constants";
import type { TaskDragData, TaskDropData } from "./types";
import { getAreaPosition, getDropMove, getDropZone, getPreviousPlace, getTaskDropData } from "./utils";

describe("getAreaPosition", () => {
  const areaIds = ["work", "health", "leisure"];
  const targetOf = (lifeAreaId: string) => ({ lifeAreaId, name: lifeAreaId });

  it("is the place of the area dropped on", () => {
    expect(getAreaPosition(areaIds, "leisure", targetOf("work"))).toBe(0);
    expect(getAreaPosition(areaIds, "work", targetOf("leisure"))).toBe(2);
  });

  it("is nowhere for the area itself, the Inbox, an unknown area or no target", () => {
    expect(getAreaPosition(areaIds, "work", targetOf("work"))).toBeNull();
    expect(getAreaPosition(areaIds, "work", INBOX_TARGET)).toBeNull();
    expect(getAreaPosition(areaIds, "work", targetOf("gone"))).toBeNull();
    expect(getAreaPosition(areaIds, "work", undefined)).toBeNull();
  });
});

describe("getDropZone", () => {
  const rect = { top: 100, bottom: 140, height: 40 };

  it("is beside the row near its top or bottom edge, and inside it in the middle", () => {
    expect(getDropZone(rect, 105)).toBe(DROP_ZONES.ABOVE);
    expect(getDropZone(rect, 120)).toBe(DROP_ZONES.INSIDE);
    expect(getDropZone(rect, 135)).toBe(DROP_ZONES.BELOW);
  });
});

describe("getDropMove", () => {
  const taskOf = (title: string) => ({ id: title, title }) as Task;
  const dragOf = (title: string, listParentId: string | null = null): TaskDragData => ({
    type: DRAG_TYPES.TASK,
    task: taskOf(title),
    listParentId,
    neighbours: {},
  });
  const dropOn = (title: string, listParent: string | null = null, neighbours = {}): TaskDropData => ({
    type: DRAG_TYPES.TASK,
    task: taskOf(title),
    listParent: listParent ? taskOf(listParent) : null,
    neighbours,
  });
  const trip = { id: "Trip", title: "Trip" };

  it("puts a task dropped inside a row last among its subtasks", () => {
    expect(getDropMove(dragOf("Pack"), dropOn("Trip"), DROP_ZONES.INSIDE)).toEqual({ parent: trip });
  });

  it("puts a task dropped beside a subtask just above or below it, under the same parent", () => {
    expect(getDropMove(dragOf("Pack"), dropOn("Book", "Trip"), DROP_ZONES.ABOVE)).toEqual({
      parent: trip,
      place: { beforeId: "Book" },
    });
    expect(getDropMove(dragOf("Pack", "Trip"), dropOn("Book", "Trip"), DROP_ZONES.BELOW)).toEqual({
      parent: trip,
      place: { afterId: "Book" },
    });
  });

  it("puts a task dropped beside a top-level row at the top, with no place, as that list is by date", () => {
    expect(getDropMove(dragOf("Pack", "Trip"), dropOn("Garage"), DROP_ZONES.ABOVE)).toEqual({ parent: null });
  });

  it("changes nothing for a drop where the task already is", () => {
    expect(getDropMove(dragOf("Pack", "Trip"), dropOn("Trip"), DROP_ZONES.INSIDE)).toBeUndefined();
    expect(getDropMove(dragOf("Pack"), dropOn("Garage"), DROP_ZONES.BELOW)).toBeUndefined();
    expect(
      getDropMove(dragOf("Pack", "Trip"), dropOn("Book", "Trip", { previousId: "Pack" }), DROP_ZONES.ABOVE),
    ).toBeUndefined();
    expect(
      getDropMove(dragOf("Pack", "Trip"), dropOn("Book", "Trip", { nextId: "Pack" }), DROP_ZONES.BELOW),
    ).toBeUndefined();
  });
});

describe("getPreviousPlace", () => {
  const dragOf = (listParentId: string | null, neighbours: { previousId?: string; nextId?: string }) =>
    ({ type: DRAG_TYPES.TASK, task: {} as Task, listParentId, neighbours }) as TaskDragData;

  it("is before the next subtask, else after the previous one, and nowhere at the top", () => {
    expect(getPreviousPlace(dragOf("Trip", { previousId: "A", nextId: "B" }))).toEqual({ beforeId: "B" });
    expect(getPreviousPlace(dragOf("Trip", { previousId: "A" }))).toEqual({ afterId: "A" });
    expect(getPreviousPlace(dragOf("Trip", {}))).toBeUndefined();
    expect(getPreviousPlace(dragOf(null, { nextId: "B" }))).toBeUndefined();
  });
});

describe("getTaskDropData", () => {
  const overOf = (current: unknown) => ({ data: { current } }) as Parameters<typeof getTaskDropData>[0];

  it("finds a task row, but not an area, which carries a type of its own", () => {
    const drop = { type: DRAG_TYPES.TASK, task: { id: "Trip" } as Task, listParent: null };
    const area = { type: DRAG_TYPES.AREA, lifeArea: {}, target: INBOX_TARGET };

    expect(getTaskDropData(overOf(drop))).toBe(drop);
    expect(getTaskDropData(overOf(area))).toBeUndefined();
    expect(getTaskDropData(overOf({ target: INBOX_TARGET }))).toBeUndefined();
    expect(getTaskDropData(null)).toBeUndefined();
  });
});
