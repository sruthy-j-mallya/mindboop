import { useRef, useState } from "react";

import { cn } from "cn";
import { Check, ChevronDown, ChevronRight, Repeat } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { getDefaultRecurrence } from "@/utils/recurrence";
import type { RecurrenceConfig } from "@/utils/recurrence/types";

import { ROW_CLASS_NAME } from "../constants";
import { ENDLESSLY } from "./constants";
import CustomRepeat from "./CustomRepeat";
import type { RepeatPreset } from "./types";
import { getFrequencyPresets, getRepeatLabel, getWeekdayPreset, isSameRepeat } from "./utils";

type RepeatRowProps = {
  recurrence: RecurrenceConfig | null;
  start: Date;
  onChange: (recurrence: RecurrenceConfig | null) => void;
};

// The Repeat row: a menu of the usual repeats (daily, weekly on the start's day, …), and Custom, which opens the
// full options below the row.
const RepeatRow = ({ recurrence, start, onChange }: RepeatRowProps) => {
  const [isCustomOpen, setIsCustomOpen] = useState(false);
  // Set when Custom is picked, so the closing menu leaves focus in the options instead of on the row.
  const isOpeningCustom = useRef(false);
  const end = recurrence?.end ?? ENDLESSLY;
  const presets = getFrequencyPresets(start, end);
  const weekdayPreset = getWeekdayPreset(start, end);

  const handleOpenCustom = () => {
    isOpeningCustom.current = true;
    setIsCustomOpen(true);
  };

  const handleCloseAutoFocus = (event: Event) => {
    if (!isOpeningCustom.current) return;

    event.preventDefault();
    isOpeningCustom.current = false;
  };

  const handleStopRepeating = () => onChange(null);

  const handleCustomSave = (custom: RecurrenceConfig) => {
    onChange(custom);
    setIsCustomOpen(false);
  };

  const handleCustomCancel = () => setIsCustomOpen(false);

  const renderPreset = ({ label, hint, recurrence: presetRecurrence }: RepeatPreset) => (
    <DropdownMenuItem key={label} onSelect={() => onChange(presetRecurrence)}>
      <span className="flex-1">
        {label} {hint && <span className="text-muted-foreground">({hint})</span>}
      </span>
      {recurrence && isSameRepeat(recurrence, presetRecurrence) && <Check />}
    </DropdownMenuItem>
  );

  return (
    <Popover open={isCustomOpen} onOpenChange={setIsCustomOpen}>
      <DropdownMenu modal={false}>
        <PopoverAnchor asChild>
          <DropdownMenuTrigger className={ROW_CLASS_NAME}>
            <Repeat className={recurrence ? "text-primary" : "text-muted-foreground"} />
            <span className={cn("min-w-0 flex-1 truncate", recurrence && "text-primary")}>
              {recurrence ? getRepeatLabel(recurrence, start) : "Repeat"}
            </span>
            {recurrence ? (
              <ChevronRight className="text-muted-foreground" />
            ) : (
              <ChevronDown className="text-muted-foreground" />
            )}
          </DropdownMenuTrigger>
        </PopoverAnchor>
        <DropdownMenuContent
          align="start"
          className="w-(--radix-dropdown-menu-trigger-width)"
          onCloseAutoFocus={handleCloseAutoFocus}
        >
          {presets.map(renderPreset)}
          <DropdownMenuSeparator />
          {renderPreset(weekdayPreset)}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={handleOpenCustom}>Custom</DropdownMenuItem>
          {recurrence && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={handleStopRepeating}>Don&apos;t repeat</DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <PopoverContent
        align="start"
        aria-label="Custom repeat"
        className="w-(--radix-popover-trigger-width) p-3"
      >
        <CustomRepeat
          recurrence={recurrence ?? getDefaultRecurrence(start)}
          start={start}
          onCancel={handleCustomCancel}
          onSave={handleCustomSave}
        />
      </PopoverContent>
    </Popover>
  );
};

export default RepeatRow;
