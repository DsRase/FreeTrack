import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarSegments } from './calendarSegments.js';
const task = (id, start, end) => ({id, start_at:`2026-01-01T${start}:00Z`, end_at:`2026-01-01T${end}:00Z`});
test('only overlapping portions form a group; touching edges do not overlap', () => {
  const tasks = [task('a','09:00','11:00'),task('b','10:00','12:00'),task('c','10:30','11:00'),task('d','12:00','13:00')];
  const segments = calendarSegments(tasks, Date.parse('2026-01-01T00:00:00Z'), Date.parse('2026-01-02T00:00:00Z'));
  assert.deepEqual(segments.map(segment => segment.tasks.map(item => item.id)), [['a'],['a','b'],['a','b','c'],['b'],['d']]);
});
