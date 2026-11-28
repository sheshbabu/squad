package schedules

import (
	"squad/commons/sqlite"
	"squad/commons/testutil"
	"squad/features/threads"
	"testing"
	"time"
)

func TestGetNextRunAt(t *testing.T) {
	location, _ := time.LoadLocation("Asia/Singapore")
	time.Local = location

	// Saturday 14 November 2026, 08:00
	saturdayMorning := time.Date(2026, 11, 14, 8, 0, 0, 0, location)

	cases := []struct {
		name     string
		schedule Schedule
		expected time.Time
	}{
		{"daily later today", Schedule{Frequency: FREQUENCY_DAILY, TimeOfDay: "09:15"}, time.Date(2026, 11, 14, 9, 15, 0, 0, location)},
		{"daily already passed", Schedule{Frequency: FREQUENCY_DAILY, TimeOfDay: "07:30"}, time.Date(2026, 11, 15, 7, 30, 0, 0, location)},
		{"weekdays skip the weekend", Schedule{Frequency: FREQUENCY_WEEKLY, TimeOfDay: "07:30", Weekdays: []int{1, 2, 3, 4, 5}}, time.Date(2026, 11, 16, 7, 30, 0, 0, location)},
		{"same weekday next week", Schedule{Frequency: FREQUENCY_WEEKLY, TimeOfDay: "07:00", Weekdays: []int{6}}, time.Date(2026, 11, 21, 7, 0, 0, 0, location)},
	}

	for _, testCase := range cases {
		next, err := GetNextRunAt(testCase.schedule, saturdayMorning)
		if err != nil || !next.Equal(testCase.expected) {
			t.Errorf("%s: expected %v, got %v (%v)", testCase.name, testCase.expected, next, err)
		}
	}

	if _, err := GetNextRunAt(Schedule{Frequency: FREQUENCY_DAILY, TimeOfDay: "25:00"}, saturdayMorning); err == nil {
		t.Error("expected an invalid time to be rejected")
	}
}

func TestOnceSchedule(t *testing.T) {
	location, _ := time.LoadLocation("Asia/Singapore")
	time.Local = location
	saturdayMorning := time.Date(2026, 11, 14, 8, 0, 0, 0, location)

	once := Schedule{Name: "Flights", Prompt: "Remind me", Frequency: FREQUENCY_ONCE, RunDate: "2027-04-16", TimeOfDay: "15:00", Weekdays: []int{1}, IsEnabled: true}
	prepared, err := PrepareSchedule(once, saturdayMorning)
	if err != nil || !prepared.NextRunAt.Equal(time.Date(2027, 4, 16, 15, 0, 0, 0, location)) || len(prepared.Weekdays) != 0 {
		t.Errorf("expected the run on 16 April with no weekdays, got %v %v (%v)", prepared.NextRunAt, prepared.Weekdays, err)
	}

	once.RunDate = "2026-11-13"
	if _, err := PrepareSchedule(once, saturdayMorning); err == nil {
		t.Error("expected a past time to be rejected")
	}

	once.IsEnabled = false
	if _, err := PrepareSchedule(once, saturdayMorning); err != nil {
		t.Errorf("expected a finished one-time schedule to save while off, got %v", err)
	}
}

func TestFireOnceScheduleTurnsItOff(t *testing.T) {
	testutil.SetupDB(t)
	sqlite.DB.Exec("INSERT INTO bots (name, model) VALUES ('Helper', 'm')")

	created, err := CreateSchedule(Schedule{BotID: 1, Name: "Flights", Prompt: "Remind me", Frequency: FREQUENCY_ONCE, RunDate: "2026-11-13", TimeOfDay: "15:00", IsEnabled: true, NextRunAt: time.Now().Add(-time.Hour)})
	if err != nil {
		t.Fatal(err)
	}

	if err := fireSchedule(created); err != nil {
		t.Fatal(err)
	}

	fired, err := GetSchedule(1, created.ScheduleID)
	if err != nil || fired.IsEnabled || fired.LastRunAt == nil {
		t.Errorf("expected the schedule to stay, turned off with a last run, got %+v (%v)", fired, err)
	}

	runs, _ := threads.GetScheduleThreads(created.ScheduleID)
	if len(runs) != 1 {
		t.Errorf("expected one run linked to the schedule, got %d", len(runs))
	}
}
