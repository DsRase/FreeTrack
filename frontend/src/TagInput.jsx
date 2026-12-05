import React, { useState } from 'react';

export default function TagInput({ tags, selected, label }) {
  const [values, setValues] = useState(selected);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const matches = tags.filter(tag => !values.includes(tag.id) && tag.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  function add(tag) { if (tag) { setValues([...values, tag.id]); setQuery(''); setActive(0); } }
  return <div className="tag-input"><label>{label}<input value={query} onChange={e => { setQuery(e.target.value); setActive(0); }} onKeyDown={e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(Math.min(active + 1, matches.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive(Math.max(active - 1, 0)); }
    if (e.key === 'Enter') { e.preventDefault(); if (matches.length) add(matches[active]); }
  }}/></label><div>{values.map(id => { const tag = tags.find(item => item.id === id); return <span className="tag-chip" key={id} style={{ borderColor: tag?.color || undefined }}><input type="hidden" name="tags" value={id}/>{tag?.name || id}<button type="button" aria-label={`× ${tag?.name || id}`} onClick={() => setValues(values.filter(value => value !== id))}>×</button></span>; })}</div>{query && matches.length > 0 && <div role="listbox">{matches.map((tag, index) => <button type="button" role="option" aria-selected={index === active} key={tag.id} onClick={() => add(tag)}>{tag.name}</button>)}</div>}</div>;
}
