export const ROUTINE_TABS = { ACTIVE: "active", ARCHIVED: "archived" } as const;

export type RoutineTab = (typeof ROUTINE_TABS)[keyof typeof ROUTINE_TABS];

export const DEFAULT_ROUTINE_TAB: RoutineTab = ROUTINE_TABS.ACTIVE;
