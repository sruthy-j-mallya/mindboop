import { toast } from "sonner";

import type { ApiError } from "@/apis/axios";
import type { Routine } from "@/apis/types";
import UndoLabel from "@/components/commons/UndoLabel";
import { UNDO_TOAST_DURATION } from "@/constants";
import { useArchiveRoutine, useUnarchiveRoutine } from "@/hooks/reactQuery/useRoutineArchivesApi";

// Archives a routine with a toast to undo it, or brings one back. The row moves to the other tab at once and unmounts,
// so the promises (mutateAsync) carry the follow-up: they settle after it's gone, which mutate's callbacks wouldn't.
const useRoutineArchiving = () => {
  const { mutateAsync: archiveRoutine } = useArchiveRoutine();
  const { mutateAsync: unarchiveRoutine } = useUnarchiveRoutine();

  const handleFailed = (error: ApiError) => toast.error(error.message);

  const archive = ({ id, title }: Pick<Routine, "id" | "title">) => {
    const handleUndo = () => unarchiveRoutine(id).catch(handleFailed);

    const handleArchived = () =>
      toast(`Archived “${title}”`, {
        action: { label: <UndoLabel />, onClick: handleUndo },
        duration: UNDO_TOAST_DURATION,
      });

    return archiveRoutine(id).then(handleArchived, handleFailed);
  };

  const unarchive = ({ id, title }: Pick<Routine, "id" | "title">) =>
    unarchiveRoutine(id).then(() => toast(`“${title}” is back with your routines`), handleFailed);

  return { archive, unarchive };
};

export default useRoutineArchiving;
