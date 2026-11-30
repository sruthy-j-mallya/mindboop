import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { RecurrenceConfig } from "@/utils/recurrence/types";

import { EACH_TAB, MONTH_OPTIONS, ON_THE_TAB } from "./constants";
import OptionSelect from "./OptionSelect";
import PositionFields from "./PositionFields";
import { getMonthTab, setMonthTab } from "./utils";
import YearDayPicker from "./YearDayPicker";

type YearOptionsProps = {
  recurrence: RecurrenceConfig;
  start: Date;
  onChange: (recurrence: RecurrenceConfig) => void;
};

// A yearly repeat: on a date ("14 March"), or on a weekday's place in a month ("the fourth Thursday of November").
const YearOptions = ({ recurrence, start, onChange }: YearOptionsProps) => {
  // Workday is a kind of "On the" here.
  const tab = getMonthTab(recurrence) === EACH_TAB ? EACH_TAB : ON_THE_TAB;

  const handleTabChange = (nextTab: string) => onChange(setMonthTab(recurrence, nextTab, start));

  const handlePickDay = (month: number, day: number) => onChange({ ...recurrence, month, monthDays: [day] });

  const handleMonthChange = (month: string) => onChange({ ...recurrence, month: Number(month) });

  return (
    <Tabs value={tab} onValueChange={handleTabChange}>
      <TabsList className="w-full">
        <TabsTrigger value={EACH_TAB}>Each</TabsTrigger>
        <TabsTrigger value={ON_THE_TAB}>On the</TabsTrigger>
      </TabsList>
      <TabsContent className="pt-1" value={EACH_TAB}>
        <YearDayPicker day={recurrence.monthDays[0]} month={recurrence.month} onPick={handlePickDay} />
      </TabsContent>
      <TabsContent className="flex flex-col gap-2 pt-1" value={ON_THE_TAB}>
        <OptionSelect
          label="Month"
          options={MONTH_OPTIONS}
          value={String(recurrence.month)}
          onChange={handleMonthChange}
        />
        <PositionFields recurrence={recurrence} onChange={onChange} />
      </TabsContent>
    </Tabs>
  );
};

export default YearOptions;
