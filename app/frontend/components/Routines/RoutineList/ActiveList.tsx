import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { toast } from "sonner";

import type { ApiError } from "@/apis/axios";
import type { Routine } from "@/apis/types";
import { useMoveRoutine } from "@/hooks/reactQuery/useRoutinesApi";
import useDroppedOrder from "@/hooks/useDroppedOrder";

import RoutineRow from "./RoutineRow";
import Suggestions from "./Suggestions";
import { ROUTINE_ANNOUNCEMENTS } from "./utils";

type ActiveListProps = { routines: Routine[]; now: Date };

// The routines not archived, in the order the user drags them into, with the ideas to start with until there's any
// routine at all. `routines` is every routine (archived ones included) in position order: a move is sent as the index
// among all of them, which keeps the active ones in the order dropped wherever the archived ones sit.
const ActiveList = ({ routines, now }: ActiveListProps) => {
  const { mutate: moveRoutine } = useMoveRoutine();
  const [orderedRoutines, showMove] = useDroppedOrder(routines);
  const activeRoutines = orderedRoutines.filter(({ archivedAt }) => !archivedAt);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleMoveError = (moveError: ApiError) => toast.error(moveError.message);

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;

    const id = String(active.id);
    const position = orderedRoutines.findIndex((routine) => routine.id === over.id);
    if (position === -1) return;

    showMove(id, position);
    moveRoutine({ id, position }, { onError: handleMoveError });
  };

  if (routines.length === 0) return <Suggestions />;

  if (activeRoutines.length === 0) {
    return (
      <p className="px-2 text-sm text-muted-foreground">
        Nothing here right now. Add a routine, or bring one back from Archived.
      </p>
    );
  }

  return (
    <DndContext
      accessibility={{ announcements: ROUTINE_ANNOUNCEMENTS }}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis]}
      sensors={sensors}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={activeRoutines} strategy={verticalListSortingStrategy}>
        <ul aria-label="Routines" className="grid gap-0.5">
          {activeRoutines.map((routine) => (
            <RoutineRow key={routine.id} now={now} routine={routine} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
};

export default ActiveList;
