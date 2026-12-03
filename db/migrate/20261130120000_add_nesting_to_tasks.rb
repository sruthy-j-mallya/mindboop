class AddNestingToTasks < ActiveRecord::Migration[8.1]
  def change
    # A subtask points at the task it's part of. Tasks are soft-deleted, so the database only steps in if a parent is
    # really removed: its subtasks then stand on their own.
    add_reference :tasks, :parent, type: :uuid, foreign_key: { to_table: :tasks, on_delete: :nullify }

    # The order a task's subtasks are in, which the user sets. Existing tasks take the order they were added in.
    add_column :tasks, :position, :integer
    reversible do |direction|
      direction.up do
        execute <<~SQL.squish
          UPDATE tasks SET position = ordered.position
          FROM (
            SELECT id, ROW_NUMBER() OVER (PARTITION BY user_id, parent_id ORDER BY created_at, id) - 1 AS position
            FROM tasks
          ) ordered
          WHERE ordered.id = tasks.id
        SQL
      end
    end
    change_column_null :tasks, :position, false
    add_index :tasks, %i[ parent_id position ]

    # When the task was completed. Completing a task completes its open subtasks at the same moment, so reopening it
    # reopens just those. Tasks completed before take their last change.
    add_column :tasks, :completed_at, :datetime
    reversible do |direction|
      direction.up { execute "UPDATE tasks SET completed_at = updated_at WHERE is_completed" }
    end
  end
end
