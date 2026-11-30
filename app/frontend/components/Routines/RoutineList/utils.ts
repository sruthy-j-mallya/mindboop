import type { Active, Announcements, Over } from "@dnd-kit/core";

import type { Routine } from "@/apis/types";

// Each RoutineRow passes its title as sortable data, so announcements can name it rather than its id.
const titleOf = ({ data }: Active | Over): string => data.current?.title;

export const ROUTINE_ANNOUNCEMENTS: Announcements = {
  onDragStart: ({ active }) => `Picked up ${titleOf(active)}.`,
  onDragOver: ({ active, over }) => {
    if (!over || active.id === over.id) return undefined;

    return `${titleOf(active)} moved over ${titleOf(over)}.`;
  },
  onDragEnd: ({ active, over }) =>
    over ? `${titleOf(active)} dropped over ${titleOf(over)}.` : `${titleOf(active)} dropped.`,
  onDragCancel: ({ active }) => `Cancelled. ${titleOf(active)} went back to where it was.`,
};

// The latest archived first, as a deleted task list shows the latest deletion first.
export const getArchivedRoutines = (routines: Routine[]) =>
  routines
    .filter(({ archivedAt }) => archivedAt)
    .toSorted((first, second) => (second.archivedAt ?? "").localeCompare(first.archivedAt ?? ""));
