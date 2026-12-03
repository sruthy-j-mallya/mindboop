import type { Announcements } from "@dnd-kit/core";

import { titleOf } from "./utils";

// dnd-kit announces raw ids by default, which are meaningless UUIDs.
export const SUBTASK_ANNOUNCEMENTS: Announcements = {
  onDragStart: ({ active }) => `Picked up ${titleOf(active)}.`,
  onDragOver: ({ active, over }) => {
    if (!over || active.id === over.id) return undefined;

    return `${titleOf(active)} moved over ${titleOf(over)}.`;
  },
  onDragEnd: ({ active, over }) =>
    over ? `${titleOf(active)} dropped over ${titleOf(over)}.` : `${titleOf(active)} dropped.`,
  onDragCancel: ({ active }) => `Cancelled. ${titleOf(active)} went back to where it was.`,
};
