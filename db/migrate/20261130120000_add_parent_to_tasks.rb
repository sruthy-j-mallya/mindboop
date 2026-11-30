class AddParentToTasks < ActiveRecord::Migration[8.1]
  def change
    # A subtask points at the task it's part of. Tasks are soft-deleted, so the database only steps in if a parent is
    # really removed: its subtasks then stand on their own.
    add_reference :tasks, :parent, type: :uuid, foreign_key: { to_table: :tasks, on_delete: :nullify }
  end
end
