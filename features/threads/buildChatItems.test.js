import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildChatItems, getToolResultsById } from './buildChatItems.js';

function user(messageId, content) {
  return { messageId, role: 'user', content, toolCalls: [], isCancelled: false };
}

function assistant(messageId, content, toolCalls = []) {
  return { messageId, role: 'assistant', content, toolCalls, isCancelled: false };
}

function tool(messageId, toolCallId) {
  return { messageId, role: 'tool', content: 'result', toolCallId };
}

test('merges tool calls from consecutive steps into one activity item', () => {
  const messages = [
    user(1, 'hi'),
    assistant(2, '', [{ id: 'a' }]),
    tool(3, 'a'),
    assistant(4, '', [{ id: 'b' }]),
    tool(5, 'b'),
    assistant(6, 'done'),
  ];

  const items = buildChatItems(messages, false, '');

  assert.deepEqual(items.map(item => item.key), [1, 'activity-2', 6]);
  assert.deepEqual(items[1].toolCalls.map(toolCall => toolCall.id), ['a', 'b']);
});

test('text with tool calls shows both the text and the activity', () => {
  const items = buildChatItems([user(1, 'hi'), assistant(2, 'Looking', [{ id: 'a' }])], false, '');

  assert.deepEqual(items.map(item => item.key), [1, 2, 'activity-2']);
});

test('hides the last activity while a tool runs and nothing is streaming', () => {
  const messages = [user(1, 'hi'), assistant(2, '', [{ id: 'a' }])];

  assert.deepEqual(buildChatItems(messages, true, '').map(item => item.key), [1]);
  assert.deepEqual(buildChatItems(messages, true, 'Partial').map(item => item.key), [1, 'activity-2']);
});

test('maps tool results by their tool call id', () => {
  const results = getToolResultsById([user(1, 'hi'), tool(2, 'a')]);

  assert.deepEqual(Object.keys(results), ['a']);
  assert.equal(results.a.messageId, 2);
});
