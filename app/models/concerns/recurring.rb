# A task that repeats. `recurrence_rule` is an RFC 5545 RRULE without its DTSTART, read in `recurrence_time_zone` (the
# browser's) from `recurrence_anchor_at` (where the series was last set), so "every weekday at 9am" stays at 9am there across daylight saving.
# `starts_at` is always the occurrence due now: completing it moves the task on to the next one instead of completing
# it, until the series ends. `skipped_occurrences` holds the starts the user skipped.
module Recurring
  extend ActiveSupport::Concern

  # Only the rules the schedule picker builds.
  RULE_PARTS = {
    "FREQ" => /\A(DAILY|WEEKLY|MONTHLY|YEARLY)\z/,
    "INTERVAL" => /\A([1-9]\d?)\z/,
    "BYDAY" => /\A(-?[1-5])?(MO|TU|WE|TH|FR|SA|SU)(,(-?[1-5])?(MO|TU|WE|TH|FR|SA|SU))*\z/,
    "BYMONTHDAY" => /\A(-1|[1-9]|[12]\d|3[01])(,(-1|[1-9]|[12]\d|3[01]))*\z/,
    "BYMONTH" => /\A([1-9]|1[0-2])\z/,
    "BYSETPOS" => /\A(-1|[1-5])\z/,
    "UNTIL" => /\A\d{8}T\d{6}Z\z/,
    "COUNT" => /\A([1-9]\d{0,2})\z/
  }.freeze
  MAX_RULE_LENGTH = 200
  INVALID_RULE_ERROR = "isn't valid"

  included do
    # Tasks that repeat from before `to`; the Calendar works out which of their occurrences fall in its range.
    scope :recurring_before, ->(to) { where.not(recurrence_rule: nil).where(starts_at: ...to) }

    normalizes :recurrence_rule, with: ->(rule) { rule.strip.upcase.presence }

    validates :recurrence_rule, length: { maximum: MAX_RULE_LENGTH }
    validate :recurrence_is_valid, if: :recurring?

    before_validation :clear_recurrence, unless: :starts_at?
    before_validation :anchor_recurrence, if: -> { recurring? && starts_at? && anchor_moved? }
    before_save :move_to_next_occurrence, if: -> { recurring? && will_save_change_to_is_completed?(to: true) }
    after_save :untick_checklist_items, if: -> { @moved_to_next_occurrence }
  end

  def recurring?
    recurrence_rule.present?
  end

  # Whether `time` is one of the series' occurrences, skipped or not.
  def occurrence?(time)
    return false unless recurring? && time && valid_recurrence?

    occurrences_from(time).first&.to_i == time.to_i
  end

  # The first occurrence after `time` that isn't skipped, or nil once the series has ended.
  def next_occurrence_after(time)
    skipped = skipped_occurrences.map(&:to_i)
    occurrences_from(time + 1.second).find { |occurrence| skipped.exclude?(occurrence.to_i) }
  end

  # Skips the occurrence at `time`. Skipping the one due now moves the task on to the next; skipping the last completes
  # it.
  def skip_occurrence!(time)
    unless occurrence?(time) && time >= starts_at
      errors.add(:base, "That isn't an upcoming occurrence of this task.")
      raise ActiveRecord::RecordInvalid, self
    end

    self.skipped_occurrences = (skipped_occurrences + [ time ]).uniq(&:to_i).sort
    if time.to_i == starts_at.to_i
      next_start = next_occurrence_after(time)
      next_start ? shift_to(next_start) : self.is_completed = true
    end
    save!
  end

  # Takes a skip back. An occurrence before the one due now becomes due again.
  def unskip_occurrence!(time)
    self.skipped_occurrences = skipped_occurrences.reject { |skipped| skipped.to_i == time.to_i }
    if time < starts_at || is_completed
      shift_to(time)
      self.is_completed = false
    end
    save!
  end

  # Undoing a completion or a skip moves the start back to an earlier occurrence, which may have passed by now.
  def moved_back_to_an_occurrence?
    recurring? && !recurrence_rule_changed? && starts_at_was.present? && starts_at < starts_at_was &&
      occurrence?(starts_at)
  end

  private
    def recurrence(anchor = recurrence_anchor_at)
      zone = ActiveSupport::TimeZone[recurrence_time_zone]
      RRule::Rule.new(recurrence_rule, dtstart: anchor.in_time_zone(zone), tzid: zone.tzinfo.name)
    end

    # The series' occurrences from `time` on, lazily. RRule::Rule#from miscounts its limit for rules with COUNT or
    # INTERVAL (it counts from DTSTART before dropping the earlier ones), so this walks the series itself.
    def occurrences_from(time, rule = recurrence)
      rule.each(floor_date: time).lazy.reject { |occurrence| occurrence < time }
    end

    def valid_recurrence?
      recurrence_anchor_at.present? && ActiveSupport::TimeZone[recurrence_time_zone.to_s].present? && rule_parts_valid?
    end

    def rule_parts_valid?
      parts = recurrence_rule.to_s.split(";").map { |part| part.split("=", 2) }
      keys = parts.map(&:first)

      keys.include?("FREQ") && keys.uniq.size == keys.size &&
        !(keys.include?("UNTIL") && keys.include?("COUNT")) &&
        parts.all? { |key, value| RULE_PARTS[key]&.match?(value.to_s) }
    end

    def recurrence_is_valid
      if ActiveSupport::TimeZone[recurrence_time_zone.to_s].nil?
        errors.add(:recurrence_time_zone, "isn't a known time zone")
      elsif !rule_parts_valid?
        errors.add(:recurrence_rule, INVALID_RULE_ERROR)
      end
    rescue RRule::InvalidRRule
      errors.add(:recurrence_rule, INVALID_RULE_ERROR)
    end

    def clear_recurrence
      self.recurrence_rule = nil
    end

    # A new rule, or a new anchor (the schedule picker sends one with each save), starts the series again. A start moved
    # on its own (dragged on the Calendar, or back to an occurrence by Undo) moves only the occurrence due now.
    def anchor_moved?
      recurrence_rule_changed? || recurrence_time_zone_changed? || recurrence_anchor_at.nil? ||
        recurrence_anchor_at_changed?
    end

    # The start moves to the series' first date on or after the anchor ("every Wednesday" picked on a Monday starts on
    # the Wednesday).
    def anchor_recurrence
      return unless valid_recurrence_parts?

      self.skipped_occurrences = [] if recurrence_rule_changed?
      self.recurrence_anchor_at = starts_at unless recurrence_anchor_at_changed? && recurrence_anchor_at?
      first = occurrences_from(recurrence_anchor_at, recurrence(recurrence_anchor_at)).first
      first ? shift_to(first) : errors.add(:recurrence_rule, "has no dates from the start")
    rescue RRule::InvalidRRule
      nil
    end

    def valid_recurrence_parts?
      ActiveSupport::TimeZone[recurrence_time_zone.to_s].present? && rule_parts_valid?
    end

    # Completing an occurrence moves the task on to the next one, from today on if it was long overdue. The last one
    # completes the task.
    def move_to_next_occurrence
      today = Time.current.in_time_zone(recurrence_time_zone).beginning_of_day
      next_start = next_occurrence_after([ starts_at, today - 1.second ].max)
      return unless next_start

      shift_to(next_start)
      self.is_completed = false
      @moved_to_next_occurrence = true
    end

    def shift_to(time)
      self.ends_at = time + (ends_at - starts_at) if ends_at && starts_at
      self.starts_at = time
    end

    def untick_checklist_items
      @moved_to_next_occurrence = false
      checklist_items.where(is_completed: true).update_all(is_completed: false, updated_at: Time.current)
    end
end
