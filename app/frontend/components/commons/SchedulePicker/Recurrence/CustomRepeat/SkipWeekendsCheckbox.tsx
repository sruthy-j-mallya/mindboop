import { useId } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

type SkipWeekendsCheckboxProps = { isChecked: boolean; onChange: (isChecked: boolean) => void };

// Leaves out the dates that fall on a Saturday or Sunday.
const SkipWeekendsCheckbox = ({ isChecked, onChange }: SkipWeekendsCheckboxProps) => {
  const id = useId();

  const handleCheckedChange = (checked: boolean | "indeterminate") => onChange(checked === true);

  return (
    <div className="flex items-center gap-2 text-sm">
      <Checkbox checked={isChecked} id={id} onCheckedChange={handleCheckedChange} />
      <Label className="font-normal" htmlFor={id}>
        Skip weekends
      </Label>
    </div>
  );
};

export default SkipWeekendsCheckbox;
