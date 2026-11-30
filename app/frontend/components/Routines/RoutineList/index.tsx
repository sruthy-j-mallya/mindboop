import { useState } from "react";

import { cn } from "cn";
import { Plus } from "lucide-react";

import ListSkeleton from "@/components/commons/ListSkeleton";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRoutines } from "@/hooks/reactQuery/useRoutinesApi";

import NewRoutineDialog from "../RoutineDialog/New";
import ActiveList from "./ActiveList";
import ArchivedList from "./ArchivedList";
import { DEFAULT_ROUTINE_TAB, ROUTINE_TABS, type RoutineTab } from "./constants";

type RoutineListProps = { className?: string };

// Every routine, in two tabs: the active ones (shown first) in the order the user drags them into, and the archived ones.
const RoutineList = ({ className }: RoutineListProps) => {
  const { data: routines = [], isPending, error } = useRoutines();
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [tab, setTab] = useState<RoutineTab>(DEFAULT_ROUTINE_TAB);
  // Read once per render, so "Today" and "Yesterday" agree across rows.
  const now = new Date();

  // A new routine is active, so its tab shows.
  const handleAdd = () => {
    setTab(ROUTINE_TABS.ACTIVE);
    setShowNewDialog(true);
  };
  const handleNewDialogClose = () => setShowNewDialog(false);
  const handleTabChange = (value: string) => setTab(value as RoutineTab);

  return (
    <section aria-labelledby="routines-heading" className={cn("flex flex-col gap-4 p-4", className)}>
      <header className="flex items-center justify-between gap-2 px-2">
        <h1 className="text-2xl font-semibold" id="routines-heading">
          Routines
        </h1>
        <Button
          aria-label="New routine"
          size="icon-sm"
          title="New routine"
          type="button"
          variant="ghost"
          onClick={handleAdd}
        >
          <Plus />
        </Button>
      </header>
      {error && (
        <p className="px-2 text-sm text-destructive" role="alert">
          {error.message}
        </p>
      )}
      <Tabs value={tab} onValueChange={handleTabChange}>
        <TabsList className="mx-2">
          <TabsTrigger value={ROUTINE_TABS.ACTIVE}>Active</TabsTrigger>
          <TabsTrigger value={ROUTINE_TABS.ARCHIVED}>Archived</TabsTrigger>
        </TabsList>
        {isPending && <ListSkeleton className="px-2 pt-2" />}
        {!isPending && !error && (
          <>
            <TabsContent className="pt-2" value={ROUTINE_TABS.ACTIVE}>
              <ActiveList now={now} routines={routines} />
            </TabsContent>
            <TabsContent className="pt-2" value={ROUTINE_TABS.ARCHIVED}>
              <ArchivedList now={now} routines={routines} />
            </TabsContent>
          </>
        )}
      </Tabs>
      {showNewDialog && <NewRoutineDialog onClose={handleNewDialogClose} />}
    </section>
  );
};

export default RoutineList;
