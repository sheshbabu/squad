// Each agent step is its own assistant message, so tool calls from consecutive steps are merged into one activity line.
export function buildChatItems(messages, isWorking, partialText) {
  const chatItems = [];
  for (const message of messages) {
    if (message.role === "tool") {
      continue;
    }

    const hasText = message.role === "user" || message.content !== "" || message.isCancelled;
    if (hasText) {
      chatItems.push({ key: message.messageId, message: message });
    }

    if (message.role === "assistant" && message.toolCalls.length > 0) {
      const lastItem = chatItems[chatItems.length - 1];
      if (lastItem !== undefined && lastItem.toolCalls !== undefined) {
        lastItem.toolCalls.push(...message.toolCalls);
      } else {
        chatItems.push({ key: `activity-${message.messageId}`, toolCalls: [...message.toolCalls] });
      }
    }
  }

  if (isWorking && partialText === "" && chatItems.length > 0 && chatItems[chatItems.length - 1].toolCalls !== undefined) {
    chatItems.pop();
  }

  return chatItems;
}

export function getToolResultsById(messages) {
  const toolResultsById = {};
  for (const message of messages) {
    if (message.role === "tool") {
      toolResultsById[message.toolCallId] = message;
    }
  }
  return toolResultsById;
}
