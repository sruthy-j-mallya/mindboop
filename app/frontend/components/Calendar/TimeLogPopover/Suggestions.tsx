import { Link2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SEARCH_DEBOUNCE_DELAY } from "@/constants";
import { useRoutines } from "@/hooks/reactQuery/useRoutinesApi";
import { useTasks } from "@/hooks/reactQuery/useTasksApi";
import useDebouncedValue from "@/hooks/useDebouncedValue";

import { SUGGESTION_LIMIT, type TimeLogLink } from "./constants";
import { matchRoutines } from "./utils";

type SuggestionsProps = { searchTerm: string; onSelect: (link: TimeLogLink) => void };

// Routines and existing tasks whose title matches what's typed, so the time can go to one of them instead. Searched
// once typing pauses, not on every key. Routines come first: a user keeps only a handful, so they're matched here from
// the list already loaded, while tasks are searched on the server.
const Suggestions = ({ searchTerm, onSelect }: SuggestionsProps) => {
  const trimmedSearchTerm = searchTerm.trim();
  const debouncedSearchTerm = useDebouncedValue(trimmedSearchTerm, SEARCH_DEBOUNCE_DELAY);
  const isSearching = !!trimmedSearchTerm && !!debouncedSearchTerm;
  const { data: routines = [] } = useRoutines({ enabled: !!debouncedSearchTerm });
  const { data: { tasks = [] } = {} } = useTasks(
    { searchTerm: debouncedSearchTerm },
    { enabled: !!debouncedSearchTerm },
  );
  // A cleared field hides them at once, without waiting for the debounce.
  const suggestions: TimeLogLink[] = isSearching
    ? [
        ...matchRoutines(routines, debouncedSearchTerm)
          .slice(0, SUGGESTION_LIMIT)
          .map(({ id, title, emoji }) => ({ kind: "routine" as const, id, title, emoji })),
        ...tasks.slice(0, SUGGESTION_LIMIT).map(({ id, title }) => ({ kind: "task" as const, id, title })),
      ]
    : [];

  if (suggestions.length === 0) return null;

  return (
    <section aria-label="Matching routines and tasks" className="flex min-h-0 flex-col gap-1">
      <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
        Or link a routine or task
      </p>
      <ul className="flex min-h-0 flex-col overflow-y-auto">
        {suggestions.map((link) => (
          <li key={`${link.kind}-${link.id}`}>
            <Button
              aria-label={`Link to ${link.kind} ${link.title}`}
              className="w-full justify-start font-normal"
              size="sm"
              type="button"
              variant="ghost"
              onClick={() => onSelect(link)}
            >
              {link.emoji ? (
                <span aria-hidden="true" className="w-4 text-center">
                  {link.emoji}
                </span>
              ) : (
                <Link2 className="text-muted-foreground" />
              )}
              <span className="truncate">{link.title}</span>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default Suggestions;
