import React, { useEffect, useState } from 'react';

function useReferences(request) {
  const [references, setReferences] = useState({ task: [], project: [] });
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    async function all(path) {
      const items = []; let offset = 0;
      for (;;) {
        const page = await request(`/${path}?limit=200&offset=${offset}`);
        items.push(...page.items); offset += page.items.length;
        if (!page.items.length || offset >= page.total) return items;
      }
    }
    Promise.all([all('tasks'), all('projects')]).then(([task, project]) => { if (active) setReferences({ task, project }); }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [request]);
  return [references, error];
}


export function CustomFieldEditor({ request, language }) {
  const [references, referenceError] = useReferences(request);
  const [fields, setFields] = useState([]), [form, setForm] = useState({ name: '', kind: 'text', options: '', allowed_ids: [] }), [error, setError] = useState('');
  const load = () => request('/custom-fields').then(data => setFields(data.items));
  useEffect(() => { load().catch(e => setError(e.message)); }, []);
  async function save(e) {
    e.preventDefault(); setError('');
    try {
      const { id, ...body } = form;
      const affected = references.task.filter(task => Object.hasOwn(task.custom_values || {}, id)).length;
      if (id && affected && !window.confirm(language === 'ru' ? `Поле используется в ${affected} карточках. Изменить определение?` : `This field is used by ${affected} tasks. Change its definition?`)) return;
      body.options = ['select', 'multi_select'].includes(body.kind) ? body.options.split('\n').map(x => x.trim()).filter(Boolean) : [];
      await request(id ? `/custom-fields/${id}` : '/custom-fields', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(body) });
      setForm({ name: '', kind: 'text', options: '', allowed_ids: [] }); await load();
    } catch (e) { setError(e.message); }
  }
  return <section><h2>{language === 'ru' ? 'Пользовательские поля' : 'Custom fields'}</h2>{(error || referenceError) && <p role="alert">{error || referenceError}</p>}
    <ul>{fields.map(field => <li key={field.id}>{field.name} <button type="button" onClick={() => setForm({ ...field, options: field.options.join('\n') })}>✎</button> <button type="button" onClick={async () => { if (window.confirm(language === 'ru' ? `Удалить поле и значения в ${references.task.filter(task => Object.hasOwn(task.custom_values || {}, field.id)).length} карточках?` : `Delete this field and its values in ${references.task.filter(task => Object.hasOwn(task.custom_values || {}, field.id)).length} tasks?`)) { try { await request(`/custom-fields/${field.id}?confirm=true`, { method: 'DELETE' }); await load(); } catch (e) { setError(e.message); } } }}>×</button></li>)}</ul>
    <form onSubmit={save}><label>{language === 'ru' ? 'Название' : 'Name'}<input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}/></label><label>Type<select value={form.kind} disabled={!!form.id} onChange={e => setForm({ ...form, kind: e.target.value, allowed_ids: [] })}>{['text', 'select', 'multi_select', 'date', 'task', 'project', 'range'].map(kind => <option key={kind}>{kind}</option>)}</select></label>{['select', 'multi_select'].includes(form.kind) && <label>{language === 'ru' ? 'Варианты (по одному на строку)' : 'Options (one per line)'}<textarea value={form.options} onChange={e => setForm({ ...form, options: e.target.value })}/></label>}{['task', 'project'].includes(form.kind) && <label>{language === 'ru' ? 'Допустимые ссылки (пусто — все)' : 'Allowed references (empty means all)'}<select multiple value={form.allowed_ids} onChange={e => setForm({ ...form, allowed_ids: [...e.target.selectedOptions].map(option => option.value) })}>{references[form.kind].map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>}<button>{language === 'ru' ? 'Сохранить' : 'Save'}</button>{form.id && <button type="button" onClick={() => setForm({ name: '', kind: 'text', options: '', allowed_ids: [] })}>×</button>}</form></section>;
}

function FieldValue({ field, value, references, localInput, timezone }) {
  const [selected, setSelected] = useState(value || (field.kind === 'multi_select' ? [] : ''));
  const choices = ['select', 'multi_select'].includes(field.kind) ? field.options.map(x => ({ id: x, title: x })) : (references[field.kind] || []).filter(x => !field.allowed_ids.length || field.allowed_ids.includes(x.id));
  const existing = (Array.isArray(selected) ? selected : [selected]).filter(x => x && !choices.some(item => item.id === x));
  return <label>{field.name}{field.kind === 'text' ? <input name={`custom:${field.id}`} defaultValue={value || ''}/> : field.kind === 'date' ? <input type="date" name={`custom:${field.id}`} defaultValue={value || ''}/> : field.kind === 'range' ? <span><input type="datetime-local" name={`custom-start:${field.id}`} defaultValue={localInput(value?.start, timezone)}/><input type="datetime-local" name={`custom-end:${field.id}`} defaultValue={localInput(value?.end, timezone)}/></span> : <select name={`custom:${field.id}`} multiple={field.kind === 'multi_select'} value={selected} onChange={e => setSelected(field.kind === 'multi_select' ? [...e.target.selectedOptions].map(option => option.value) : e.target.value)}>{field.kind !== 'multi_select' && <option value="">—</option>}{existing.map(id => <option key={id} value={id}>{id} (недоступно / unavailable)</option>)}{choices.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select>}</label>;
}
export function CustomValues({ fields, values = {}, request, localInput, timezone, language }) {
  const [references, error] = useReferences(request);
  const [attached, setAttached] = useState(Object.keys(values));
  const [choice, setChoice] = useState('');
  const available = fields.filter(field => !attached.includes(field.id));
  return <>{error && <p role="alert">{error}</p>}{fields.filter(field => attached.includes(field.id)).map(field => <React.Fragment key={field.id}><input type="hidden" name={`custom-attached:${field.id}`} value="1"/><FieldValue field={field} value={values[field.id]} references={references} localInput={localInput} timezone={timezone}/></React.Fragment>)}{available.length > 0 && <div><label>{language === 'en' ? 'Custom field' : 'Пользовательское поле'}<select value={choice} onChange={e => setChoice(e.target.value)}><option value="">—</option>{available.map(field => <option key={field.id} value={field.id}>{field.name}</option>)}</select></label><button type="button" disabled={!choice} onClick={() => { setAttached([...attached, choice]); setChoice(''); }}>{language === 'en' ? 'Add field' : 'Добавить поле'}</button></div>}</>;
}
