import http from "@/apis/axios";
import type { TaskOccurrencePayload, TaskResponse } from "@/apis/types";

const skippedOccurrencesURL = (taskId: string) => `/tasks/${encodeURIComponent(taskId)}/skipped_occurrences`;

const create = ({ taskId, startsAt }: TaskOccurrencePayload) =>
  http.post<TaskResponse>(skippedOccurrencesURL(taskId), { startsAt }).then(({ data }) => data);

const destroy = ({ taskId, startsAt }: TaskOccurrencePayload) =>
  http
    .delete<TaskResponse>(`${skippedOccurrencesURL(taskId)}/${encodeURIComponent(startsAt)}`)
    .then(({ data }) => data);

const taskSkippedOccurrencesApi = { create, destroy };

export default taskSkippedOccurrencesApi;
