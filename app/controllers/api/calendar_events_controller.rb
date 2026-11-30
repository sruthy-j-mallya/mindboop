module Api
  # What the Calendar shows between `from` and `to`: the open tasks scheduled then (or repeating from before then) and the time logged then. Not paged,
  # so the range is capped instead: at three years, as the year view shows the year in view and one either side.
  class CalendarEventsController < BaseController
    MAX_RANGE_DAYS = 1100

    before_action :set_range

    def index
      # A repeating task is sent once; the Calendar draws its occurrences in the range.
      tasks = policy_scope(Task).kept.where(is_completed: false)
      @tasks = tasks.scheduled_between(@from, @to).or(tasks.recurring_before(@to))
        .includes(:checklist_items).by_due_date
      @time_logs = policy_scope(TimeLog).kept.overlapping(@from, @to).includes(:task, :routine, :current_break, :breaks)
        .order(:started_at, :id)
    end

    private
      def set_range
        @from = parse_time(params[:from])
        @to = parse_time(params[:to])
        return if @from && @to && @from < @to && @to - @from <= MAX_RANGE_DAYS.days

        render json: { error: "Pick a range of up to #{MAX_RANGE_DAYS} days, with from before to." }, status: :unprocessable_content
      end
  end
end
