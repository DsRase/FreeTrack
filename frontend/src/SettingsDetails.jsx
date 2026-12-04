import React, { useEffect, useState } from 'react';
import './SettingsDetails.css';

const messages = {
  ru: {
    themes: 'Пользовательские темы', tokens: 'Токены интеграций', types: 'Типы', priorities: 'Приоритеты', tags: 'Теги',
    name: 'Название', save: 'Сохранить', add: 'Добавить', edit: 'Изменить', delete: 'Удалить', cancel: 'Отмена',
    background: 'Фон', surface: 'Поверхность', text: 'Текст', accent: 'Акцент', preview: 'Предпросмотр', sample: 'Пример текста и кнопки',
    newTheme: 'Новая тема', editTheme: 'Изменение темы', scope: 'Права', read: 'Чтение', write: 'Чтение и запись', expires: 'Истекает',
    createToken: 'Создать токен', secret: 'Скопируйте токен сейчас: он больше не будет показан.', dismiss: 'Скрыть токен', revoke: 'Отозвать',
    confirmRevoke: 'Отозвать этот токен?', confirmTheme: 'Удалить эту тему?', confirmRemove: 'Удалить значение? Его использование в задачах и шаблонах будет снято.',
    replace: 'Заменить тип на', deleteType: 'Удалить тип и заменить', lastType: 'Для удаления добавьте другой тип.', default: 'По умолчанию', makeDefault: 'Сделать типом по умолчанию',
    position: 'Порядок (меньше — выше)', empty: 'Пока нет записей', loading: 'Загрузка…', error: 'Не удалось выполнить действие', retry: 'Повторить',
    contrast: 'Контраст текста с фоном и поверхностью должен быть не менее 4,5:1.', expirationError: 'Укажите дату в будущем.',
    current: 'Выбранная тема', network: 'Проверьте соединение и повторите попытку.'
  },
  en: {
    themes: 'Custom themes', tokens: 'Integration tokens', types: 'Types', priorities: 'Priorities', tags: 'Tags',
    name: 'Name', save: 'Save', add: 'Add', edit: 'Edit', delete: 'Delete', cancel: 'Cancel',
    background: 'Background', surface: 'Surface', text: 'Text', accent: 'Accent', preview: 'Preview', sample: 'Sample text and button',
    newTheme: 'New theme', editTheme: 'Edit theme', scope: 'Permissions', read: 'Read', write: 'Read and write', expires: 'Expires',
    createToken: 'Create token', secret: 'Copy the token now: it will not be shown again.', dismiss: 'Hide token', revoke: 'Revoke',
    confirmRevoke: 'Revoke this token?', confirmTheme: 'Delete this theme?', confirmRemove: 'Delete this value? It will be removed from tasks and templates.',
    replace: 'Replace type with', deleteType: 'Delete and replace type', lastType: 'Add another type before deleting this one.', default: 'Default', makeDefault: 'Make default type',
    position: 'Order (lower comes first)', empty: 'No entries yet', loading: 'Loading…', error: 'Could not complete the action', retry: 'Retry',
    contrast: 'Text contrast against the background and surface must be at least 4.5:1.', expirationError: 'Choose a future date.',
    current: 'Selected theme', network: 'Check your connection and try again.'
  }
};

const blankTheme = { name: '', background: '#ffffff', surface: '#f5f5f5', text: '#111111', accent: '#315fbd' };
const json = (method, body) => ({ method, body: JSON.stringify(body) });

