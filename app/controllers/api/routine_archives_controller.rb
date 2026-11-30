module Api
  # Puts a routine away (create) or brings it back (destroy). An archived routine keeps its place, steps and sessions,
  # but no new session starts on it and it doesn't remind.
  class RoutineArchivesController < BaseController
    before_action :set_routine

    def create
      @routine.archive!
      render "api/routines/show", status: :created
    end

    def destroy
      @routine.unarchive!
      render "api/routines/show"
    end

    private
      def set_routine
        @routine = Routine.kept.preload(:steps).find(params[:routine_id])
        authorize @routine, :update?
      end
  end
end
