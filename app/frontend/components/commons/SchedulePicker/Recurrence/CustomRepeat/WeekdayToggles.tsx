import { cn } from "cn";

import { Button } from "@/components/ui/button";
import useWeekStartsOn from "@/hooks/useWeekStartsOn";
import { getWeekdayLabel } from "@/utils/recurrence";
import type { WeekdayCode } from "@/utils/recurrence/types";

import { PICKED_ROUND_OPTION_CLASS_NAME, ROUND_OPTION_CLASS_NAME } from "./constants";
import { getWeekdayOrder, toggleItem } from "./utils";

type WeekdayTogglesProps = { weekdays: WeekdayCode[]; onChange: (weekdays: WeekdayCode[]) => void };

// The days of the week a weekly repeat falls on, as their initials, in the user's week order.
const WeekdayToggles = ({ weekdays, onChange }: WeekdayTogglesProps) => {
  const weekStartsOn = useWeekStartsOn();

  return (
    <div aria-label="Repeat on" className="flex justify-between" role="group">
      {getWeekdayOrder(weekStartsOn).map((code) => {
        const isPicked = weekdays.includes(code);

        return (
          <Button
            key={code}
            aria-label={getWeekdayLabel(code)}
            aria-pressed={isPicked}
            className={cn(ROUND_OPTION_CLASS_NAME, isPicked && PICKED_ROUND_OPTION_CLASS_NAME)}
            type="button"
            variant="ghost"
            onClick={() => onChange(toggleItem(weekdays, code))}
          >
            {getWeekdayLabel(code).charAt(0)}
          </Button>
        );
      })}
    </div>
  );
};

export default WeekdayToggles;
