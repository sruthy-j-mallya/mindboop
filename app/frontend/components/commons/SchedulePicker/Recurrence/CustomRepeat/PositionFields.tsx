import type { PositionDay, RecurrenceConfig } from "@/utils/recurrence/types";

import { POSITION_DAY_OPTIONS, POSITION_OPTIONS } from "./constants";
import OptionSelect from "./OptionSelect";

type PositionFieldsProps = { recurrence: RecurrenceConfig; onChange: (recurrence: RecurrenceConfig) => void };

// "[First…Fifth, Last] [Monday…Sunday, Day, Weekend day]" of the month.
const PositionFields = ({ recurrence, onChange }: PositionFieldsProps) => {
  const handlePositionChange = (position: string) => onChange({ ...recurrence, position: Number(position) });

  const handlePositionDayChange = (positionDay: PositionDay) => onChange({ ...recurrence, positionDay });

  return (
    <div className="grid grid-cols-2 gap-2">
      <OptionSelect
        label="Which"
        options={POSITION_OPTIONS}
        value={String(recurrence.position)}
        onChange={handlePositionChange}
      />
      <OptionSelect
        label="Day"
        options={POSITION_DAY_OPTIONS}
        value={recurrence.positionDay}
        onChange={handlePositionDayChange}
      />
    </div>
  );
};

export default PositionFields;
