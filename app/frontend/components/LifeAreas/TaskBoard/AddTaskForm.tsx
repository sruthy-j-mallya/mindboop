import { useState } from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { cn } from "cn";
import { Plus } from "lucide-react";
import { useForm } from "react-hook-form";

import type { LifeArea } from "@/apis/types";
import { UNSCHEDULED } from "@/components/commons/SchedulePicker/constants";
import type { Schedule, SchedulePayload } from "@/components/commons/SchedulePicker/types";
import { Button } from "@/components/ui/button";
import { INITIAL_FORM_VALUES, TASK_VALIDATION_SCHEMA, type TaskFormValues } from "@/constants/taskForm";
import { useCreateTask } from "@/hooks/reactQuery/useTasksApi";

import { INBOX_NAME } from "../constants";
import { NEW_TASK_INPUT_ID } from "./constants";
import NewTaskScheduleButton from "./NewTaskScheduleButton";

type AddTaskFormProps = { lifeArea?: LifeArea };

// Adds a task by its title, to the area shown (or the Inbox), with a date or duration if one is picked. The input
// clears as soon as it's sent, so the next one can be typed straight away (and sent while the last is still saving). A
// failed one comes back into the input if it's still empty.
const AddTaskForm = ({ lifeArea }: AddTaskFormProps) => {
  const { mutate: createTask, error } = useCreateTask();
  const [schedule, setSchedule] = useState<Schedule>(UNSCHEDULED);
  const {
    register,
    handleSubmit,
    reset,
    getValues,
    setValue,
    setFocus,
    clearErrors,
    formState: { errors },
  } = useForm<TaskFormValues>({
    defaultValues: INITIAL_FORM_VALUES,
    resolver: zodResolver(TASK_VALIDATION_SCHEMA),
  });
  const errorMessage = errors.title?.message ?? error?.message;
  const listName = lifeArea?.name ?? `your ${INBOX_NAME}`;

  const handleBlur = () => clearErrors("title");

  const handleScheduleSave = (picked: SchedulePayload) => setSchedule({ ...UNSCHEDULED, ...picked });

  // Back to the title once the picker closes, so Enter adds the task.
  const handleScheduleClose = (event: Event) => {
    event.preventDefault();
    setFocus("title");
  };

  const handleAddTask = ({ title }: TaskFormValues) => {
    const sentSchedule = schedule;
    reset(INITIAL_FORM_VALUES);
    setSchedule(UNSCHEDULED);
    const handleError = () => {
      if (getValues("title")) return;

      setValue("title", title);
      setSchedule(sentSchedule);
    };
    createTask(
      { title, lifeAreaId: lifeArea?.id ?? null, ...(sentSchedule.startsAt ? sentSchedule : {}) },
      { onError: handleError },
    );
  };

  return (
    <form noValidate className="grid gap-2" onSubmit={handleSubmit(handleAddTask)}>
      <div className="flex items-center gap-2">
        {/* Looks like one input, with the date picker's button inside it on the right. */}
        <div
          className={cn(
            "flex h-9 min-w-0 flex-1 items-center gap-1 rounded-md border border-input bg-input-background pr-1 shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/30",
            errors.title && "border-destructive ring-destructive/20 dark:ring-destructive/40",
          )}
        >
          <input
            aria-describedby={errorMessage ? "new-task-error" : undefined}
            aria-invalid={!!errors.title}
            aria-label="New task"
            autoComplete="off"
            className="h-full w-full min-w-0 bg-transparent px-3 py-1 text-base outline-none placeholder:text-muted-foreground md:text-sm"
            id={NEW_TASK_INPUT_ID}
            placeholder={`Add a task to ${listName}`}
            {...register("title", { onBlur: handleBlur })}
          />
          <NewTaskScheduleButton
            schedule={schedule}
            onCloseAutoFocus={handleScheduleClose}
            onSave={handleScheduleSave}
          />
        </div>
        <Button aria-label="Add task" size="icon" type="submit">
          <Plus />
        </Button>
      </div>
      {errorMessage && (
        <p className="text-sm text-destructive" id="new-task-error" role="alert">
          {errorMessage}
        </p>
      )}
    </form>
  );
};

export default AddTaskForm;
