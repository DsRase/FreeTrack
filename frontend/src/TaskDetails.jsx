import React, { useEffect, useState } from 'react';
import './TaskDetails.css';

const messages = {
  ru: {
    attachments: 'Изображения', upload: 'Загрузить изображение', uploading: 'Загрузка…',
    emptyImages: 'Изображений пока нет', download: 'Скачать', remove: 'Удалить',
    links: 'Связи задач', emptyLinks: 'Связей пока нет', search: 'Поиск задачи',
    searchButton: 'Найти', choose: 'Выберите задачу', kind: 'Тип связи', add: 'Добавить связь',
    parent: 'Родитель для', child: 'Дочерняя задача для', blocks: 'Блокирует',
    blockedBy: 'Заблокирована задачей', duplicate: 'Дубликат', related: 'Связана с',
    loading: 'Загрузка…', error: 'Ошибка', uploaded: 'Изображение загружено',
    deletedImage: 'Изображение удалено', addedLink: 'Связь добавлена', deletedLink: 'Связь удалена',
    noResults: 'Задачи не найдены', confirmImage: 'Удалить изображение?', confirmLink: 'Удалить связь?',
    imageHint: 'JPEG, PNG или WebP, до 10 МБ', direction: 'Направление связи', currentSource: 'Текущая задача → выбранная', currentTarget: 'Выбранная задача → текущая',
  },
  en: {
    attachments: 'Images', upload: 'Upload image', uploading: 'Uploading…',
    emptyImages: 'No images yet', download: 'Download', remove: 'Delete',
    links: 'Task links', emptyLinks: 'No links yet', search: 'Search for a task',
    searchButton: 'Search', choose: 'Select a task', kind: 'Link type', add: 'Add link',
    parent: 'Parent of', child: 'Child of', blocks: 'Blocks',
    blockedBy: 'Blocked by', duplicate: 'Duplicate of', related: 'Related to',
    loading: 'Loading…', error: 'Error', uploaded: 'Image uploaded',
    deletedImage: 'Image deleted', addedLink: 'Link added', deletedLink: 'Link deleted',
    noResults: 'No tasks found', confirmImage: 'Delete this image?', confirmLink: 'Delete this link?',
    imageHint: 'JPEG, PNG or WebP, up to 10 MB', direction: 'Link direction', currentSource: 'Current task → selected task', currentTarget: 'Selected task → current task',
  },
};

