import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { RecurrenceConfig } from "@/utils/recurrence/types";

import { EACH_TAB, MONTH_DAYS, ON_THE_TAB, WORKDAY_OPTIONS, WORKDAY_TAB } from "./constants";
import DayGrid from "./DayGrid";
import OptionSelect from "./OptionSelect";
import PositionFields from "./PositionFields";
import SkipWeekendsCheckbox from "./SkipWeekendsCheckbox";
import { getMonthTab, setMonthTab, toggleItem } from "./utils";

type MonthOptionsProps = {
  recurrence: RecurrenceConfig;
  start: Date;
  onChange: (recurrence: RecurrenceConfig) => void;
};

// A monthly repeat: on dates (weekends optionally skipped), on "the first Monday", or on "the last workday".
const MonthOptions = ({ recurrence, start, onChange }: MonthOptionsProps) => {
  const handleTabChange = (tab: string) => onChange(setMonthTab(recurrence, tab, start));

  const handlePickDay = (day: number) =>
    onChange({ ...recurrence, monthDays: toggleItem(recurrence.monthDays, day) });

  const handleSkipWeekendsChange = (skipWeekends: boolean) => onChange({ ...recurrence, skipWeekends });

  const handleWorkdayChange = (position: string) => onChange({ ...recurrence, position: Number(position) });

  return (
    <Tabs value={getMonthTab(recurrence)} onValueChange={handleTabChange}>
      <TabsList className="w-full">
        <TabsTrigger value={EACH_TAB}>Each</TabsTrigger>
        <TabsTrigger value={ON_THE_TAB}>On the</TabsTrigger>
        <TabsTrigger value={WORKDAY_TAB}>Workday</TabsTrigger>
      </TabsList>
      <TabsContent className="flex flex-col gap-3 pt-1" value={EACH_TAB}>
        <DayGrid
          hasLastDay
          dayCount={MONTH_DAYS.length}
          label="Days of the month"
          picked={recurrence.monthDays}
          onPick={handlePickDay}
        />
        <SkipWeekendsCheckbox isChecked={recurrence.skipWeekends} onChange={handleSkipWeekendsChange} />
      </TabsContent>
      <TabsContent className="pt-1" value={ON_THE_TAB}>
        <PositionFields recurrence={recurrence} onChange={onChange} />
      </TabsContent>
      <TabsContent className="pt-1" value={WORKDAY_TAB}>
        <OptionSelect
          label="Workday"
          options={WORKDAY_OPTIONS}
          value={String(recurrence.position)}
          onChange={handleWorkdayChange}
        />
      </TabsContent>
    </Tabs>
  );
};

export default MonthOptions;
