import type { Task } from "@/apis/types";

// Those still to do first, then the completed ones, each keeping the list's order.
export const sortSubtasks = (subtasks: Task[]) => [
  ...subtasks.filter(({ isCompleted }) => !isCompleted),
  ...subtasks.filter(({ isCompleted }) => isCompleted),
];
