import { parseISO } from "date-fns";
import { toast } from "sonner";

import type { ApiError } from "@/apis/axios";
import type { Task } from "@/apis/types";
import UndoLabel from "@/components/commons/UndoLabel";
import { UNDO_TOAST_DURATION } from "@/constants";
import {
  useSkipOccurrence as useSkipOccurrenceMutation,
  useUnskipOccurrence,
} from "@/hooks/reactQuery/useTaskSkippedOccurrencesApi";
import { formatWeekdayDate } from "@/utils/dateTime";

// Skips one occurrence of a repeating task, then offers to undo it in a toast. `onSkipped` closes what showed it.
const useSkipOccurrence = ({ id, title }: Pick<Task, "id" | "title">, onSkipped?: () => void) => {
  const { mutate: skipOccurrence, isPending } = useSkipOccurrenceMutation();
  const { mutate: unskipOccurrence } = useUnskipOccurrence();

  const handleFailed = (error: ApiError) => toast.error(error.message);

  const skip = (startsAt: string) => {
    const payload = { taskId: id, startsAt };
    const handleUndo = () => unskipOccurrence(payload, { onError: handleFailed });
    const handleSkipped = () => {
      onSkipped?.();
      toast(`Skipped “${title}” on ${formatWeekdayDate(parseISO(startsAt))}`, {
        action: { label: <UndoLabel />, onClick: handleUndo },
        duration: UNDO_TOAST_DURATION,
      });
    };

    skipOccurrence(payload, { onSuccess: handleSkipped, onError: handleFailed });
  };

  return { skipOccurrence: skip, isSkipping: isPending };
};

export default useSkipOccurrence;
