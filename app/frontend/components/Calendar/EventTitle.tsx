import { Repeat } from "lucide-react";

import { EVENT_KINDS } from "./constants";
import type { CalendarEvent } from "./types";

type EventTitleProps = { event: CalendarEvent; title: string };

// An event's title, with a repeat icon on a repeating task's occurrences.
const EventTitle = ({ event, title }: EventTitleProps) => {
  if (event.kind !== EVENT_KINDS.TASK || !event.task.recurrenceRule) return title;

  return (
    <span className="inline-flex max-w-full items-center gap-1">
      <span className="truncate">{title}</span>
      <Repeat aria-label="Repeats" className="size-3 shrink-0" role="img" />
    </span>
  );
};

export default EventTitle;
