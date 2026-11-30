import type { Routine } from "@/apis/types";

import RoutineRow from "./RoutineRow";
import { getArchivedRoutines } from "./utils";

type ArchivedListProps = { routines: Routine[]; now: Date };

// The routines put away, the latest first. They keep their history and can be brought back from their menu.
const ArchivedList = ({ routines, now }: ArchivedListProps) => {
  const archivedRoutines = getArchivedRoutines(routines);

  if (archivedRoutines.length === 0) {
    return (
      <p className="px-2 text-sm text-muted-foreground">
        Routines you archive rest here with their history, and don’t remind you.
      </p>
    );
  }

  return (
    <ul aria-label="Archived routines" className="grid gap-0.5">
      {archivedRoutines.map((routine) => (
        <RoutineRow key={routine.id} now={now} routine={routine} />
      ))}
    </ul>
  );
};

export default ArchivedList;
