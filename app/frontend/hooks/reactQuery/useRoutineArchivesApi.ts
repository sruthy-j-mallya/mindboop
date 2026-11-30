import { type QueryClient, useMutation, useQueryClient } from "@tanstack/react-query";

import routineArchivesApi from "@/apis/routine_archives";
import type { Routine, RoutineResponse } from "@/apis/types";
import { QUERY_KEYS } from "@/constants/query";

// The answer is the whole routine, stats included, so it replaces the listed one and the row moves tabs at once.
const saveRoutine = (queryClient: QueryClient, { routine }: RoutineResponse) =>
  queryClient.setQueryData<Routine[]>(QUERY_KEYS.ROUTINES.LIST, (routines) =>
    routines?.map((listed) => (listed.id === routine.id ? routine : listed)),
  );

export const useArchiveRoutine = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: routineArchivesApi.create,
    onSuccess: (response) => saveRoutine(queryClient, response),
  });
};

export const useUnarchiveRoutine = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: routineArchivesApi.destroy,
    onSuccess: (response) => saveRoutine(queryClient, response),
  });
};
