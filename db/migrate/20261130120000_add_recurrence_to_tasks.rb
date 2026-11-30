class AddRecurrenceToTasks < ActiveRecord::Migration[8.1]
  def change
    change_table :tasks, bulk: true do |t|
      t.string :recurrence_rule
      t.string :recurrence_time_zone
      t.datetime :recurrence_anchor_at
      t.datetime :skipped_occurrences, array: true, default: [], null: false
    end
  end
end
