import React, { useState } from 'react';
import Dialog from './Dialog.jsx';

import { formatCondition, names } from './filters.js';
const OPS = ['eq', 'ne', 'contains', 'empty', 'before', 'after'];
export function Filters({query, setQuery, registry, parsed, language, lookup}) {
  const [dialog, setDialog] = useState('');
  const [fieldKey, setFieldKey] = useState('');
  const [op, setOp] = useState('');
  const [value, setValue] = useState('');
  const ru = language === 'ru', field = registry.find(item => item.key === fieldKey) || registry[0];
  const choices = field && names[field.type] ? lookup[names[field.type]] || [] : [];
  const selectedOp = field?.operators.includes(op) ? op : field?.operators[0];
  function add() {
    if (!field) return;
    const entry = formatCondition({field:field.key, op:selectedOp, value: selectedOp === 'empty' ? '' : value}, registry);
    setQuery([query, entry].filter(Boolean).join(' ')); setValue('');
  }
  return <div className="filters"><label className="search"><span aria-hidden="true">⌕</span><input aria-label={ru ? 'Поиск' : 'Search'} placeholder={ru ? 'Поиск' : 'Search'} value={query} onChange={e => setQuery(e.target.value)} /></label><button type="button" onClick={() => setDialog('filters')}>{ru ? 'Фильтры' : 'Filters'}</button><button type="button" aria-label={ru ? 'Справка по поиску' : 'Search help'} onClick={() => setDialog('help')}>?</button>
    {parsed.errors.length > 0 && <span role="alert">{ru ? 'Ошибка фильтра' : 'Invalid filter'}: {parsed.errors.join(', ')}</span>}
    {dialog && <Dialog label={dialog === 'help' ? (ru ? 'Справка по поиску' : 'Search help') : (ru ? 'Фильтры' : 'Filters')} language={language} wide onClose={() => setDialog('')}><button type="button" data-dialog-close aria-label={ru ? 'Закрыть' : 'Close'}>×</button>{dialog === 'help' ? <><p>{ru ? 'Введите текст или поле:значение. Составные значения заключайте в кавычки. Ошибочные условия показаны рядом с поиском.' : 'Enter text or field:value. Quote values containing spaces. Invalid conditions are shown next to search.'}</p><p>is:overdue · срок:просрочено · title:"example task"</p>{registry.map(item => <p key={item.key}>{item.labels?.[language] || item.label}: {(item.aliases || []).join(', ')} — {item.operators.join(', ')}</p>)}</> : <><div>{parsed.conditions.map((condition, index) => <p key={index}>{formatCondition(condition, registry)} <button type="button" onClick={() => { const range = parsed.conditionRanges[index]; if (range) setQuery((query.slice(0, range.start) + query.slice(range.end)).trim()); }}>×</button></p>)}</div><label>{ru ? 'Поле' : 'Field'} <select value={field?.key || ''} onChange={e => { setFieldKey(e.target.value); setOp(registry.find(item => item.key === e.target.value)?.operators[0] || ''); setValue(''); }}>{registry.map(item => <option key={item.key} value={item.key}>{item.labels?.[language] || item.label}</option>)}</select></label><label>{ru ? 'Оператор' : 'Operator'} <select value={selectedOp || ''} onChange={e => setOp(e.target.value)}>{(field?.operators || OPS).map(item => <option key={item} value={item}>{item}</option>)}</select></label>{selectedOp !== 'empty' && <label>{ru ? 'Значение' : 'Value'} {field?.type === 'bool' ? <select value={value} onChange={e => setValue(e.target.value)}><option value="">—</option><option value="true">{ru ? 'Да' : 'Yes'}</option><option value="false">{ru ? 'Нет' : 'No'}</option></select> : choices.length || field?.type === 'status' ? <select value={value} onChange={e => setValue(e.target.value)}><option value="">—</option>{field?.type === 'status' ? ['todo','in_progress','done','skipped'].map(x => <option key={x}>{x}</option>) : choices.map(x => <option key={x.id} value={x.id}>{x.title || x.name}</option>)}</select> : <input value={value} onChange={e => setValue(e.target.value)} placeholder={['datetime','range'].includes(field?.type) ? '2026-01-01T12:00' : ''} />}</label>}<button type="button" onClick={add} disabled={selectedOp !== 'empty' && !value}>{ru ? 'Добавить' : 'Add'}</button></>}</Dialog>}
  </div>;
}
