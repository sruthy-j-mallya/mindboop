import { type QueryClient, useMutation, useQueryClient } from "@tanstack/react-query";

import taskSkippedOccurrencesApi from "@/apis/task_skipped_occurrences";
import type { TaskResponse } from "@/apis/types";
import { QUERY_KEYS } from "@/constants/query";

// Skipping can move the task on to its next date, so its lists and the Calendar refresh.
const updateTask = (queryClient: QueryClient, { task }: TaskResponse) => {
  queryClient.setQueryData(QUERY_KEYS.TASKS.DETAIL(task.id), task);
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TASKS.LISTS }),
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CALENDAR_EVENTS.ALL }),
  ]);
};

// Skips one occurrence of a repeating task.
export const useSkipOccurrence = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: taskSkippedOccurrencesApi.create,
    onSuccess: (response) => updateTask(queryClient, response),
  });
};

// Takes a skip back (Undo).
export const useUnskipOccurrence = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: taskSkippedOccurrencesApi.destroy,
    onSuccess: (response) => updateTask(queryClient, response),
  });
};
