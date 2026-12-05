import React, { useEffect, useState } from 'react';
import Dialog from './Dialog.jsx';

export default function TaskPicker({ request, language, onSelect, onClose, exclude = [] }) {
  const ru = language === 'ru';
  const [query, setQuery] = useState(''), [items, setItems] = useState([]), [cursor, setCursor] = useState(null), [error, setError] = useState(''), [loading, setLoading] = useState(false);
  async function load(next, search) {
    setLoading(true); setError('');
    try { const params = new URLSearchParams({ limit: '50', q: search }); if (next) params.set('cursor', next); const data = await request(`/tasks?${params}`); setItems(current => next ? [...current, ...data.items] : data.items); setCursor(data.next_cursor); } catch (e) { setError(e.message); } finally { setLoading(false); }
  }
  useEffect(() => { load(null, ''); }, []);
  return <Dialog wide label={ru ? 'Выбор задачи' : 'Choose task'} onClose={onClose} language={language}><div className="dialog-head"><h2>{ru ? 'Выбор задачи' : 'Choose task'}</h2><button type="button" data-dialog-close aria-label={ru ? 'Закрыть' : 'Close'}>✕</button></div><form onSubmit={e => { e.preventDefault(); load(null, query); }}><label>{ru ? 'Поиск' : 'Search'}<input value={query} onChange={e => setQuery(e.target.value)}/></label><button>{ru ? 'Найти' : 'Search'}</button></form>{error && <p role="alert">{error}</p>}<ul>{items.filter(item => !exclude.includes(item.id)).map(item => <li key={item.id}><button type="button" className="link" onClick={() => onSelect(item)}>{item.title}</button></li>)}</ul>{cursor && <button type="button" disabled={loading} onClick={() => load(cursor, query)}>{ru ? 'Показать ещё' : 'Show more'}</button>}{loading && <p>{ru ? 'Загрузка…' : 'Loading…'}</p>}</Dialog>;
}
