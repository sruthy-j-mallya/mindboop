module Api
  class TasksController < BaseController
    before_action :set_task, only: %i[ show update destroy ]

    def index
      tasks = Tasks::FilterService.new(listed_tasks, params.slice(*Tasks::FilterService::FILTERS)).process
      @pagy, @tasks = pagy(in_order(tasks.includes(:checklist_items, :breadcrumbs, :subtasks)))
    end

    def show
    end

    def create
      authorize Task
      @task = Current.user.tasks.create!(new_task_params)
      render :show, status: :created
    end

    def update
      Task.transaction do
        @task.update!(task_params)
        place_task
      end
      render :show
    end

    def destroy
      @task.discard!
      head :no_content
    end

    private
      # Deleted tasks are listed only on their own.
      def listed_tasks
        tasks = policy_scope(Task)
        only_deleted? ? tasks.discarded : tasks.kept
      end

      # A list of only deleted or completed tasks is for finding one again, so the latest comes first. A task's subtasks
      # are in the order the user put them in; other lists are by date.
      def in_order(tasks)
        return tasks.by_latest_deletion if only_deleted?
        return tasks.by_latest_change if only_completed?

        params[:parent_id].present? ? tasks.in_position_order : tasks.by_due_date
      end

      # Puts the task just before or after another under the same parent, once it's under the parent it's moved to.
      def place_task
        if params[:before_id].present?
          @task.move_beside!(params[:before_id])
        elsif params[:after_id].present?
          @task.move_beside!(params[:after_id], after: true)
        end
      end

      def only_deleted?
        ActiveModel::Type::Boolean.new.cast(params[:is_deleted])
      end

      def only_completed?
        ActiveModel::Type::Boolean.new.cast(params[:is_completed])
      end

      def set_task
        @task = Task.kept.includes(:checklist_items, :breadcrumbs, :subtasks).find(params[:id])
        authorize @task
      end

      def task_params
        params.permit(
          :title, :description, :estimated_minutes, :is_duration, :is_all_day, :is_completed, :starts_at, :ends_at,
          :life_area_id, :parent_id
        )
      end

      def new_task_params
        task_params.merge(params.permit(checklist_items_attributes: %i[ title is_completed ]))
      end
  end
end
