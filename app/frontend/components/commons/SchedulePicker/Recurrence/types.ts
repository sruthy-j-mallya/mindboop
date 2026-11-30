import type { RecurrenceConfig } from "@/utils/recurrence/types";

import type { END_TABS } from "./constants";

// A repeat offered in the Repeat menu: "Weekly (Mon)".
export type RepeatPreset = { label: string; hint: string | null; recurrence: RecurrenceConfig };

export type EndKind = (typeof END_TABS)[number]["value"];