export default function SettingsDetails({ request, language, theme, onChanged }) {
  const t = messages[language] || messages.ru;
  const [themes, setThemes] = useState([]);
  const [tokens, setTokens] = useState([]);
  const [taxonomy, setTaxonomy] = useState([]);
  const [themeForm, setThemeForm] = useState(blankTheme);
  const [tokenForm, setTokenForm] = useState({ name: '', scope: 'read', expires_at: '' });
  const [secret, setSecret] = useState('');
  const [forms, setForms] = useState({ type: '', priority: '', tag: '' });
  const [editing, setEditing] = useState(null);
  const [replacement, setReplacement] = useState('');
  const [removingType, setRemovingType] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  async function load() {
    const [themeData, tokenData, taxonomyData] = await Promise.all([
      request('/themes'), request('/auth/tokens'), request('/taxonomy')
    ]);
    setThemes(themeData);
    setTokens(tokenData);
    setTaxonomy(taxonomyData.items);
  }

  useEffect(() => {
    load().catch(e => setError(e.message || t.network)).finally(() => setLoading(false));
  }, []);

  async function run(action, notify = false) {
    setBusy(true);
    setError('');
    try {
      await action();
      await load();
      if (notify) onChanged?.();
    } catch (e) {
      setError(e.message === 'Text contrast must be at least 4.5:1' ? t.contrast : e.message || t.network);
    } finally {
      setBusy(false);
    }
  }

  async function saveTheme(event) {
    event.preventDefault();
    const { id, ...body } = themeForm;
    await run(async () => {
      await request(id ? `/themes/${id}` : '/themes', json(id ? 'PUT' : 'POST', body));
      setThemeForm(blankTheme);
    }, true);
  }

  async function createToken(event) {
    event.preventDefault();
    const expires = new Date(tokenForm.expires_at);
    if (!Number.isFinite(expires.getTime()) || expires <= new Date()) {
      setError(t.expirationError);
      return;
    }
    await run(async () => {
      const created = await request('/auth/tokens', json('POST', { ...tokenForm, expires_at: expires.toISOString() }));
      setSecret(created.token);
      setTokenForm({ name: '', scope: 'read', expires_at: '' });
    });
  }

  async function saveItem(event, kind) {
    event.preventDefault();
    const item = editing?.kind === kind ? editing : null;
    const body = item ? { kind, name: item.name, position: Number(item.position), is_default: item.is_default } : {
      kind, name: forms[kind], position: kind === 'priority' ? Math.max(0, ...taxonomy.filter(x => x.kind === kind).map(x => x.position)) + 1 : 0, is_default: false
    };
    await run(async () => {
      await request(item ? `/taxonomy/${item.id}` : '/taxonomy', json(item ? 'PATCH' : 'POST', body));
      setEditing(null);
      setForms({ ...forms, [kind]: '' });
    }, true);
  }

  async function deleteItem(item) {
    if (item.kind === 'type') {
      setRemovingType(item);
      setReplacement('');
      return;
    }
    if (!window.confirm(t.confirmRemove)) return;
    await run(() => request(`/taxonomy/${item.id}?confirm=true`, { method: 'DELETE' }), true);
  }

  return <div className="settings-details">
    {error && <div role="alert" className="settings-details-error">{t.error}: {error} <button type="button" onClick={() => run(() => load())}>{t.retry}</button></div>}
    {loading ? <p>{t.loading}</p> : <>
      <section className="panel settings-details-section">
        <h2>{t.themes}</h2>
        <ul className="settings-details-list">{themes.map(item => <li key={item.id}>
          <span>{item.name}{theme === item.id ? ` (${t.current})` : ''}</span>
          <button type="button" disabled={busy} onClick={() => setThemeForm(item)}>{t.edit}</button>
          <button type="button" disabled={busy} onClick={() => { if (window.confirm(t.confirmTheme)) run(() => request(`/themes/${item.id}`, { method: 'DELETE' }), true); }}>{t.delete}</button>
        </li>)}</ul>
        <form onSubmit={saveTheme} className="settings-details-form">
          <h3>{themeForm.id ? t.editTheme : t.newTheme}</h3>
          <label>{t.name}<input required maxLength={100} value={themeForm.name} onChange={e => setThemeForm({ ...themeForm, name: e.target.value })}/></label>
          <div className="settings-details-colors">{['background', 'surface', 'text', 'accent'].map(key => <label key={key}>{t[key]}<input type="color" value={themeForm[key]} onChange={e => setThemeForm({ ...themeForm, [key]: e.target.value })}/></label>)}</div>
          <div className="settings-details-preview" style={{ background: themeForm.background, color: themeForm.text }}><strong>{t.preview}</strong><div style={{ background: themeForm.surface, color: themeForm.text }}>{t.sample} <span style={{ borderColor: themeForm.accent }}>{t.save}</span></div></div>
          <div><button className="primary" disabled={busy}>{t.save}</button>{themeForm.id && <button type="button" onClick={() => setThemeForm(blankTheme)}>{t.cancel}</button>}</div>
        </form>
      </section>
      <section className="panel settings-details-section">
        <h2>{t.tokens}</h2>
        {secret && <div className="settings-details-secret" role="status"><p>{t.secret}</p><code>{secret}</code><button type="button" onClick={() => setSecret('')}>{t.dismiss}</button></div>}
        <ul className="settings-details-list">{tokens.map(item => <li key={item.id}><span>{item.name} · {t[item.scope]} · {new Date(item.expires_at).toLocaleString(language === 'en' ? 'en-GB' : 'ru-RU')}</span><button type="button" disabled={busy} onClick={() => { if (window.confirm(t.confirmRevoke)) run(() => request(`/auth/tokens/${item.id}`, { method: 'DELETE' })); }}>{t.revoke}</button></li>)}</ul>
        <form onSubmit={createToken} className="settings-details-form">
          <label>{t.name}<input required maxLength={100} value={tokenForm.name} onChange={e => setTokenForm({ ...tokenForm, name: e.target.value })}/></label>
          <label>{t.scope}<select value={tokenForm.scope} onChange={e => setTokenForm({ ...tokenForm, scope: e.target.value })}><option value="read">{t.read}</option><option value="write">{t.write}</option></select></label>
          <label>{t.expires}<input type="datetime-local" required value={tokenForm.expires_at} onChange={e => setTokenForm({ ...tokenForm, expires_at: e.target.value })}/></label>
          <button className="primary" disabled={busy}>{t.createToken}</button>
        </form>
      </section>
      {['type', 'priority', 'tag'].map(kind => <section key={kind} className="panel settings-details-section">
        <h2>{t[{ type: 'types', priority: 'priorities', tag: 'tags' }[kind]]}</h2>
        <ul className="settings-details-list">{taxonomy.filter(x => x.kind === kind).sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)).map(item => <li key={item.id}>
          <span>{item.name}{item.is_default ? ` (${t.default})` : ''}{kind === 'priority' ? ` · ${item.position}` : ''}</span>
          {kind === 'type' && !item.is_default && <button type="button" disabled={busy} onClick={() => run(() => request(`/taxonomy/${item.id}`, json('PATCH', { kind, name: item.name, position: item.position, is_default: true })), true)}>{t.makeDefault}</button>}
          <button type="button" disabled={busy} onClick={() => setEditing({ ...item })}>{t.edit}</button>
          <button type="button" disabled={busy} onClick={() => deleteItem(item)}>{t.delete}</button>
        </li>)}</ul>
        {kind === 'type' && removingType && <div className="settings-details-replacement"><strong>{removingType.name}</strong>{taxonomy.filter(x => x.kind === 'type' && x.id !== removingType.id).length ? <><label>{t.replace}<select value={replacement} onChange={e => setReplacement(e.target.value)}><option value="">—</option>{taxonomy.filter(x => x.kind === 'type' && x.id !== removingType.id).map(x => <option value={x.id} key={x.id}>{x.name}</option>)}</select></label><button type="button" disabled={!replacement || busy} onClick={() => run(async () => { await request(`/taxonomy/${removingType.id}?replacement_id=${encodeURIComponent(replacement)}`, { method: 'DELETE' }); setRemovingType(null); }, true)}>{t.deleteType}</button></> : <p>{t.lastType}</p>}<button type="button" onClick={() => setRemovingType(null)}>{t.cancel}</button></div>}
        <form onSubmit={e => saveItem(e, kind)} className="settings-details-form">
          <label>{t.name}<input required maxLength={200} value={editing?.kind === kind ? editing.name : forms[kind]} onChange={e => editing?.kind === kind ? setEditing({ ...editing, name: e.target.value }) : setForms({ ...forms, [kind]: e.target.value })}/></label>
          {kind === 'priority' && editing?.kind === kind && <label>{t.position}<input type="number" required value={editing.position} onChange={e => setEditing({ ...editing, position: e.target.value })}/></label>}
          <div><button className="primary" disabled={busy}>{editing?.kind === kind ? t.save : t.add}</button>{editing?.kind === kind && <button type="button" onClick={() => setEditing(null)}>{t.cancel}</button>}</div>
        </form>
      </section>)}
    </>}
  </div>;
}
