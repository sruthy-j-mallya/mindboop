import { useId } from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useForm } from "react-hook-form";

import type { Task } from "@/apis/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { INITIAL_FORM_VALUES, TASK_VALIDATION_SCHEMA, type TaskFormValues } from "@/constants/taskForm";
import { useCreateTask } from "@/hooks/reactQuery/useTasksApi";

type AddSubtaskFormProps = { parent: Task };

// Adds a subtask by its title; the server puts it in its parent's area. As with adding a task to a list, the input
// clears as soon as it's sent, and a failed one comes back into it if it's still empty.
const AddSubtaskForm = ({ parent }: AddSubtaskFormProps) => {
  const errorId = useId();
  const { mutate: createTask, error } = useCreateTask();
  const {
    register,
    handleSubmit,
    reset,
    getValues,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm<TaskFormValues>({
    defaultValues: INITIAL_FORM_VALUES,
    resolver: zodResolver(TASK_VALIDATION_SCHEMA),
  });
  const errorMessage = errors.title?.message ?? error?.message;

  const handleBlur = () => clearErrors("title");

  const handleAddSubtask = ({ title }: TaskFormValues) => {
    reset(INITIAL_FORM_VALUES);
    const handleError = () => {
      if (!getValues("title")) setValue("title", title);
    };
    createTask({ title, parentId: parent.id }, { onError: handleError });
  };

  return (
    <form noValidate className="grid gap-2" onSubmit={handleSubmit(handleAddSubtask)}>
      <div className="flex items-center gap-2">
        <Input
          aria-describedby={errorMessage ? errorId : undefined}
          aria-invalid={!!errors.title}
          aria-label="New subtask"
          autoComplete="off"
          className="h-8 text-sm"
          placeholder="Add a subtask"
          {...register("title", { onBlur: handleBlur })}
        />
        <Button aria-label="Add subtask" size="icon-sm" type="submit" variant="outline">
          <Plus />
        </Button>
      </div>
      {errorMessage && (
        <p className="text-sm text-destructive" id={errorId} role="alert">
          {errorMessage}
        </p>
      )}
    </form>
  );
};

export default AddSubtaskForm;
