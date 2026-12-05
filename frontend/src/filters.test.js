import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFilters, formatCondition } from './filters.js';
const registry = [
  { key:'overdue', aliases:['overdue','просрочено'], type:'bool', operators:['eq','ne'] },
  { key:'project_id', aliases:['project','проект'], type:'project', operators:['eq','ne','empty'] },
  { key:'custom:abc', aliases:['abc'], type:'text', operators:['eq','contains','empty'] },
];
const lookup = { projects:[{id:'p',title:'Дом и быт'}] };
test('shared conditions support shortcuts, quoted names and custom fields', () => {
  const parsed = parseFilters('дела срок:просрочено проект:"Дом и быт" abc:contains:"hello world"', registry, lookup);
  assert.equal(parsed.text, 'дела');
  assert.deepEqual(parsed.conditions, [{field:'overdue',op:'eq',value:true},{field:'project_id',op:'eq',value:'p'},{field:'custom:abc',op:'contains',value:'hello world'}]);
  assert.deepEqual(parsed.errors, []);
  assert.deepEqual(parseFilters(formatCondition(parsed.conditions[2], registry), registry).conditions, [parsed.conditions[2]]);
});
test('unknown and invalid conditions remain local errors', () => {
  const parsed = parseFilters('is:overdue wrong:value overdue:maybe', registry, lookup);
  assert.equal(parsed.conditions.length, 1);
  assert.equal(parsed.errors.length, 2);
});
test('unclosed quotes are errors, even after valid conditions', () => {
  const parsed = parseFilters('is:overdue проект:"Дом и быт', registry, lookup);
  assert.equal(parsed.conditions.length, 1);
  assert.deepEqual(parsed.errors, ['проект:"Дом и быт']);
});
test('condition spans remove only the chosen repeated token', () => {
  const query = 'is:overdue is:overdue abc:contains:"is:overdue"';
  const parsed = parseFilters(query, registry, lookup);
  const {start, end} = parsed.conditionRanges[1];
  const remaining = query.slice(0, start) + query.slice(end);
  assert.deepEqual(parseFilters(remaining, registry, lookup).conditions, [parsed.conditions[0], parsed.conditions[2]]);
});
test('UUID references need not be present in loaded lookup and local dates use owner timezone', () => {
  const fields = [...registry, {key:'start_at', aliases:['start'], type:'datetime', operators:['eq','before','after','empty']}, {key:'custom:range', aliases:['range'], type:'range', operators:['before','after','empty']}];
  const id = 'a4d1361b-2167-46b4-9d4f-e78069fc103d';
  const parsed = parseFilters(`project:${id} start:after:2026-01-15T12:00 range:before:2026-01-15T12:00`, fields, lookup, 'Europe/Moscow');
  assert.deepEqual(parsed.errors, []);
  assert.equal(parsed.conditions[0].value, id);
  assert.equal(parsed.conditions[1].value, '2026-01-15T09:00:00.000Z');
  assert.equal(parsed.conditions[2].value, '2026-01-15T09:00:00.000Z');
});
