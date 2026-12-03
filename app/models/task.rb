class Task < ApplicationRecord
  include Discard::Model
  include Positionable

  # A task's subtasks are in the order the user puts them in. Each user's top-level tasks have positions too, though
  # their lists are sorted by date.
  positioned_within :user_id, :parent_id

  MAX_DESCRIPTION_LENGTH = 10_000
  MAX_ESTIMATED_MINUTES = 24 * 60
  # A task is scheduled from now on; only time logs go back in time. A timed start may sit in the quarter hour now falls
  # in, as on the Calendar, plus a little clock skew. An all-day start is midnight where the user is, which the server
  # doesn't know, so it may be up to a day back.
  TIMED_START_GRACE = 20.minutes
  ALL_DAY_START_GRACE = 1.day
  # How far up the tree `#ancestors` walks; validation keeps loops out, so this only bounds a broken tree.
  MAX_DEPTH = 100
  # A task's ancestors, from its parent up to the top of its tree, `depth` levels above it.
  ANCESTORS_SQL = <<~SQL.squish
    WITH RECURSIVE chain(id, parent_id, depth) AS (
      SELECT id, parent_id, 1 FROM tasks WHERE id = :parent_id
      UNION ALL
      SELECT tasks.id, tasks.parent_id, chain.depth + 1
      FROM tasks INNER JOIN chain ON tasks.id = chain.parent_id
      WHERE chain.depth < :max_depth
    )
    SELECT tasks.* FROM tasks INNER JOIN chain ON chain.id = tasks.id ORDER BY chain.depth DESC
  SQL

  # Soonest due first, undated tasks last; ties go to the newest task. id breaks created_at ties, so a task can't repeat
  # or go missing across pages.
  scope :by_due_date, -> { order(arel_table[:starts_at].asc.nulls_last, created_at: :desc, id: :desc) }
  # Most recently changed first, the order completed tasks are listed in. id breaks ties.
  scope :by_latest_change, -> { order(updated_at: :desc, id: :desc) }
  scope :by_latest_deletion, -> { order(discarded_at: :desc, id: :desc) }
  # Scheduled tasks that overlap `from...to`. A task with only a date reaches a day past it, which covers the estimate the
  # Calendar draws it with.
  scope :scheduled_between, ->(from, to) {
    where(starts_at: ...to).where("COALESCE(tasks.ends_at, tasks.starts_at + INTERVAL '1 day') >= ?", from)
  }

  # Scheduled tasks that touch the day `from...to`. A date counts only on its own day, with no estimate added.
  scope :due_between, ->(from, to) {
    where(starts_at: ...to).where("COALESCE(tasks.ends_at, tasks.starts_at) >= ?", from)
  }
  # Scheduled tasks that ended (or were due) before `from`, so never the ones `due_between` finds from there.
  scope :overdue_at, ->(from) { where("COALESCE(tasks.ends_at, tasks.starts_at) < ?", from) }
  # Soonest to end (or due) first; id breaks ties.
  scope :by_end, -> { order(Arel.sql("COALESCE(tasks.ends_at, tasks.starts_at)"), :id) }
  # Only tasks with breadcrumbs, by their newest one.
  scope :by_latest_breadcrumb, -> {
    latest = Breadcrumb.group(:task_id).select(:task_id, "MAX(breadcrumbs.created_at) AS created_at")
    joins("INNER JOIN (#{latest.to_sql}) latest_breadcrumbs ON latest_breadcrumbs.task_id = tasks.id")
      .order("latest_breadcrumbs.created_at DESC", id: :desc)
  }
  # Every task below `task`, however deep. UNION drops repeats, so even a loop would end.
  scope :descendants_of, ->(task) {
    where(<<~SQL.squish, id: task.id)
      tasks.id IN (
        WITH RECURSIVE subtree(id) AS (
          SELECT id FROM tasks WHERE parent_id = :id
          UNION
          SELECT tasks.id FROM tasks INNER JOIN subtree ON tasks.parent_id = subtree.id
        )
        SELECT id FROM subtree
      )
    SQL
  }

  # The description is Markdown written in the rich-text editor; an empty editor saves as nil.
  normalizes :description, with: ->(description) { description.strip.presence }

  belongs_to :user
  # Without an area, the task is in the Inbox.
  belongs_to :life_area, optional: true
  # Tasks nest: a subtask has a parent, which can be a subtask itself, to any depth. Without one, it's at the top.
  belongs_to :parent, class_name: "Task", optional: true, inverse_of: :subtasks
  # Deleted ones included; use `kept`. The database lets go of them if the task is ever really removed.
  has_many :subtasks, class_name: "Task", foreign_key: :parent_id, inverse_of: :parent
  # Discarded items stay hidden. The database deletes them with their task (on_delete: :cascade).
  has_many :checklist_items, -> { kept.order(:position) }, inverse_of: :task
  has_many :time_logs, dependent: :destroy
  # Newest first, the order the task pane's timeline shows them in.
  has_many :breadcrumbs, -> { order(created_at: :desc, id: :desc) }, dependent: :destroy
  accepts_nested_attributes_for :checklist_items

  validates :title, presence: true
  validates :description, length: { maximum: MAX_DESCRIPTION_LENGTH }
  validates :estimated_minutes, numericality: { only_integer: true, greater_than: 0, less_than_or_equal_to: MAX_ESTIMATED_MINUTES },
    allow_nil: true
  # A quick start runs a timer, which needs a target.
  validates :estimated_minutes, presence: true, on: :quick_start
  validates :estimated_minutes, numericality: { greater_than_or_equal_to: TimeLog::MIN_LOGGED_MINUTES },
    allow_nil: true, on: :quick_start
  validates :is_duration, :is_all_day, :is_completed, inclusion: { in: [ true, false ] }
  # A task is scheduled for a date (starts_at only) or a duration (starts_at to ends_at). All-day ones keep the start
  # of each day in the user's time zone.
  validates :starts_at, presence: true, if: -> { is_duration || ends_at.present? }
  validates :ends_at, presence: true, if: :is_duration
  validates :ends_at, absence: true, unless: :is_duration
  validates :ends_at, comparison: { greater_than_or_equal_to: :starts_at }, if: -> { starts_at? && ends_at? }
  # Only a new or moved start is checked, so an overdue task can still be edited, completed or stretched at its end.
  validate :starts_at_is_not_in_the_past, if: -> { starts_at? && starts_at_changed? }
  validate :life_area_belongs_to_user, if: :life_area_id?
  validate :life_area_is_not_deleted, if: -> { life_area_id? && life_area_id_changed? }
  validate :parent_belongs_to_user, if: :parent_id?
  validate :parent_is_not_deleted, if: -> { parent_id? && parent_id_changed? }
  validate :parent_is_outside_own_subtree, if: -> { parent_id? && parent_id_changed? && persisted? }

  before_validation :inherit_life_area, if: -> { parent && parent_id_changed? }
  before_validation :leave_parent_in_other_area, if: -> { parent_id? && !parent_id_changed? && life_area_id_changed? }
  before_validation :lock_parent, if: -> { parent_id? && parent_id_changed? }
  before_save :return_to_inbox, if: -> { undiscarded? && !is_completed && life_area&.discarded? }
  before_save :stamp_completion, if: :is_completed_changed?
  before_update :place_last_under_new_parent, if: :parent_id_changed?
  after_update :move_subtasks, if: :saved_change_to_life_area_id?
  after_update :complete_subtasks, if: -> { saved_change_to_is_completed?(to: true) }
  after_update :reopen_subtasks_completed_with_it, if: -> { saved_change_to_is_completed?(to: false) }
  before_discard :stop_running_session
  after_discard :discard_subtasks
  before_undiscard :leave_deleted_parent
  after_undiscard :restore_subtasks

  # The tasks above this one, from the top of its tree down to its parent.
  def ancestors
    return [] unless parent_id?

    Task.find_by_sql([ ANCESTORS_SQL, { parent_id:, max_depth: MAX_DEPTH } ])
  end

  # Puts the task just before (or after) another task under the same parent, or at the top with it.
  def move_beside!(sibling_id, after: false)
    ids = position_siblings.kept.where.not(id:).in_position_order.pluck(:id)
    index = ids.index(sibling_id)
    if index.nil?
      errors.add(:base, "Can only be placed beside a task under the same parent")
      raise ActiveRecord::RecordInvalid, self
    end

    move_to!(after ? index + 1 : index)
  end

  private
    def starts_at_is_not_in_the_past
      grace = is_all_day ? ALL_DAY_START_GRACE : TIMED_START_GRACE
      errors.add(:starts_at, "can't be in the past") if starts_at < Time.current - grace
    end

    # An unknown area and another user's read the same, so an id gives nothing away.
    def life_area_belongs_to_user
      errors.add(:life_area, "must exist") if life_area&.user_id != user_id
    end

    # Reads like an unknown area: a deleted one takes no more tasks.
    def life_area_is_not_deleted
      errors.add(:life_area, "must exist") if life_area&.discarded? && errors[:life_area].empty?
    end

    # An unknown task and another user's read the same, as with areas.
    def parent_belongs_to_user
      errors.add(:parent, "must exist") if parent&.user_id != user_id
    end

    def parent_is_not_deleted
      errors.add(:parent, "must exist") if parent&.discarded? && errors[:parent].empty?
    end

    # Keeps the tree a tree: a task can't sit below itself.
    def parent_is_outside_own_subtree
      return unless parent_id == id || Task.descendants_of(self).exists?(id: parent_id)

      errors.add(:parent, "can't be the task itself or one of its subtasks")
    end

    # A subtask is always in its parent's list (an area, or the Inbox), so it shows under it there, whatever area was sent
    # with it. A parent left in a deleted area has no list to share.
    def inherit_life_area
      return if parent.user_id != user_id || parent.life_area&.discarded?

      self.life_area = parent.life_area
    end

    # A subtask moved to another area on its own leaves its parent's tree and goes to the top there, taking its own
    # subtasks with it.
    def leave_parent_in_other_area
      self.parent = nil if parent && parent.life_area_id != life_area_id
    end

    # The whole tree below a task moves with it, deleted subtasks too, so a restored one comes back beside its parent.
    def move_subtasks
      Task.descendants_of(self).update_all(life_area_id:, updated_at: Time.current)
    end

    def stamp_completion
      self.completed_at = is_completed ? Time.current : nil
    end

    # Completing a task completes the open subtasks below it, however deep, at the same moment.
    def complete_subtasks
      Task.descendants_of(self).kept.where(is_completed: false)
        .update_all(is_completed: true, completed_at:, updated_at: Time.current)
      subtasks.reset
    end

    # Reopening (or undoing) a completion reopens the subtasks it completed, not those completed on their own before.
    def reopen_subtasks_completed_with_it
      completed_at = completed_at_before_last_save
      return if completed_at.nil?

      Task.descendants_of(self).kept.where(is_completed: true, completed_at:)
        .update_all(is_completed: false, completed_at: nil, updated_at: Time.current)
      subtasks.reset
    end

    # Deleting a task deletes everything below it. Each subtask is discarded in turn, so its own session ends too.
    def discard_subtasks
      subtasks.kept.each(&:discard!)
    end

    # A subtask brought back on its own, while its parent is still deleted, comes back at the top.
    def leave_deleted_parent
      self.parent = nil if parent&.discarded?
    end

    # Undoing a delete brings back the subtasks it took with it: those deleted at the same time or after, not the ones
    # deleted on their own before.
    def restore_subtasks
      subtasks.discarded.where(discarded_at: discarded_at_before_last_save..).each(&:undiscard!)
    end

    # Subtasks added under the same parent at once take turns, so two can't work out the same position. Runs inside the
    # save's transaction.
    def lock_parent
      Task.lock.where(id: parent_id).pluck(:id)
    end

    # A task moved under another parent (or to the top) goes after the tasks already there, until it's placed.
    def place_last_under_new_parent
      self.position = (position_siblings.where.not(id:).maximum(:position) || -1) + 1
    end

    # A task reopened or restored after its area was deleted has no list to go back to.
    def return_to_inbox
      self.life_area = nil
    end

    # Work done on a task still counts once it's deleted, but no more can be done on it, so a running session ends here.
    # Restoring the task doesn't restart it.
    def stop_running_session
      time_logs.kept.in_progress.each(&:stop!)
    end
end
