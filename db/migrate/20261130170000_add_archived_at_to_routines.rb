class AddArchivedAtToRoutines < ActiveRecord::Migration[8.1]
  def change
    add_column :routines, :archived_at, :datetime
  end
end
