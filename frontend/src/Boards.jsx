import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import './Boards.css';

const labels = {
  ru: {
    kanban: 'Канбан', table: 'Таблица', text: 'Текст', edit: 'Редактировать',
    remove: 'Удалить блок', moveBlock: 'Перетащить блок', resizeBlock: 'Изменить размер блока',
    layout: 'Размещение блока', width: 'ширина', height: 'высота', title: 'Заголовок',
    save: 'Сохранить', row: 'строка', column: 'столбец', addRow: 'Добавить строку',
    addColumn: 'Добавить столбец', resizeTable: 'Растянуть таблицу',
    columnName: 'Название колонки', moveCard: 'Переместить карточку',
    moveLeft: 'Переместить колонку влево', moveRight: 'Переместить колонку вправо',
    moveUp: 'Переместить карточку выше', moveDown: 'Переместить карточку ниже',
    addCard: 'Создать задачу', addKanbanColumn: 'Добавить колонку',
    todo: 'К выполнению', in_progress: 'В работе', done: 'Готово', skipped: 'Пропущено',
    status: 'Статус', project: 'Проект', start_at: 'Начало', due_at: 'Срок',
    columns: 'Колонки', sort: 'Сортировка', direction: 'Направление', asc: 'По возрастанию', desc: 'По убыванию',
  },
  en: {
    kanban: 'Kanban', table: 'Table', text: 'Text', edit: 'Edit',
    remove: 'Remove block', moveBlock: 'Drag block', resizeBlock: 'Resize block',
    layout: 'Block layout', width: 'width', height: 'height', title: 'Title',
    save: 'Save', row: 'row', column: 'column', addRow: 'Add row',
    addColumn: 'Add column', resizeTable: 'Resize table',
    columnName: 'Column name', moveCard: 'Move card',
    moveLeft: 'Move column left', moveRight: 'Move column right',
    moveUp: 'Move card up', moveDown: 'Move card down',
    addCard: 'Create task', addKanbanColumn: 'Add column',
    todo: 'To do', in_progress: 'In progress', done: 'Done', skipped: 'Skipped',
    status: 'Status', project: 'Project', start_at: 'Start', due_at: 'Due',
    columns: 'Columns', sort: 'Sort', direction: 'Direction', asc: 'Ascending', desc: 'Descending',
  },
};
const tableFields = ['title', 'status', 'project', 'start_at', 'due_at'];
const statuses = ['todo', 'in_progress', 'done', 'skipped'];
const makeColumns = t => statuses.map(status => ({ id: status, title: t[status], status, cards: [] }));
const id = () => crypto.randomUUID();
const MAX_ROWS = 100;
const MAX_COLUMNS = 50;

