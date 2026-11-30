import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { LAST } from "@/utils/recurrence/constants";

import { PICKED_ROUND_OPTION_CLASS_NAME, ROUND_OPTION_CLASS_NAME } from "./constants";

type DayGridProps = {
  label: string;
  dayCount: number;
  picked: number[];
  // Offers "Last day" after the dates.
  hasLastDay?: boolean;
  onPick: (day: number) => void;
};

// Dates of a month, a week to a row, to pick one or several.
const DayGrid = ({ label, dayCount, picked, hasLastDay = false, onPick }: DayGridProps) => {
  const days = Array.from({ length: dayCount }, (_, index) => index + 1);

  return (
    <div aria-label={label} className="grid grid-cols-7 justify-items-center gap-y-1" role="group">
      {[...days, ...(hasLastDay ? [LAST] : [])].map((day) => {
        const isPicked = picked.includes(day);
        const isLast = day === LAST;

        return (
          <Button
            key={day}
            aria-pressed={isPicked}
            className={cn(
              ROUND_OPTION_CLASS_NAME,
              isLast && "col-span-3 w-auto justify-self-stretch px-3",
              isPicked && PICKED_ROUND_OPTION_CLASS_NAME,
            )}
            type="button"
            variant="ghost"
            onClick={() => onPick(day)}
          >
            {isLast ? "Last day" : day}
          </Button>
        );
      })}
    </div>
  );
};

export default DayGrid;
