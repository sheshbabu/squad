import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getRunningLabel, getDoneLabel, getSummaryLabel, getToolGroup } from './toolLabels.js';

function toolCall(name, args) {
  return { function: { name, arguments: JSON.stringify(args) } };
}

test('running labels describe the call', () => {
  assert.equal(getRunningLabel(toolCall('hackernews_search', { query: 'rust' })), 'Searching Hacker News for "rust"');
  assert.equal(getRunningLabel(toolCall('web_fetch', { url: 'https://www.nytimes.com/a/b' })), 'Reading www.nytimes.com');
  assert.equal(getRunningLabel(toolCall('read_file', { name: 'meal-plan.md' })), 'Reading meal-plan.md');
});

test('unknown tools and broken arguments still get a label', () => {
  assert.equal(getRunningLabel(toolCall('new_tool', {})), 'Using new tool');
  assert.equal(getRunningLabel({ function: { name: 'web_fetch', arguments: '{' } }), 'Reading a page');
});

test('done labels split the action from its detail', () => {
  assert.deepEqual(getDoneLabel(toolCall('web_search', { query: 'gold rate' })), { label: 'Searched the web', detail: 'gold rate' });
  assert.deepEqual(getDoneLabel(toolCall('list_files', {})), { label: 'Listed files', detail: '' });
  assert.deepEqual(getDoneLabel(toolCall('new_tool', {})), { label: 'Used new tool', detail: '' });
});

test('done labels name the connection when the bot has several', () => {
  assert.deepEqual(getDoneLabel(toolCall('calendar_list_events', { from: '2026-11-22', to: '2026-12-22', connection: 'Work' })), { label: 'Checked the calendar: Work', detail: '2026-11-22 to 2026-12-22' });
  assert.deepEqual(getDoneLabel(toolCall('zen_list_tags', { connection: 'Home' })), { label: 'Checked Zen tags: Home', detail: '' });
});

test('summaries count the calls', () => {
  assert.equal(getSummaryLabel([toolCall('read_file', { name: 'a.md' })]), 'Used a tool');
  assert.equal(getSummaryLabel([toolCall('read_file', { name: 'a.md' }), toolCall('read_file', { name: 'b.md' })]), 'Used 2 tools');
});

test('tools map to their group for the icon', () => {
  assert.equal(getToolGroup(toolCall('reddit_search', { query: 'x' })), 'reddit');
  assert.equal(getToolGroup(toolCall('new_tool', {})), '');
});
