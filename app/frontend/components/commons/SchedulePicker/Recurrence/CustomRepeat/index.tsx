import { useState } from "react";

import { Button } from "@/components/ui/button";
import { getRecurrenceError } from "@/utils/recurrence";
import type { RecurrenceConfig, WeekdayCode } from "@/utils/recurrence/types";

import IntervalFields from "./IntervalFields";
import MonthOptions from "./MonthOptions";
import SkipWeekendsCheckbox from "./SkipWeekendsCheckbox";
import WeekdayToggles from "./WeekdayToggles";
import YearOptions from "./YearOptions";

type CustomRepeatProps = {
  recurrence: RecurrenceConfig;
  start: Date;
  onCancel: () => void;
  onSave: (recurrence: RecurrenceConfig) => void;
};

// Every option for a repeat: how often, then the days it falls on for that frequency. Edits stay here until OK.
const CustomRepeat = ({ recurrence: savedRecurrence, start, onCancel, onSave }: CustomRepeatProps) => {
  const [recurrence, setRecurrence] = useState(savedRecurrence);
  const { frequency } = recurrence;
  const error = getRecurrenceError(recurrence);

  const handleSkipWeekendsChange = (skipWeekends: boolean) => setRecurrence({ ...recurrence, skipWeekends });

  const handleWeekdaysChange = (weekdays: WeekdayCode[]) => setRecurrence({ ...recurrence, weekdays });

  const handleSave = () => {
    if (!error) onSave(recurrence);
  };

  return (
    <div className="flex flex-col gap-3">
      <IntervalFields recurrence={recurrence} onChange={setRecurrence} />
      {frequency === "daily" && (
        <SkipWeekendsCheckbox isChecked={recurrence.skipWeekends} onChange={handleSkipWeekendsChange} />
      )}
      {frequency === "weekly" && (
        <WeekdayToggles weekdays={recurrence.weekdays} onChange={handleWeekdaysChange} />
      )}
      {frequency === "monthly" && (
        <MonthOptions recurrence={recurrence} start={start} onChange={setRecurrence} />
      )}
      {frequency === "yearly" && (
        <YearOptions recurrence={recurrence} start={start} onChange={setRecurrence} />
      )}
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button size="sm" type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" type="button" onClick={handleSave}>
          OK
        </Button>
      </div>
    </div>
  );
};

export default CustomRepeat;
