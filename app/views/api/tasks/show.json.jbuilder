json.task do
  json.partial! "api/tasks/task", task: @task
  # From the top of the tree down to the parent, for the trail above the task's title.
  json.ancestors @task.ancestors, :id, :title, :life_area_id
end