export default function TaskDetails({ taskId, request, language, onOpenTask }) {
  const t = messages[language] || messages.ru;
  const [images, setImages] = useState(null);
  const [links, setLinks] = useState(null);
  const [titles, setTitles] = useState({});
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [selected, setSelected] = useState('');
  const [kind, setKind] = useState('related');
  const [reverse, setReverse] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const taskPath = `/tasks/${encodeURIComponent(taskId)}`;

  useEffect(() => {
    const controller = new AbortController();
    setImages(null);
    setLinks(null);
    setTitles({});
    setResults(null);
    setSelected('');
    setQuery('');
    setError('');
    setNotice('');
    request(`${taskPath}/attachments`, { signal: controller.signal })
      .then(data => setImages(data.items))
      .catch(e => { if (e.name !== 'AbortError') setError(e.message); });
    request(`${taskPath}/links`, { signal: controller.signal })
      .then(async data => {
        setLinks(data.items);
        const ids = [...new Set(data.items.map(link => link.source_id === taskId ? link.target_id : link.source_id))];
        const entries = await Promise.all(ids.map(async id => {
          try {
            const task = await request(`/tasks/${encodeURIComponent(id)}`, { signal: controller.signal });
            return [id, task.title];
          } catch (e) {
            if (e.name === 'AbortError') throw e;
            return [id, id];
          }
        }));
        setTitles(Object.fromEntries(entries));
      })
      .catch(e => { if (e.name !== 'AbortError') setError(e.message); });
    return () => controller.abort();
  }, [taskId, request]);

  async function act(action, success) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(success);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function upload(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const body = new FormData();
    body.append('file', file);
    await act(async () => {
      const image = await request(`${taskPath}/attachments`, { method: 'POST', body });
      setImages(current => [...(current || []), image]);
    }, t.uploaded);
  }

  async function search() {
    await act(async () => {
      const params = new URLSearchParams({ q: query.trim(), limit: '50' });
      const data = await request(`/tasks?${params}`);
      setResults(data.items.filter(task => task.id !== taskId));
      setSelected('');
    }, '');
  }

  async function addLink() {
    if (!selected) return;
    await act(async () => {
      const data = { source_id: reverse ? selected : taskId, target_id: reverse ? taskId : selected, kind };
      const link = await request('/links', { method: 'POST', body: JSON.stringify(data) });
      setLinks(current => [...(current || []), link]);
      setTitles(current => ({ ...current, [selected]: results.find(task => task.id === selected)?.title || selected }));
      setSelected('');
    }, t.addedLink);
  }

  return <div className="task-details">
    {error && <p className="error" role="alert">{t.error}: {error}</p>}
    {notice && <p role="status">{notice}</p>}
    <section aria-label={t.attachments}>
      <h3>{t.attachments}</h3>
      <label>{t.upload}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={upload} /></label>
      <small>{t.imageHint}</small>
      {images === null ? <p>{t.loading}</p> : images.length === 0 ? <p>{t.emptyImages}</p> :
        <ul className="task-details-images">{images.map(image => {
          const url = `/api/v1${taskPath}/attachments/${encodeURIComponent(image.id)}`;
          return <li key={image.id}>
            <img src={url} alt={image.name} />
            <span>{image.name}</span>
            <div><a href={`${url}?download=true`} download={image.name}>{t.download}</a>{' '}
              <button type="button" className="link" disabled={busy} aria-label={`${t.remove}: ${image.name}`} onClick={() => {
                if (window.confirm(t.confirmImage)) act(async () => {
                  await request(`${taskPath}/attachments/${encodeURIComponent(image.id)}`, { method: 'DELETE' });
                  setImages(current => current.filter(item => item.id !== image.id));
                }, t.deletedImage);
              }}>{t.remove}</button>
            </div>
          </li>;
        })}</ul>}
    </section>
    <section aria-label={t.links}>
      <h3>{t.links}</h3>
      {links === null ? <p>{t.loading}</p> : links.length === 0 ? <p>{t.emptyLinks}</p> :
        <ul className="task-details-links">{links.map(link => {
          const source = link.source_id === taskId;
          const other = source ? link.target_id : link.source_id;
          const label = link.kind === 'parent' && !source ? t.child : link.kind === 'blocks' && !source ? t.blockedBy : t[link.kind];
          return <li key={link.id}><span>{label}: </span>
            <button type="button" className="link" onClick={() => onOpenTask(other)}>{titles[other] || other}</button>{' '}
            <button type="button" className="link" disabled={busy} aria-label={`${t.remove}: ${titles[other] || other}`} onClick={() => {
              if (window.confirm(t.confirmLink)) act(async () => {
                await request(`/links/${encodeURIComponent(link.id)}`, { method: 'DELETE' });
                setLinks(current => current.filter(item => item.id !== link.id));
              }, t.deletedLink);
            }}>{t.remove}</button>
          </li>;
        })}</ul>}
      <label>{t.search}<input value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); search(); } }} /></label>
      <button type="button" className="secondary" disabled={busy} onClick={search}>{t.searchButton}</button>
      {results && (results.length ? <>
        <label>{t.choose}<select value={selected} onChange={e => setSelected(e.target.value)}><option value="">{t.choose}</option>{results.map(task => <option value={task.id} key={task.id}>{task.title} ({task.id})</option>)}</select></label>
        <label>{t.kind}<select value={kind} onChange={e => setKind(e.target.value)}>{['related', 'duplicate', 'parent', 'blocks'].map(value => <option key={value} value={value}>{t[value]}</option>)}</select></label>
        {(kind === 'parent' || kind === 'blocks') && <label>{t.direction}<select value={reverse ? 'reverse' : 'forward'} onChange={e => setReverse(e.target.value === 'reverse')}><option value="forward">{t.currentSource}</option><option value="reverse">{t.currentTarget}</option></select></label>}
        <button type="button" className="secondary" disabled={busy || !selected} onClick={addLink}>{t.add}</button>
      </> : <p>{t.noResults}</p>)}
    </section>
  </div>;
}
