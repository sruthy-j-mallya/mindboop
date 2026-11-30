import type { ChangeEvent } from "react";

import { MAX_INTERVAL } from "@/utils/recurrence/constants";
import type { Frequency, RecurrenceConfig } from "@/utils/recurrence/types";

import { FREQUENCY_OPTIONS } from "./constants";
import OptionSelect from "./OptionSelect";
import { toInterval } from "./utils";

type IntervalFieldsProps = { recurrence: RecurrenceConfig; onChange: (recurrence: RecurrenceConfig) => void };

// "Every [2] [Weeks]".
const IntervalFields = ({ recurrence, onChange }: IntervalFieldsProps) => {
  const options = FREQUENCY_OPTIONS.map(({ value, unit }) => ({
    value,
    label: recurrence.interval === 1 ? unit : `${unit}s`,
  }));

  const handleIntervalChange = (event: ChangeEvent<HTMLInputElement>) =>
    onChange({ ...recurrence, interval: toInterval(event.target.value) });

  const handleFrequencyChange = (frequency: Frequency) => onChange({ ...recurrence, frequency });

  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="flex h-8 items-center gap-2 rounded-md bg-muted/60 px-3 text-sm has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50">
        <span className="flex-1">Every</span>
        <input
          aria-label="Interval"
          className="w-10 [appearance:textfield] bg-transparent text-right tabular-nums outline-none [&::-webkit-inner-spin-button]:appearance-none"
          inputMode="numeric"
          max={MAX_INTERVAL}
          min={1}
          type="number"
          value={recurrence.interval}
          onChange={handleIntervalChange}
        />
      </label>
      <OptionSelect
        label="Repeat unit"
        options={options}
        value={recurrence.frequency}
        onChange={handleFrequencyChange}
      />
    </div>
  );
};

export default IntervalFields;