export default function Boards({ board, tasks, language, projectName, onSaveBoard, onCreateCard, onMoveCard, onOpenTask }) {
  const t = labels[language] || labels.ru;
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState({});
  const [drag, setDrag] = useState(null);
  const [preview, setPreview] = useState(null);
  const [tileResize, setTileResize] = useState(null);
  const blocks = board.blocks || [];
  const save = next => onSaveBoard(next);
  const change = (block, patch) => save(blocks.map(b => b.id === block.id ? { ...b, ...patch } : b));
  const setColumns = (block, columns) => change(block, { kanban_columns: columns });

  function add(kind) {
    const y = Math.max(0, ...blocks.map(b => b.y + b.h));
    const block = { id: id(), kind, x: 0, y, w: 6, h: 4 };
    if (kind === 'kanban') block.kanban_columns = makeColumns(t);
    if (kind === 'table') block.cells = [['']];
    if (kind === 'text') Object.assign(block, { title: '', text: '' });
    save([...blocks, block]);
  }
  function layout(block, patch) {
    const next = { ...block, ...patch };
    const overlaps = blocks.some(other => other.id !== block.id &&
      next.x < other.x + other.w && next.x + next.w > other.x &&
      next.y < other.y + other.h && next.y + next.h > other.y);
    if (next.x < 0 || next.y < 0 || next.w < 1 || next.h < 1 ||
        next.x + next.w > 12 || next.y + next.h > 1000 || overlaps) return;
    change(block, patch);
  }
  function dropBlock(e, grid) {
    e.preventDefault();
    e.stopPropagation();
    if (drag?.type !== 'block') return;
    const rect = grid.getBoundingClientRect();
    layout(drag.block, {
      x: Math.max(0, Math.min(12 - drag.block.w, Math.floor((e.clientX - rect.left) / rect.width * 12))),
      y: Math.max(0, Math.floor((e.clientY - rect.top) / 52)),
    });
    setDrag(null);
  }
  function resizeTable(block, rows, cols) {
    const cells = block.cells;
    rows = Math.max(0, Math.min(rows, MAX_ROWS - cells.length));
    cols = Math.max(0, Math.min(cols, MAX_COLUMNS - cells[0].length));
    if (!rows && !cols) return;
    change(block, { cells: [
      ...cells.map(row => [...row, ...Array(cols).fill('')]),
      ...Array.from({ length: rows }, () => Array(cells[0].length + cols).fill('')),
    ] });
  }
  function moveColumn(block, columns, from, to) {
    if (from < 0 || to < 0 || from >= columns.length || to >= columns.length) return;
    const next = [...columns];
    next.splice(to, 0, ...next.splice(from, 1));
    setColumns(block, next);
  }
  function value(task, field) {
    if (field === 'project') return projectName ? projectName(task.project_id) : task.project_id || '';
    if (field === 'due_at') return task.end_at || task.due_at || '';
    return task[field] || '';
  }

  return <>
    <div className="board-actions">
      {['kanban', 'table', 'text'].map(kind =>
        <button key={kind} onClick={() => add(kind)}>＋ {t[kind]}</button>)}
    </div>
    <div className="board-grid" onDragOver={e => e.preventDefault()} onDrop={e => dropBlock(e, e.currentTarget)}>
      {blocks.map(block => <section key={block.id} className="board-tile"
        style={{ gridColumn: `${block.x + 1} / span ${block.w}`, gridRow: `${block.y + 1} / span ${block.h}` }}
        onDragOver={e => e.preventDefault()} onDrop={e => dropBlock(e, e.currentTarget.parentElement)}>
        <header className="board-tile-header">
          <span draggable onDragStart={() => setDrag({ type: 'block', block })} title={t.moveBlock}>⠿</span>
          <strong>{block.title || t[block.kind]}</strong>
          {block.kind === 'text' && <button aria-label={t.edit} onClick={() => {
            setEditing(block.id); setDraft({ title: block.title || '', text: block.text || '' });
          }}>✎</button>}
          <button aria-label={t.remove} onClick={() => save(blocks.filter(b => b.id !== block.id))}>×</button>
        </header>
        <span className="board-tile-resize" title={t.resizeBlock} onPointerDown={e => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setTileResize({ x: e.clientX, y: e.clientY, w: block.w, h: block.h });
        }} onPointerUp={e => {
          if (!tileResize) return;
          const width = e.currentTarget.closest('.board-grid').getBoundingClientRect().width / 12;
          layout(block, { w: Math.max(1, tileResize.w + Math.round((e.clientX - tileResize.x) / width)),
            h: Math.max(1, tileResize.h + Math.round((e.clientY - tileResize.y) / 52)) });
          setTileResize(null);
        }}>⤡</span>
        <div className="board-layout-controls" aria-label={t.layout}>
          {[
            ['←', { x: block.x - 1 }], ['→', { x: block.x + 1 }],
            ['↑', { y: block.y - 1 }], ['↓', { y: block.y + 1 }],
            [`− ${t.width}`, { w: block.w - 1 }], [`＋ ${t.width}`, { w: block.w + 1 }],
            [`− ${t.height}`, { h: block.h - 1 }], [`＋ ${t.height}`, { h: block.h + 1 }],
          ].map(([label, patch]) => <button key={label} onClick={() => layout(block, patch)}>{label}</button>)}
        </div>
        {block.kind === 'text' && (editing === block.id ? <div>
          <input aria-label={t.title} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })}/>
          <textarea aria-label="Markdown" value={draft.text} onChange={e => setDraft({ ...draft, text: e.target.value })}/>
          <button onClick={async () => { if (await change(block, draft)) setEditing(null); }}>{t.save}</button>
        </div> : <ReactMarkdown skipHtml components={{ img: () => null }}>{block.text || ''}</ReactMarkdown>)}
        {block.kind === 'table' && (block.cells ? <div className="board-table-wrap">
          <table className="board-simple-table"><tbody>{block.cells.map((row, r) => <tr key={r}>
            {row.map((cell, c) => <td key={c}><input aria-label={`${t.row} ${r + 1}, ${t.column} ${c + 1}`}
              defaultValue={cell} key={`${block.id}-${r}-${c}-${cell}`} onBlur={e => {
                if (e.target.value !== cell) change(block, { cells: block.cells.map((line, i) =>
                  line.map((v, j) => i === r && j === c ? e.target.value : v)) });
              }}/></td>)}
          </tr>)}</tbody></table>
          <button disabled={block.cells.length >= MAX_ROWS} onClick={() => resizeTable(block, 1, 0)}>{t.addRow}</button>
          <button disabled={block.cells[0].length >= MAX_COLUMNS} onClick={() => resizeTable(block, 0, 1)}>{t.addColumn}</button>
          <span className="table-resize" title={t.resizeTable} onPointerDown={e => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setPreview({ x: e.clientX, y: e.clientY, rows: 0, cols: 0 });
          }} onPointerMove={e => {
            if (preview) setPreview({ ...preview,
              rows: Math.max(0, Math.min(MAX_ROWS - block.cells.length, Math.round((e.clientY - preview.y) / 36))),
              cols: Math.max(0, Math.min(MAX_COLUMNS - block.cells[0].length, Math.round((e.clientX - preview.x) / 100))) });
          }} onPointerUp={() => {
            if (preview) resizeTable(block, preview.rows, preview.cols);
            setPreview(null);
          }}>⤡ {preview && `+${preview.rows} × +${preview.cols}`}</span>
        </div> : <>
          <fieldset><legend>{t.columns}</legend>{tableFields.map(field => <label key={field}>
            <input type="checkbox" checked={(block.columns || tableFields).includes(field)} onChange={e => {
              const selected = block.columns || tableFields;
              const next = e.target.checked ? [...selected, field] : selected.filter(item => item !== field);
              if (next.length) change(block, { columns: next });
            }}/>{t[field] || field}</label>)}</fieldset>
          <label>{t.sort}<select value={block.sort?.field || 'title'} onChange={e =>
            change(block, { sort: { field: e.target.value, direction: block.sort?.direction || 'asc' } })}>
            {tableFields.map(field => <option key={field} value={field}>{t[field] || field}</option>)}
          </select></label>
          <label>{t.direction}<select value={block.sort?.direction || 'asc'} onChange={e =>
            change(block, { sort: { field: block.sort?.field || 'title', direction: e.target.value } })}>
            <option value="asc">{t.asc}</option><option value="desc">{t.desc}</option>
          </select></label>
          <table><thead><tr>{(block.columns || tableFields).map(c => <th key={c}>{t[c] || c}</th>)}</tr></thead>
            <tbody>{[...tasks].sort((a, b) => String(value(a, block.sort?.field || 'title'))
              .localeCompare(String(value(b, block.sort?.field || 'title'))) * (block.sort?.direction === 'desc' ? -1 : 1))
              .map(task => <tr key={task.id}>{(block.columns || tableFields).map(c =>
                <td key={c}>{String(value(task, c))}</td>)}</tr>)}</tbody></table>
        </>)}
        {block.kind === 'kanban' && <div className="board-kanban">{(block.kanban_columns || makeColumns(t)).map((col, ci, columns) => {
          const byId = new Map(tasks.map(task => [task.id, task]));
          const valid = c => c.cards.filter(card => byId.has(card) && (!c.status || byId.get(card).status === c.status));
          const assigned = new Set(columns.flatMap(valid));
          const shown = [...valid(col).map(card => byId.get(card)),
            ...tasks.filter(task => !assigned.has(task.id) && col.status && task.status === col.status)];
          return <div key={col.id} className="board-column" onDragOver={e => e.preventDefault()} onDrop={e => {
            e.preventDefault(); e.stopPropagation();
            if (drag?.blockId === block.id && drag.type === 'card') onMoveCard(block.id, drag.task.id, col.id, null, 'after');
            if (drag?.blockId === block.id && drag.type === 'column') moveColumn(block, columns, columns.findIndex(c => c.id === drag.id), ci);
            setDrag(null);
          }}>
            <header draggable onDragStart={e => { e.stopPropagation(); setDrag({ type: 'column', blockId: block.id, id: col.id }); }}>
              <button onClick={() => {
                const title = window.prompt(t.columnName, col.title);
                if (title?.trim()) setColumns(block, columns.map(c => c.id === col.id ? { ...c, title } : c));
              }}>{col.title}</button>
              <button aria-label={t.moveLeft} disabled={ci === 0} onClick={() => moveColumn(block, columns, ci, ci - 1)}>←</button>
              <button aria-label={t.moveRight} disabled={ci === columns.length - 1} onClick={() => moveColumn(block, columns, ci, ci + 1)}>→</button>
              <button aria-label={t.addCard} onClick={() => onCreateCard(block.id, col.id)}>＋</button>
            </header>
            {shown.map((task, index) => <article key={task.id} draggable onDragStart={e => {
              e.stopPropagation(); setDrag({ type: 'card', blockId: block.id, task });
            }} onDragOver={e => e.preventDefault()} onDrop={e => {
              e.preventDefault(); e.stopPropagation();
              if (drag?.type === 'card' && drag.blockId === block.id && drag.task.id !== task.id)
                onMoveCard(block.id, drag.task.id, col.id, task.id, 'before');
              setDrag(null);
            }}>
              <button onClick={() => onOpenTask(task)}>{task.title}</button>
              <select aria-label={t.moveCard} value={col.id} onChange={e => onMoveCard(block.id, task.id, e.target.value, null, 'after')}>
                {columns.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
              <button aria-label={t.moveUp} disabled={index === 0}
                onClick={() => onMoveCard(block.id, task.id, col.id, shown[index - 1].id, 'before')}>↑</button>
              <button aria-label={t.moveDown} disabled={index === shown.length - 1}
                onClick={() => onMoveCard(block.id, task.id, col.id, shown[index + 1].id, 'after')}>↓</button>
            </article>)}
          </div>;
        })}
          <button aria-label={t.addKanbanColumn} onClick={() => {
            const title = window.prompt(t.columnName);
            if (title?.trim()) setColumns(block, [...(block.kanban_columns || makeColumns(t)), { id: id(), title, status: null, cards: [] }]);
          }}>＋</button>
        </div>}
      </section>)}
    </div>
  </>;
}
