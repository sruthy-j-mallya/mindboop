import http from "@/apis/axios";
import type { RoutineResponse } from "@/apis/types";

const routineArchiveURL = (routineId: string) => `/routines/${encodeURIComponent(routineId)}/archive`;

// Archiving puts a routine away; destroying the archive brings it back. Both answer with the routine.
const create = (routineId: string) =>
  http.post<RoutineResponse>(routineArchiveURL(routineId)).then(({ data }) => data);

const destroy = (routineId: string) =>
  http.delete<RoutineResponse>(routineArchiveURL(routineId)).then(({ data }) => data);

const routineArchivesApi = { create, destroy };

export default routineArchivesApi;
