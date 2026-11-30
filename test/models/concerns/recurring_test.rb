require "test_helper"

class RecurringTest < ActiveSupport::TestCase
  ZONE = "America/New_York"

  def setup
    # A Tuesday.
    travel_to Time.find_zone(ZONE).local(2026, 12, 1, 8)
    @zone = Time.find_zone(ZONE)
    @task = create(:task, :recurring, starts_at: local(2026, 12, 2, 9))
  end

  def test_that_a_rule_needs_a_known_time_zone
    @task.recurrence_time_zone = "Mars/Olympus"

    assert_not @task.valid?
    assert_includes @task.errors.full_messages, "Repeat time zone isn't a known time zone"
  end

  def test_that_only_the_rules_the_picker_builds_are_accepted
    [ "FREQ=WEEKLY;BYHOUR=9", "FREQ=HOURLY", "BYDAY=MO", "FREQ=DAILY;COUNT=2;UNTIL=20270101T000000Z",
      "FREQ=DAILY;FREQ=WEEKLY", "FREQ=MONTHLY;BYMONTHDAY=32", "FREQ=DAILY;INTERVAL=0" ].each do |rule|
      @task.recurrence_rule = rule

      assert_not @task.valid?, rule
      assert_includes @task.errors.full_messages, "Repeat isn't valid"
    end
  end

  def test_that_a_rule_is_upcased_and_stripped
    assert_equal "FREQ=DAILY", build(:task, recurrence_rule: " freq=daily ").recurrence_rule
  end

  def test_that_the_start_moves_to_the_first_occurrence_on_or_after_it
    task = create(:task, :recurring, recurrence_rule: "FREQ=WEEKLY;BYDAY=FR", starts_at: local(2026, 12, 2, 9),
      is_duration: true, ends_at: local(2026, 12, 2, 10, 30))

    assert_equal local(2026, 12, 4, 9), task.starts_at
    assert_equal local(2026, 12, 4, 10, 30), task.ends_at
    assert_equal local(2026, 12, 2, 9), task.recurrence_anchor_at
  end

  def test_that_a_rule_with_no_dates_from_the_start_is_rejected
    task = build(:task, :recurring, recurrence_rule: "FREQ=DAILY;UNTIL=20261101T000000Z", starts_at: local(2026, 12, 2, 9))

    assert_not task.valid?
    assert_includes task.errors.full_messages, "Repeat has no dates from the start"
  end

  def test_that_unscheduling_a_task_stops_it_repeating
    @task.update!(starts_at: nil)

    assert_nil @task.recurrence_rule
  end

  def test_that_completing_moves_on_to_the_next_occurrence_and_unticks_the_steps
    step = create(:checklist_item, task: @task, is_completed: true)

    @task.update!(is_completed: true)

    assert_not @task.is_completed
    assert_equal local(2026, 12, 4, 9), @task.starts_at
    assert_not step.reload.is_completed
  end

  def test_that_completing_a_long_overdue_task_moves_on_from_today
    travel_to local(2026, 12, 15, 12)

    @task.update!(is_completed: true)

    assert_equal local(2026, 12, 16, 9), @task.starts_at
  end

  def test_that_completing_the_last_occurrence_completes_the_task
    task = create(:task, :recurring, recurrence_rule: "FREQ=DAILY;COUNT=2", starts_at: local(2026, 12, 2, 9))

    task.update!(is_completed: true)
    assert_not task.is_completed
    task.update!(is_completed: true)

    assert task.is_completed
  end

  def test_that_completing_keeps_the_local_time_across_daylight_saving
    task = create(:task, :recurring, recurrence_rule: "FREQ=DAILY", starts_at: local(2027, 3, 13, 9))
    travel_to local(2027, 3, 13, 10)

    task.update!(is_completed: true)

    assert_equal local(2027, 3, 14, 9), task.starts_at
    assert_equal 13, task.starts_at.utc.hour
  end

  def test_that_the_last_workday_of_the_month_is_followed
    task = create(:task, :recurring, recurrence_rule: "FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1",
      starts_at: local(2026, 12, 2, 9))

    assert_equal local(2026, 12, 31, 9), task.starts_at
    assert_equal local(2027, 1, 29, 9), task.next_occurrence_after(task.starts_at)
  end

  def test_that_months_without_a_fifth_monday_are_skipped
    task = create(:task, :recurring, recurrence_rule: "FREQ=MONTHLY;BYDAY=5MO", starts_at: local(2026, 12, 2, 9))

    assert_equal local(2027, 3, 29, 9), task.starts_at
    assert_equal local(2027, 5, 31, 9), task.next_occurrence_after(task.starts_at)
  end

  def test_that_skipping_the_occurrence_due_now_moves_on
    @task.skip_occurrence!(local(2026, 12, 2, 9))

    assert_equal local(2026, 12, 4, 9), @task.starts_at
  end

  def test_that_a_skipped_later_occurrence_is_passed_over
    @task.skip_occurrence!(local(2026, 12, 4, 9))
    @task.update!(is_completed: true)

    assert_equal local(2026, 12, 9, 9), @task.starts_at
  end

  def test_that_only_an_upcoming_occurrence_can_be_skipped
    assert_raises(ActiveRecord::RecordInvalid) { @task.skip_occurrence!(local(2026, 12, 3, 9)) }
    assert_raises(ActiveRecord::RecordInvalid) { @task.skip_occurrence!(local(2026, 11, 27, 9)) }
  end

  def test_that_skipping_the_last_occurrence_completes_the_task
    task = create(:task, :recurring, recurrence_rule: "FREQ=DAILY;COUNT=1", starts_at: local(2026, 12, 2, 9))

    task.skip_occurrence!(task.starts_at)

    assert task.is_completed
  end

  def test_that_unskipping_brings_the_occurrence_back
    @task.skip_occurrence!(local(2026, 12, 2, 9))
    travel_to local(2026, 12, 2, 12)

    @task.unskip_occurrence!(local(2026, 12, 2, 9))

    assert_equal local(2026, 12, 2, 9), @task.starts_at
    assert_empty @task.skipped_occurrences
  end

  def test_that_the_start_can_move_back_to_a_passed_occurrence_to_undo_a_completion
    @task.update!(is_completed: true)
    travel_to local(2026, 12, 3, 12)

    assert @task.update(starts_at: local(2026, 12, 2, 9))
    assert_equal local(2026, 12, 2, 9), @task.recurrence_anchor_at
  end

  def test_that_the_start_cannot_move_back_off_the_series
    travel_to local(2026, 12, 3, 12)

    assert_not @task.update(starts_at: local(2026, 12, 3, 9))
  end

  def test_that_moving_the_start_alone_moves_only_that_occurrence
    @task.update!(starts_at: local(2026, 12, 3, 14))

    assert_equal local(2026, 12, 2, 9), @task.recurrence_anchor_at
    assert_equal local(2026, 12, 4, 9), @task.next_occurrence_after(@task.starts_at)
  end

  def test_that_a_new_anchor_restarts_the_series_from_there
    @task.update!(starts_at: local(2026, 12, 9, 14), recurrence_anchor_at: local(2026, 12, 9, 14))

    assert_equal local(2026, 12, 9, 14), @task.starts_at
    assert_equal local(2026, 12, 11, 14), @task.next_occurrence_after(@task.starts_at)
  end

  def test_that_a_new_anchor_off_the_series_starts_on_its_next_date
    @task.update!(starts_at: local(2026, 12, 8, 14), recurrence_anchor_at: local(2026, 12, 8, 14))

    assert_equal local(2026, 12, 9, 14), @task.starts_at
  end

  def test_that_an_interval_is_counted_from_the_anchor
    task = create(:task, :recurring, recurrence_rule: "FREQ=WEEKLY;INTERVAL=2;BYDAY=WE", starts_at: local(2026, 12, 2, 9))

    task.update!(is_completed: true)

    assert_equal local(2026, 12, 16, 9), task.starts_at
  end

  def test_that_changing_the_rule_clears_the_skips
    @task.skip_occurrence!(local(2026, 12, 4, 9))

    @task.update!(recurrence_rule: "FREQ=DAILY")

    assert_empty @task.skipped_occurrences
  end

  private
    def local(*parts)
      @zone.local(*parts)
    end
end
