require "test_helper"

class Api::RoutineArchivesControllerTest < ActionDispatch::IntegrationTest
  def setup
    @user = create(:user)
    @routine = create(:routine, user: @user)
    @other_routine = create(:routine)
  end

  def test_that_user_can_archive_their_routine
    sign_in @user

    post api_routine_archive_path(@routine), as: :json

    assert_response :created
    assert @routine.reload.archived?
    assert_equal @routine.id, response.parsed_body.dig("routine", "id")
    assert_not_nil response.parsed_body.dig("routine", "archived_at")
  end

  def test_that_archived_routines_stay_listed_with_their_archive_date
    archived = create(:routine, :archived, user: @user)
    sign_in @user

    get api_routines_path

    routines = response.parsed_body["routines"].index_by { it["id"] }
    assert_nil routines[@routine.id]["archived_at"]
    assert_not_nil routines[archived.id]["archived_at"]
  end

  def test_that_user_can_unarchive_their_routine
    @routine.archive!
    sign_in @user

    delete api_routine_archive_path(@routine), as: :json

    assert_response :ok
    assert_not @routine.reload.archived?
    assert_nil response.parsed_body.dig("routine", "archived_at")
  end

  def test_that_archive_returns_404_for_a_deleted_routine
    @routine.discard!
    sign_in @user

    post api_routine_archive_path(@routine), as: :json

    assert_response :not_found
    assert_not @routine.reload.archived?
  end

  def test_that_archive_returns_401_when_signed_out
    post api_routine_archive_path(@routine), as: :json

    assert_response :unauthorized
    assert_not @routine.reload.archived?
  end

  def test_that_archive_returns_403_for_another_users_routine
    sign_in @user

    post api_routine_archive_path(@other_routine), as: :json

    assert_response :forbidden
    assert_not @other_routine.reload.archived?
  end

  def test_that_unarchive_returns_401_when_signed_out
    @routine.archive!

    delete api_routine_archive_path(@routine), as: :json

    assert_response :unauthorized
    assert @routine.reload.archived?
  end

  def test_that_unarchive_returns_403_for_another_users_routine
    @other_routine.archive!
    sign_in @user

    delete api_routine_archive_path(@other_routine), as: :json

    assert_response :forbidden
    assert @other_routine.reload.archived?
  end
end
