require "test_helper"

class Api::TaskSkippedOccurrencesControllerTest < ActionDispatch::IntegrationTest
  def setup
    @user = create(:user)
    @task = create(:task, :recurring, user: @user)
    @next_start = @task.next_occurrence_after(@task.starts_at)
  end

  def test_that_skipping_the_occurrence_due_now_moves_the_task_on
    sign_in @user

    post api_task_skipped_occurrences_path(@task), params: { starts_at: @task.starts_at.iso8601(3) }

    assert_response :created
    assert_equal @next_start, Time.zone.parse(response.parsed_body.dig("task", "starts_at"))
    assert_equal @next_start, @task.reload.starts_at
  end

  def test_that_a_later_occurrence_can_be_skipped
    sign_in @user

    post api_task_skipped_occurrences_path(@task), params: { starts_at: @next_start.iso8601 }

    assert_response :created
    assert_equal [ @next_start ], @task.reload.skipped_occurrences
    assert_equal [ @next_start ], response.parsed_body.dig("task", "skipped_occurrences").map { |time| Time.zone.parse(time) }
  end

  def test_that_a_time_that_is_not_an_occurrence_is_rejected
    sign_in @user

    post api_task_skipped_occurrences_path(@task), params: { starts_at: (@task.starts_at + 1.hour).iso8601 }

    assert_response :unprocessable_content
    assert_equal "That isn't an upcoming occurrence of this task.", response.parsed_body["error"]
  end

  def test_that_a_task_that_does_not_repeat_is_rejected
    task = create(:task, user: @user, starts_at: 1.day.from_now)
    sign_in @user

    post api_task_skipped_occurrences_path(task), params: { starts_at: task.starts_at.iso8601 }

    assert_response :unprocessable_content
  end

  def test_that_destroy_takes_a_skip_back
    starts_at = @task.starts_at
    @task.skip_occurrence!(starts_at)
    sign_in @user

    delete api_task_skipped_occurrence_path(@task, starts_at.iso8601(3))

    assert_response :ok
    assert_equal starts_at, @task.reload.starts_at
    assert_empty @task.skipped_occurrences
  end

  def test_that_create_returns_401_when_signed_out
    post api_task_skipped_occurrences_path(@task), params: { starts_at: @task.starts_at.iso8601 }

    assert_response :unauthorized
  end

  def test_that_create_returns_403_for_another_users_task
    sign_in create(:user)

    post api_task_skipped_occurrences_path(@task), params: { starts_at: @task.starts_at.iso8601 }

    assert_response :forbidden
    assert_empty @task.reload.skipped_occurrences
  end
end
