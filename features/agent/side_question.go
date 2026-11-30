package agent

import (
	"encoding/json"
	"fmt"
	"net/http"
	"squad/commons/llm"
	"squad/commons/utils"
	"squad/features/bots"
	"squad/features/threads"
	"strings"
)

type AskSideQuestionRequest struct {
	MessageID int                `json:"messageId"`
	Messages  []SideQuestionTurn `json:"messages"`
}

type SideQuestionTurn struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type SideQuestionReply struct {
	Content string `json:"content"`
}

func HandleAskSideQuestion(w http.ResponseWriter, r *http.Request) {
	threadID, ok := utils.ParsePathID(w, r, "threadId", "INVALID_THREAD_ID", "Invalid chat")
	if !ok {
		return
	}

	var payload AskSideQuestionRequest
	if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
		utils.SendErrorResponse(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request data", nil)
		return
	}

	if len(payload.Messages) == 0 || payload.Messages[len(payload.Messages)-1].Role != threads.ROLE_USER {
		utils.SendErrorResponse(w, http.StatusBadRequest, "EMPTY_MESSAGE", "Message is empty", nil)
		return
	}

	thread, err := threads.GetThread(threadID)
	if err != nil {
		utils.SendErrorResponse(w, http.StatusInternalServerError, "SIDE_QUESTION_FAILED", "Failed to ask", err)
		return
	}

	bot, err := bots.GetBot(thread.BotID)
	if err != nil {
		utils.SendErrorResponse(w, http.StatusInternalServerError, "SIDE_QUESTION_FAILED", "Failed to ask", err)
		return
	}

	gateway, ok := llm.GetGateway(bot.Gateway)
	if !ok {
		utils.SendErrorResponse(w, http.StatusInternalServerError, "SIDE_QUESTION_FAILED", "Failed to ask", fmt.Errorf("gateway %q is not configured", bot.Gateway))
		return
	}

	messages, err := threads.GetAllMessages(threadID)
	if err != nil {
		utils.SendErrorResponse(w, http.StatusInternalServerError, "SIDE_QUESTION_FAILED", "Failed to ask", err)
		return
	}

	history, ok := cutAtTurn(messages, payload.MessageID)
	if !ok {
		utils.SendErrorResponse(w, http.StatusNotFound, "MESSAGE_NOT_FOUND", "Message not found", nil)
		return
	}

	request, err := buildRequest(bot, thread, history)
	if err != nil {
		utils.SendErrorResponse(w, http.StatusInternalServerError, "SIDE_QUESTION_FAILED", "Failed to ask", err)
		return
	}

	for _, turn := range payload.Messages {
		request.Messages = append(request.Messages, llm.Message{Role: turn.Role, Content: turn.Content})
	}

	// Some providers reject tool calls in the history unless tools are defined, so they stay defined but can't be called.
	request.ToolChoice = "none"

	response, err := gateway.Complete(r.Context(), request)
	if err != nil {
		utils.SendErrorResponse(w, http.StatusBadGateway, "SIDE_QUESTION_FAILED", "The bot couldn't answer", err)
		return
	}

	utils.SendJSONResponse(w, http.StatusOK, SideQuestionReply{Content: strings.TrimSpace(response.Content)})
}

// Keeping the whole turn that holds the message means its tool calls always come with their results.
func cutAtTurn(messages []threads.Message, messageID int) ([]threads.Message, bool) {
	for i, message := range messages {
		if message.MessageID != messageID {
			continue
		}
		for j := i + 1; j < len(messages); j++ {
			if messages[j].Role == threads.ROLE_USER {
				return messages[:j], true
			}
		}
		return messages, true
	}
	return nil, false
}
