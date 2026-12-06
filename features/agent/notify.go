package agent

import (
	"squad/commons/llm"
	"squad/features/threads"
)

const notifyUserToolName = "notify_user"

const notifyUserPrompt = "You're running unattended. The user only sees this if you call notify_user. If the task asks for a report every time, always call it."

var notifyUserTool = llm.Tool{
	Type: "function",
	Function: llm.ToolFunction{
		Name:        notifyUserToolName,
		Description: "Tell the user this run found something worth their attention. Without this call, the run stays out of their Inbox.",
		Parameters: map[string]any{
			"type": "object",
			"properties": map[string]any{
				"message": map[string]any{"type": "string", "description": "One line with the actionable bit first. Put the details in your reply."},
			},
			"required": []string{"message"},
		},
	},
}

func isUnattendedRun(thread threads.Thread, messages []threads.Message) bool {
	if thread.ScheduleID == nil {
		return false
	}

	userMessageCount := 0
	for _, message := range messages {
		if message.Role == threads.ROLE_USER {
			userMessageCount++
		}
	}
	return userMessageCount == 1
}

func calledNotifyUserThisTurn(messages []threads.Message) bool {
	turnStart := 0
	for i, message := range messages {
		if message.Role == threads.ROLE_USER {
			turnStart = i
		}
	}

	for _, message := range messages[turnStart:] {
		for _, toolCall := range message.ToolCalls {
			if toolCall.Function.Name == notifyUserToolName {
				return true
			}
		}
	}
	return false
}
