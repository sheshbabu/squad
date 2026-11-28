package tools

import (
	"context"
	"fmt"
	"maps"
	"squad/features/bots"
	"squad/features/schedules"
	"strings"
	"time"
)

var weekdayNames = []string{"sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"}

type scheduleArguments struct {
	ScheduleID int       `json:"scheduleId"`
	Name       *string   `json:"name"`
	Prompt     *string   `json:"prompt"`
	Frequency  *string   `json:"frequency"`
	Time       *string   `json:"time"`
	Date       *string   `json:"date"`
	Weekdays   *[]string `json:"weekdays"`
	IsEnabled  *bool     `json:"isEnabled"`
}

func registerScheduleTools() {
	scheduleProperties := map[string]any{
		"name":      stringProperty("A short name, shown in the schedule list and as the title of each run's chat."),
		"prompt":    stringProperty("The task. At run time it is sent to you as the first message of a new chat that can't see this one, so include everything needed, like \"Remind the user to book flights for the June school holidays, which start on 30 May.\""),
		"frequency": enumProperty("once runs on one date and then turns itself off. daily and weekly repeat.", schedules.FREQUENCY_ONCE, schedules.FREQUENCY_DAILY, schedules.FREQUENCY_WEEKLY),
		"time":      stringProperty("Time of day in the user's local time, like 07:30."),
		"date":      stringProperty("For once: the date in the user's local time, like 2027-05-01."),
		"weekdays":  map[string]any{"type": "array", "description": "For weekly: the days it runs on.", "items": map[string]any{"type": "string", "enum": weekdayNames}},
	}

	register("schedules", Tool{
		Name:        "list_schedules",
		Description: "List this bot's schedules with their ids, tasks and next runs.",
		Parameters:  objectSchema(map[string]any{}),
		Run:         runListSchedules,
	})

	register("schedules", Tool{
		Name:        "create_schedule",
		Description: "Schedule a task to run later, once or on repeat, such as a reminder the user asks for. Each run starts a new chat that lands in the user's Inbox.",
		Parameters:  objectSchema(scheduleProperties, "name", "prompt", "frequency", "time"),
		Run:         runCreateSchedule,
	})

	updateProperties := map[string]any{
		"scheduleId": integerProperty("The id from list_schedules."),
		"isEnabled":  map[string]any{"type": "boolean", "description": "false pauses the schedule, true resumes it."},
	}
	maps.Copy(updateProperties, scheduleProperties)

	register("schedules", Tool{
		Name:        "update_schedule",
		Description: "Change a schedule. Only the fields given change.",
		Parameters:  objectSchema(updateProperties, "scheduleId"),
		Run:         runUpdateSchedule,
	})

	register("schedules", Tool{
		Name:        "delete_schedule",
		Description: "Delete a schedule. Its past runs stay as chats.",
		Parameters: objectSchema(map[string]any{
			"scheduleId": integerProperty("The id from list_schedules."),
		}, "scheduleId"),
		Run: runDeleteSchedule,
	})
}

func runListSchedules(ctx context.Context, bot bots.Bot, arguments string) (string, error) {
	botSchedules, err := schedules.GetSchedules(bot.BotID)
	if err != nil {
		return "", err
	}

	if len(botSchedules) == 0 {
		return "No schedules yet.", nil
	}

	lines := []string{}
	for _, schedule := range botSchedules {
		lines = append(lines, fmt.Sprintf("Schedule %d \"%s\": %s\nTask: %s", schedule.ScheduleID, schedule.Name, describeSchedule(schedule), schedule.Prompt))
	}
	return strings.Join(lines, "\n\n"), nil
}

func runCreateSchedule(ctx context.Context, bot bots.Bot, arguments string) (string, error) {
	schedule := schedules.Schedule{BotID: bot.BotID, IsEnabled: true}
	schedule, err := applyScheduleArguments(schedule, arguments)
	if err != nil {
		return "", err
	}

	created, err := schedules.CreateSchedule(schedule)
	if err != nil {
		return "", err
	}

	return fmt.Sprintf("Created schedule %d. %s", created.ScheduleID, describeSchedule(created)), nil
}

