import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { SELECT_TRIGGER_CLASS_NAME } from "./constants";

type OptionSelectProps<T extends string> = {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
};

// A compact select for the repeat options, named by `label` for assistive tech.
const OptionSelect = <T extends string>({ label, value, options, onChange }: OptionSelectProps<T>) => (
  <Select value={value} onValueChange={onChange}>
    <SelectTrigger aria-label={label} className={SELECT_TRIGGER_CLASS_NAME} size="sm">
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      {options.map((option) => (
        <SelectItem key={option.value} value={option.value}>
          {option.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

export default OptionSelect;
