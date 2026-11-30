module Api
  # Skips one occurrence of a repeating task, or takes the skip back (Undo).
  class TaskSkippedOccurrencesController < BaseController
    before_action :set_task
    before_action :set_starts_at

    def create
      @task.skip_occurrence!(@starts_at)
      render "api/tasks/show", status: :created
    end

    def destroy
      @task.unskip_occurrence!(@starts_at)
      render "api/tasks/show"
    end

    private
      def set_task
        @task = Task.kept.includes(:checklist_items, :breadcrumbs).find(params[:task_id])
        authorize @task, :update?
      end

      def set_starts_at
        @starts_at = parse_time(params.require(:starts_at))
        return if @starts_at && @task.recurring?

        render json: { error: "Pick an occurrence of a repeating task." }, status: :unprocessable_content
      end
  end
end