func runUpdateSchedule(ctx context.Context, bot bots.Bot, arguments string) (string, error) {
	var args scheduleArguments
	if err := parseArguments(arguments, &args); err != nil {
		return "", err
	}

	schedule, err := schedules.GetSchedule(bot.BotID, args.ScheduleID)
	if err != nil {
		return "", fmt.Errorf("schedule %d was not found", args.ScheduleID)
	}

	schedule, err = applyScheduleArguments(schedule, arguments)
	if err != nil {
		return "", err
	}

	updated, err := schedules.UpdateSchedule(schedule)
	if err != nil {
		return "", err
	}

	return fmt.Sprintf("Updated schedule %d. %s", updated.ScheduleID, describeSchedule(updated)), nil
}

func runDeleteSchedule(ctx context.Context, bot bots.Bot, arguments string) (string, error) {
	var args scheduleArguments
	if err := parseArguments(arguments, &args); err != nil {
		return "", err
	}

	if err := schedules.DeleteSchedule(bot.BotID, args.ScheduleID); err != nil {
		return "", fmt.Errorf("schedule %d was not found", args.ScheduleID)
	}

	return fmt.Sprintf("Deleted schedule %d.", args.ScheduleID), nil
}

func applyScheduleArguments(schedule schedules.Schedule, arguments string) (schedules.Schedule, error) {
	var args scheduleArguments
	if err := parseArguments(arguments, &args); err != nil {
		return schedule, err
	}

	if args.Name != nil {
		schedule.Name = *args.Name
	}
	if args.Prompt != nil {
		schedule.Prompt = *args.Prompt
	}
	if args.Frequency != nil {
		schedule.Frequency = *args.Frequency
	}
	if args.Time != nil {
		schedule.TimeOfDay = *args.Time
	}
	if args.Date != nil {
		schedule.RunDate = *args.Date
	}
	if args.IsEnabled != nil {
		schedule.IsEnabled = *args.IsEnabled
	}
	if args.Weekdays != nil {
		weekdays, err := parseWeekdayNames(*args.Weekdays)
		if err != nil {
			return schedule, err
		}
		schedule.Weekdays = weekdays
	}

	return schedules.PrepareSchedule(schedule, time.Now())
}

func parseWeekdayNames(names []string) ([]int, error) {
	weekdays := []int{}
	for _, name := range names {
		found := false
		for index, weekdayName := range weekdayNames {
			if strings.EqualFold(name, weekdayName) {
				weekdays = append(weekdays, index)
				found = true
			}
		}
		if !found {
			return nil, fmt.Errorf("unknown weekday %q, use one of: %s", name, strings.Join(weekdayNames, ", "))
		}
	}
	return weekdays, nil
}

// describeSchedule spells out the run date with its weekday, so the bot can catch its own date mistakes before confirming.
func describeSchedule(schedule schedules.Schedule) string {
	nextRun := schedule.NextRunAt.In(time.Local).Format("Monday, 2 January 2006 at 15:04")

	if !schedule.IsEnabled {
		return "It is turned off."
	}

	switch schedule.Frequency {
	case schedules.FREQUENCY_ONCE:
		return fmt.Sprintf("It runs once on %s.", nextRun)
	case schedules.FREQUENCY_WEEKLY:
		days := []string{}
		for _, weekday := range schedule.Weekdays {
			days = append(days, weekdayNames[weekday])
		}
		return fmt.Sprintf("It runs every %s at %s, next on %s.", strings.Join(days, ", "), schedule.TimeOfDay, nextRun)
	default:
		return fmt.Sprintf("It runs daily at %s, next on %s.", schedule.TimeOfDay, nextRun)
	}
}
