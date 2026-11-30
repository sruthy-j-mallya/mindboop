import type { RecurrenceConfig, RecurrenceEnd } from "@/utils/recurrence/types";

import EndRow from "./EndRow";
import RepeatRow from "./RepeatRow";

type RecurrenceProps = {
  recurrence: RecurrenceConfig | null;
  start: Date;
  onChange: (recurrence: RecurrenceConfig | null) => void;
};

// How the schedule repeats, and once it does, when it stops. The Date tab's calendar shows the dates this gives.
const Recurrence = ({ recurrence, start, onChange }: RecurrenceProps) => {
  const handleEndChange = (end: RecurrenceEnd) => recurrence && onChange({ ...recurrence, end });

  return (
    <>
      <RepeatRow recurrence={recurrence} start={start} onChange={onChange} />
      {recurrence && <EndRow end={recurrence.end} start={start} onChange={handleEndChange} />}
    </>
  );
};

export default Recurrence;
