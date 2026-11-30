FactoryBot.define do
  factory :task do
    user
    title { Faker::Lorem.sentence }

    # A task scheduled back when its start was still ahead, which has since passed. Saved without validation, since a
    # new start can't be in the past.
    trait :backdated do
      to_create { |task| task.save!(validate: false) }
    end

    # Every Wednesday and Friday at 9am in New York, from the next one on.
    trait :recurring do
      recurrence_rule { "FREQ=WEEKLY;BYDAY=WE,FR" }
      recurrence_time_zone { "America/New_York" }
      starts_at { Time.current.in_time_zone("America/New_York").next_week(:wednesday).change(hour: 9) }
    end
  end
end
