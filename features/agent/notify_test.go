package agent

import (
	"context"
	"net/http"
	"squad/commons/llm"
	"squad/commons/sqlite"
	"squad/features/threads"
	"testing"
)

const notifyUserStream = `data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call_1","type":"function","function":{"name":"notify_user","arguments":"{\"message\":\"Rain at 3pm\"}"}}]}}]}

data: [DONE]

`

func setupScheduledThread(t *testing.T, responses ...func(w http.ResponseWriter, r *http.Request)) int {
	t.Helper()
	_, threadID := setupThread(t, responses...)

	result, err := sqlite.DB.Exec("INSERT INTO schedules (bot_id, name, prompt, frequency, time_of_day, next_run_at) SELECT bot_id, 'Weather', 'Check the weather', 'daily', '08:00', CURRENT_TIMESTAMP FROM threads WHERE thread_id = ?", threadID)
	if err != nil {
		t.Fatal(err)
	}
	scheduleID, _ := result.LastInsertId()
	if _, err := sqlite.DB.Exec("UPDATE threads SET schedule_id = ? WHERE thread_id = ?", scheduleID, threadID); err != nil {
		t.Fatal(err)
	}

	return threadID
}

func isThreadUnread(t *testing.T, threadID int) bool {
	t.Helper()
	thread, err := threads.GetThread(threadID)
	if err != nil {
		t.Fatal(err)
	}
	return thread.IsUnread
}

func TestScheduledRunWithoutNotifyStaysRead(t *testing.T) {
	threadID := setupScheduledThread(t, sendStream(finalStream))

	if err := runAgent(context.Background(), getPayload(threadID)); err != nil {
		t.Fatal(err)
	}

	if isThreadUnread(t, threadID) {
		t.Fatal("expected a quiet scheduled run to stay out of the Inbox")
	}
}

func TestScheduledRunWithNotifyIsUnread(t *testing.T) {
	threadID := setupScheduledThread(t, sendStream(notifyUserStream), sendStream(finalStream))

	if err := runAgent(context.Background(), getPayload(threadID)); err != nil {
		t.Fatal(err)
	}

	if !isThreadUnread(t, threadID) {
		t.Fatal("expected notify_user to put the run in the Inbox")
	}
	if roles := getRoles(t, threadID); roles != "user,assistant,tool,assistant" {
		t.Fatalf("unexpected messages %s", roles)
	}
}

func TestNormalRunIsUnread(t *testing.T) {
	_, threadID := setupThread(t, sendStream(finalStream))

	if err := runAgent(context.Background(), getPayload(threadID)); err != nil {
		t.Fatal(err)
	}

	if !isThreadUnread(t, threadID) {
		t.Fatal("expected a normal reply to be unread")
	}
}

func TestNotifyUserOfferedOnlyOnUnattendedRuns(t *testing.T) {
	scheduleID := 1
	scheduled := threads.Thread{ScheduleID: &scheduleID}
	firstRun := []threads.Message{{Role: threads.ROLE_USER, Content: "Check the weather"}}
	afterReply := append(firstRun, threads.Message{Role: threads.ROLE_ASSISTANT, Content: "Sunny"}, threads.Message{Role: threads.ROLE_USER, Content: "Thanks"})

	if !isUnattendedRun(scheduled, firstRun) {
		t.Error("expected a schedule's first run to be unattended")
	}
	if isUnattendedRun(scheduled, afterReply) {
		t.Error("expected a reply to make the chat attended")
	}
	if isUnattendedRun(threads.Thread{}, firstRun) {
		t.Error("expected a normal chat to be attended")
	}
}

func TestNotifyUserCountsOnlyInTheCurrentTurn(t *testing.T) {
	notifyCall := []llm.ToolCall{{ID: "call_1", Type: "function", Function: llm.FunctionCall{Name: notifyUserToolName}}}
	messages := []threads.Message{
		{Role: threads.ROLE_USER, Content: "Check the weather"},
		{Role: threads.ROLE_ASSISTANT, ToolCalls: notifyCall},
		{Role: threads.ROLE_TOOL, ToolCallID: "call_1", Content: "Sent."},
		{Role: threads.ROLE_ASSISTANT, Content: "Rain at 3pm"},
		{Role: threads.ROLE_USER, Content: "Thanks"},
		{Role: threads.ROLE_ASSISTANT, Content: "You're welcome"},
	}

	if calledNotifyUserThisTurn(messages) {
		t.Error("expected an earlier turn's notify_user not to count")
	}
	if !calledNotifyUserThisTurn(messages[:4]) {
		t.Error("expected the current turn's notify_user to count")
	}
}
