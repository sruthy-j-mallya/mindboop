import type { CreateLifeAreaPayload } from "@/apis/types";

import type { DropTarget } from "./types";

// Offered in the sidebar until there are areas. The ones picked are added as they are and can be edited after.
export const LIFE_AREA_SUGGESTIONS: CreateLifeAreaPayload[] = [
  { name: "Work", color: "indigo", emoji: "💼", defaultSound: "rain" },
  { name: "Health", color: "emerald", emoji: "🩺", defaultSound: "waves" },
  { name: "Relationships", color: "rose", emoji: "❤️", defaultSound: "piano" },
  { name: "Household", color: "teal", emoji: "🏠", defaultSound: "morning" },
  { name: "Leisure", color: "amber", emoji: "🎮", defaultSound: "campfire" },
  { name: "Learning", color: "violet", emoji: "📚", defaultSound: "harp" },
  { name: "Finances", color: "slate", emoji: "💰", defaultSound: "clock" },
];

export const INBOX_NAME = "Inbox";

export const INBOX_TARGET: DropTarget = { lifeAreaId: null, name: INBOX_NAME };

// The id the Inbox drops as; areas drop as their own ids.
export const INBOX_DROP_ID = "inbox";

// Below Tailwind's `lg`, where the areas are a row above the list, which shows alone or makes way for the open task.
export const NARROW_LAYOUT_QUERY = "(width < 64rem)";

// What a drag carries: a task to move to an area (or the Inbox), or an area to reorder.
export const DRAG_TYPES = { TASK: "task", AREA: "area" } as const;

// Where on a task row a dragged task is dropped: above or below it puts the task beside the row, at the same level;
// inside it makes the task its subtask.
export const DROP_ZONES = { ABOVE: "above", INSIDE: "inside", BELOW: "below" } as const;

// How much of a row's height, at its top and at its bottom, drops a task beside it rather than under it.
export const BESIDE_EDGE_RATIO = 0.3;

// How far the up and down arrows move a dragged task, small enough to stop on each part of a row.
export const TASK_KEYBOARD_STEP = 8;
