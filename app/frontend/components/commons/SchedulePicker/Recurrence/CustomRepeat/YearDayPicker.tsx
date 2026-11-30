import { useState } from "react";

import { getDaysInMonth } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";

import { LEAP_YEAR, MONTH_OPTIONS } from "./constants";
import DayGrid from "./DayGrid";

type YearDayPickerProps = { month: number; day: number; onPick: (month: number, day: number) => void };

// A day of the year: a month to page through (without its year or weekdays), and its dates.
const YearDayPicker = ({ month, day, onPick }: YearDayPickerProps) => {
  const [shownMonth, setShownMonth] = useState(month);

  const handlePrevious = () => setShownMonth((current) => ((current + 10) % 12) + 1);

  const handleNext = () => setShownMonth((current) => (current % 12) + 1);

  const handlePickDay = (pickedDay: number) => onPick(shownMonth, pickedDay);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between pl-1 text-sm font-medium">
        <span aria-live="polite">{MONTH_OPTIONS[shownMonth - 1].label}</span>
        <div className="flex">
          <Button
            aria-label="Previous month"
            size="icon-sm"
            type="button"
            variant="ghost"
            onClick={handlePrevious}
          >
            <ChevronLeft />
          </Button>
          <Button aria-label="Next month" size="icon-sm" type="button" variant="ghost" onClick={handleNext}>
            <ChevronRight />
          </Button>
        </div>
      </div>
      <DayGrid
        dayCount={getDaysInMonth(new Date(LEAP_YEAR, shownMonth - 1))}
        label="Day of the year"
        picked={shownMonth === month ? [day] : []}
        onPick={handlePickDay}
      />
    </div>
  );
};

export default YearDayPicker;
