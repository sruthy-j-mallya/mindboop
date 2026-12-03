import type { Task } from "@/apis/types";

export type DetailPickerProps = { task: Task };

// The dialog the task's menu has open.
export type TaskActionsDialog = "addExisting" | "moveUnder" | "delete";
