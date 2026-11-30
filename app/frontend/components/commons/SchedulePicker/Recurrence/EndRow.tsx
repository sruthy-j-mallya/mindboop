import { startOfDay } from "date-fns";
import { ChevronRight, RepeatOff } from "lucide-react";
import type { ChangeEvent } from "react";

import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import useWeekStartsOn from "@/hooks/useWeekStartsOn";
import { MAX_COUNT } from "@/utils/recurrence/constants";
import type { RecurrenceEnd } from "@/utils/recurrence/types";

import { CALENDAR_CLASS_NAME, CALENDAR_CLASS_NAMES, ROW_CLASS_NAME } from "../constants";
import { END_TABS } from "./constants";
import { toCount } from "./CustomRepeat/utils";
import type { EndKind } from "./types";
import { getEndLabel, toEnd } from "./utils";

type EndRowProps = { end: RecurrenceEnd; start: Date; onChange: (end: RecurrenceEnd) => void };

// When the repeat stops: never ("Endlessly"), after a date, or after a number of times. Changes apply as they're made.
const EndRow = ({ end, start, onChange }: EndRowProps) => {
  const weekStartsOn = useWeekStartsOn();

  const handleKindChange = (kind: string) => onChange(toEnd(kind as EndKind, start));

  const handleUntilChange = (until: Date) => onChange({ kind: "until", until });

  const handleCountChange = (event: ChangeEvent<HTMLInputElement>) =>
    onChange({ kind: "count", count: toCount(event.target.value) });

  return (
    <Popover>
      <PopoverTrigger className={ROW_CLASS_NAME}>
        <RepeatOff className="text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate">{getEndLabel(end)}</span>
        <ChevronRight className="text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" aria-label="Ends" className="w-(--radix-popover-trigger-width) p-2">
        <Tabs value={end.kind} onValueChange={handleKindChange}>
          <TabsList className="w-full">
            {END_TABS.map(({ value, label }) => (
              <TabsTrigger key={value} value={value}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent className="px-1 pt-1 text-sm text-muted-foreground" value="never">
            Repeats with no end.
          </TabsContent>
          <TabsContent value="until">
            {end.kind === "until" && (
              <Calendar
                required
                className={`mx-auto ${CALENDAR_CLASS_NAME}`}
                classNames={CALENDAR_CLASS_NAMES}
                defaultMonth={end.until}
                disabled={{ before: startOfDay(start) }}
                mode="single"
                selected={end.until}
                weekStartsOn={weekStartsOn}
                onSelect={handleUntilChange}
              />
            )}
          </TabsContent>
          <TabsContent className="flex items-center gap-2 px-1 pt-1 text-sm" value="count">
            {end.kind === "count" && (
              <>
                <span>After</span>
                <Input
                  aria-label="Times"
                  className="h-8 w-16 bg-input-background px-2"
                  inputMode="numeric"
                  max={MAX_COUNT}
                  min={1}
                  type="number"
                  value={end.count}
                  onChange={handleCountChange}
                />
                <span>times</span>
              </>
            )}
          </TabsContent>
        </Tabs>
      </PopoverContent>
    </Popover>
  );
};

export default EndRow;
