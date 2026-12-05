import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Markdown from "react-markdown";
import { createRoot } from "react-dom/client";
import "./style.css";
import TaskDetails from "./TaskDetails.jsx";
import Boards from "./Boards.jsx";
import SeriesFollowing from "./SeriesFollowing.jsx";
import SettingsDetails from "./SettingsDetails.jsx";
import TagInput from "./TagInput.jsx";
import Dialog from "./Dialog.jsx";
import DateTimeField from "./DateTimeField.jsx";
import TaskPicker from "./TaskPicker.jsx";
import { CustomFieldEditor, CustomValues } from "./CustomFields.jsx";
import { Calendar, Gantt, rangeFor } from "./CalendarViews.jsx";
import { parseQuickInput, quickInputHelp, localDateTimeToISO } from "./input.js";
import { Filters } from "./Filters.jsx";
import { parseFilters } from "./filters.js";

const words = {
  ru: {
    tasks: "Задачи",
    calendar: "Календарь",
    gantt: "Гант",
    projects: "Проекты",
    boards: "Доски",
    settings: "Настройки",
    add: "Добавить",
    newTask: "Новая задача",
    search: "Поиск задач",
    all: "Все",
    todo: "К выполнению",
    in_progress: "В работе",
    done: "Выполнено",
    skipped: "Пропущено",
    title: "Название",
    description: "Описание",
    status: "Статус",
    project: "Проект",
    noProject: "Без проекта",
    start: "Начало",
    end: "Окончание",
    due: "Срок",
    save: "Сохранить",
    cancel: "Отмена",
    delete: "Удалить",
    loading: "Загрузка…",
    empty: "Пока ничего нет",
    error: "Не удалось выполнить запрос",
    retry: "Повторить",
    login: "Войти",
    password: "Пароль",
    logout: "Выйти",
    language: "Язык",
    timezone: "Часовой пояс",
    theme: "Тема",
    light: "Светлая",
    dark: "Тёмная",
    sepia: "Сепия",
    system: "Как в системе",
    day: "День",
    week: "Неделя",
    today: "Сегодня",
    overdue: "Просрочено",
    scheduled: "С расписанием",
    unscheduled: "Без расписания",
    name: "Название",
    goal: "Цель",
    close: "Закрыть",
    reopen: "Открыть снова",
    confirmDelete: "Удалить? Это действие нельзя отменить.",
    confirmClose: "Закрыть проект? Его задачи сохранятся.",
    back: "Назад",
    previous: "Назад",
    next: "Вперёд",
    allProjects: "Все проекты",
    noSchedule: "Без расписания",
    created: "Создано",
    edit: "Изменить",
    newProject: "Новый проект",
    newBoard: "Новая доска",
    boardText: "Текст доски",
    noResults: "Ничего не найдено",
    help: "Справка по быстрому вводу",
    helpText:
      "Примеры: «Стирка каждый пн», «Laundry every Mon, Wed at 18:30 project:Home». Маркеры: проект/project, тип/type, тег/tag, приоритет/priority, дата/date, время/time. Дни: пн–вс или Mon–Sun; дата в формате ГГГГ-ММ-ДД.",
    filters: "Фильтры",
    clear: "Сбросить",
    showMore: "Показать ещё",
    saving: "Сохранение…",
    current: "Текущая дата",
    boardEmpty:
      "Добавьте текст или используйте канбан для управления задачами.",
    text: "Текст",
    kanban: "Канбан",
    table: "Таблица",
    newBlock: "Добавить блок",
    removeBlock: "Удалить блок",
    moveUp: "Выше",
    moveDown: "Ниже",
    filterProject: "Проект",
    invalidInterval: "Интервал должен составлять не менее 10 минут.",
    network: "Проверьте соединение и попробуйте снова.",
    closeDialog: "Закрыть окно",
    priority: "Приоритет",
    tags: "Теги",
    type: "Тип",
    openTask: "Открыть задачу",
    period: "Период",
    noTasks: "Задачи появятся здесь после добавления.",
    open: "Открыт",
    closed: "Закрыт",
    saveSettings: "Сохранить настройки",
  },
  en: {
    tasks: "Tasks",
    calendar: "Calendar",
    gantt: "Gantt",
    projects: "Projects",
    boards: "Boards",
    settings: "Settings",
    add: "Add",
    newTask: "New task",
    search: "Search tasks",
    all: "All",
    todo: "To do",
    in_progress: "In progress",
    done: "Done",
    skipped: "Skipped",
    title: "Title",
    description: "Description",
    status: "Status",
    project: "Project",
    noProject: "No project",
    start: "Start",
    end: "End",
    due: "Due date",
    save: "Save",
    cancel: "Cancel",
    delete: "Delete",
    loading: "Loading…",
    empty: "Nothing here yet",
    error: "The request failed",
    retry: "Try again",
    login: "Sign in",
    password: "Password",
    logout: "Sign out",
    language: "Language",
    timezone: "Time zone",
    theme: "Theme",
    light: "Light",
    dark: "Dark",
    sepia: "Sepia",
    system: "System",
    day: "Day",
    week: "Week",
    today: "Today",
    overdue: "Overdue",
    scheduled: "Scheduled",
    unscheduled: "Unscheduled",
    name: "Name",
    goal: "Goal",
    close: "Close",
    reopen: "Reopen",
    confirmDelete: "Delete? This cannot be undone.",
    confirmClose: "Close this project? Its tasks will be kept.",
    back: "Back",
    previous: "Previous",
    next: "Next",
    allProjects: "All projects",
    noSchedule: "Unscheduled",
    created: "Created",
    edit: "Edit",
    newProject: "New project",
    newBoard: "New board",
    boardText: "Board text",
    noResults: "No results found",
    help: "Quick input help",
    helpText:
      "Examples: ‘Laundry every Mon’ or ‘Laundry every Mon, Wed at 18:30 project:Home’. Markers: project/проект, type/тип, tag/тег, priority/приоритет, date/дата, time/время. Days: Mon–Sun or пн–вс; date format YYYY-MM-DD.",
    filters: "Filters",
    clear: "Clear",
    showMore: "Show more",
    saving: "Saving…",
    current: "Current date",
    boardEmpty: "Add text or use the kanban to manage tasks.",
    text: "Text",
    kanban: "Kanban",
    table: "Table",
    newBlock: "Add block",
    removeBlock: "Remove block",
    moveUp: "Move up",
    moveDown: "Move down",
    filterProject: "Project",
    invalidInterval: "The interval must be at least 10 minutes.",
    network: "Check your connection and try again.",
    closeDialog: "Close dialog",
    priority: "Priority",
    tags: "Tags",
    type: "Type",
    openTask: "Open task",
    period: "Period",
    noTasks: "Tasks will appear here after you add them.",
    open: "Open",
    closed: "Closed",
    saveSettings: "Save settings",
  },
};
const renderMarkdown = (text) => (
  <div className="markdown">
    <Markdown skipHtml components={{ img: () => null }}>
      {text || ""}
    </Markdown>
  </div>
);
const tableColumns = ["title", "status", "project", "start_at", "due_at"];
const statuses = ["todo", "in_progress", "done", "skipped"];
const defaults = {
  language: "ru",
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  theme: "system",
};
let csrf = "";
async function request(path, options = {}) {
  const headers = { ...options.headers };
  if (options.body && !(options.body instanceof FormData))
    headers["Content-Type"] = "application/json";
  if (options.method && options.method !== "GET")
    headers["X-CSRF-Token"] = csrf;
  const response = await fetch("/api/v1" + path, {
    credentials: "same-origin",
    ...options,
    headers,
  });
  if (!response.ok) {
    let data;
    try {
      data = await response.json();
    } catch {}
    const error = new Error(typeof data?.detail === "string" ? data.detail : `HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return response.status === 204 ? null : response.json();
}
const localInput = (value, timezone) => {
  if (!value) return "";
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(value))
      .filter((x) => x.type !== "literal")
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
};
const toISO = localDateTimeToISO;
const dateKey = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
function App() {
  const [settings, setSettings] = useState(defaults),
    [timezoneDraft, setTimezoneDraft] = useState(defaults.timezone),
    [session, setSession] = useState(null),
    [password, setPassword] = useState(""),
    [showPassword, setShowPassword] = useState(false),
    [settingsOpen, setSettingsOpen] = useState(false),
    [settingsTab, setSettingsTab] = useState("general"),
    [timezones, setTimezones] = useState([]),
    [attachmentLimits, setAttachmentLimits] = useState(null),
    [customFields, setCustomFields] = useState([]),
    [repeatEnabled, setRepeatEnabled] = useState(false),
    [applyRepeat, setApplyRepeat] = useState(false),
    [draftFiles, setDraftFiles] = useState([]),
    [savedDraft, setSavedDraft] = useState(null),
    [scheduleTouched, setScheduleTouched] = useState(false),
    [editingProject, setEditingProject] = useState(false),
    [choosingTask, setChoosingTask] = useState(false),
    [view, setView] = useState("tasks");
  const [taxonomy, setTaxonomy] = useState([]),
    [quickTitle, setQuickTitle] = useState(""),
    [useQuick, setUseQuick] = useState(true);
  const [calendarTasks, setCalendarTasks] = useState([]),
    [scale, setScale] = useState("week");
  const [tasks, setTasks] = useState([]),
    [projects, setProjects] = useState([]),
    [boards, setBoards] = useState([]),
    [total, setTotal] = useState(0),
    [cursor, setCursor] = useState(null);
  const [filterRegistry, setFilterRegistry] = useState([]), [archive, setArchive] = useState([]), [archiveOpen, setArchiveOpen] = useState(false), [archiveCursor, setArchiveCursor] = useState(null), [orderVersion, setOrderVersion] = useState(0), [dragId, setDragId] = useState(null), [statusErrors, setStatusErrors] = useState({}), [statusPending, setStatusPending] = useState({});
  const taskController = useRef(null);
  const taskList = useRef(null), previousPositions = useRef(null);
  useLayoutEffect(() => {
    if (!previousPositions.current) return;
    for (const row of taskList.current?.querySelectorAll("[data-task-id]") || []) {
      const previous = previousPositions.current.get(row.dataset.taskId);
      const delta = previous == null ? 0 : previous - row.getBoundingClientRect().top;
      if (delta && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) row.animate([{ transform: `translateY(${delta}px)` }, { transform: "translateY(0)" }], { duration: 180, easing: "ease" });
    }
    previousPositions.current = null;
  }, [tasks]);
  const touchedDates = useRef(new Set());
  const [query, setQuery] = useState(""),
    [status, setStatus] = useState(""),
    [project, setProject] = useState(""),
    [schedule, setSchedule] = useState(""),
    [overdue, setOverdue] = useState(false);
  const [modal, setModal] = useState(null),
    [selectedBoard, setSelectedBoard] = useState(null),
    [selectedProjectId, setSelectedProjectId] = useState(null),
    [projectTasks, setProjectTasks] = useState([]),
    [boardTasks, setBoardTasks] = useState([]),
    [date, setDate] = useState(dateKey(new Date())),
    [calendarMode, setCalendarMode] = useState("week");
  const [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [refresh, setRefresh] = useState(0),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!session || view !== "tasks" || modal || settingsOpen) return;
    const keydown = event => {
      if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1 || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(event.target.tagName) || event.target.isContentEditable) return;
      setModal({ kind: "task", title: event.key });
    };
    const composition = event => {
      if (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(event.target.tagName) || event.target.isContentEditable || !event.data) return;
      setModal({ kind: "task", title: event.data });
    };
    document.addEventListener("keydown", keydown); document.addEventListener("compositionend", composition);
    return () => { document.removeEventListener("keydown", keydown); document.removeEventListener("compositionend", composition); };
  }, [session, view, modal, settingsOpen]);
  const draftStart = useMemo(() => new Date(), [modal]);
  const draftKey = useMemo(() => crypto.randomUUID(), [modal]);
  const t = (key) => words[settings.language]?.[key] || words.ru[key] || key;
  const lookup = {
    projects,
    types: taxonomy.filter((x) => x.kind === "type"),
    tags: taxonomy.filter((x) => x.kind === "tag"),
    priorities: taxonomy.filter((x) => x.kind === "priority"),
  };
  const parsed = parseFilters(query, filterRegistry, lookup, settings.timezone);
  const quick = parseQuickInput(quickTitle, lookup, settings.timezone);
  const locale = settings.language === "en" ? "en-GB" : "ru-RU";
  useEffect(() => {
    const root = document.documentElement;
    root.lang = settings.language;
    root.dataset.theme = settings.theme;
  }, [settings]);
  useEffect(() => {
    if (session) request("/attachment-limits").then(setAttachmentLimits).catch(e => setError(e.message));
  }, [session]);
  useEffect(() => {
    if (session) request("/custom-fields").then(data => setCustomFields(data.items)).catch(e => setError(e.message));
  }, [session, modal?.kind, settingsOpen]);
  useEffect(() => {
    setRepeatEnabled(!!modal?.recurrence); setApplyRepeat(false); touchedDates.current.clear();
    setDraftFiles([]); setSavedDraft(null); setScheduleTouched(false);
    setQuickTitle(modal?.title || "");
    setUseQuick(!modal?.fromTemplate);
  }, [modal?.id, modal?.kind, modal?.fromTemplate]);
  useEffect(() => {
    request("/auth/session")
      .then((data) => {
        csrf = data.csrf_token;
        setSession(true);
        return request("/settings");
      })
      .then((data) => {
        setSettings(data);
        setTimezoneDraft(data.timezone);
      })
      .catch(() => setSession(false));
  }, []);
  useEffect(() => {
    if (!session) return;
    request('/task-filters').then(data => setFilterRegistry(data.items)).catch(e => setError(e.message));
  }, [session, customFields]);
  function taskParams(scope, next) {
    const params = new URLSearchParams({scope, sort:'manual', limit:'50', filters:JSON.stringify(parsed.conditions)});
    if (parsed.text) params.set('q', parsed.text);
    if (next) params.set('cursor', next);
    return params;
  }
  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    Promise.all([request('/projects?limit=100', {signal:controller.signal}), request('/boards?limit=100', {signal:controller.signal}), request('/taxonomy?limit=100', {signal:controller.signal})]).then(([projects, boards, taxonomy]) => { if (!controller.signal.aborted) { setProjects(projects.items); setBoards(boards.items); setTaxonomy(taxonomy.items); } }).catch(e => { if (e.name !== 'AbortError') setError(e.message); });
    return () => controller.abort();
  }, [session, refresh]);
  useEffect(() => {
    if (!session || parsed.errors.length) { setLoading(false); return; }
    const controller = new AbortController(); taskController.current = controller;
    if (!tasks.length) setLoading(true);
    Promise.all([
      request('/tasks?' + taskParams('active'), {signal:controller.signal}),
      ...(archiveOpen ? [request('/tasks?' + taskParams('archive'), {signal:controller.signal})] : [])
    ]).then(([a,arch]) => {
      if (controller.signal.aborted) return;
      setTasks(a.items); setCursor(a.next_cursor); setTotal(a.total); setOrderVersion(a.order_version);
      if (arch) { setArchive(arch.items); setArchiveCursor(arch.next_cursor); }
    }).catch(e => { if (e.name !== 'AbortError') setError(e.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [session, query, filterRegistry, refresh, archiveOpen, projects.length, taxonomy.length]);
  async function loadMore(scope = 'active') {
    const next = scope === 'archive' ? archiveCursor : cursor;
    if (!next || loading || parsed.errors.length) return;
    setLoading(true);
    try {
      const controller = taskController.current;
      const page = await request('/tasks?' + taskParams(scope, next), {signal:controller.signal});
      if (controller.signal.aborted) return;
      if (scope === 'archive') { setArchive(items => [...items, ...page.items]); setArchiveCursor(page.next_cursor); }
      else { setTasks(items => [...items, ...page.items]); setCursor(page.next_cursor); setTotal(page.total); }
    } catch (e) { if (e.status === 409) { setError(e.message); setRefresh(value => value + 1); } else if (e.name !== 'AbortError') setError(e.message); }
    finally { setLoading(false); }
  }
  useEffect(() => {
    if (!session || parsed.errors.length || !['calendar','gantt'].includes(view)) return;
    const controller = new AbortController();
    const params = new URLSearchParams({...rangeFor(date, view === 'gantt' ? scale : calendarMode, settings.timezone), view, limit:'200', filters:JSON.stringify(parsed.conditions)});
    if (parsed.text) params.set('q', parsed.text);
    (async () => {
      const items = []; let total;
      do { params.set('offset', String(items.length)); const page = await request('/calendar?' + params, {signal:controller.signal}); items.push(...page.items); total = page.total; if (!page.items.length) break; } while (items.length < total);
      if (!controller.signal.aborted) setCalendarTasks(items);
    })().catch(e => { if (e.name !== 'AbortError') setError(e.message); });
    return () => controller.abort();
  }, [session, view, date, calendarMode, scale, settings.timezone, query, filterRegistry, refresh]);
  useEffect(() => {
    if (!session || view !== "projects" || !selectedProjectId) return;
    const controller = new AbortController();
    setProjectTasks([]);
    (async () => {
      const items = [];
      let total;
      do {
        const params = new URLSearchParams({
          project_id: String(selectedProjectId),
          limit: "100",
          offset: String(items.length),
        });
        const page = await request("/tasks?" + params, {
          signal: controller.signal,
        });
        items.push(...page.items);
        total = page.total;
        if (!page.items.length) break;
      } while (items.length < total);
      setProjectTasks(items);
    })().catch((e) => {
      if (e.name !== "AbortError") setError(e.message);
    });
    return () => controller.abort();
  }, [session, view, selectedProjectId, refresh]);
  useEffect(() => {
    if (!session || view !== "boards" || !selectedBoard) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ limit: "200" });
    if (selectedBoard.project_id)
      params.set("project_id", String(selectedBoard.project_id));
    (async () => {
      const items = [];
      let total;
      do {
        params.set("offset", String(items.length));
        const page = await request("/tasks?" + params, {
          signal: controller.signal,
        });
        items.push(...page.items);
        total = page.total;
        if (!page.items.length) break;
      } while (items.length < total);
      setBoardTasks(items);
    })().catch((e) => {
      if (e.name !== "AbortError") setError(e.message);
    });
    return () => controller.abort();
  }, [
    session,
    view,
    selectedBoard?.id,
    selectedBoard?.project_id,
    query,
    refresh,
    settings.timezone,
  ]);
  const selectedProject = projects.find(
    (p) => String(p.id) === String(selectedProjectId),
  );
  const reload = () => setRefresh((x) => x + 1);
  async function act(fn) {
    setBusy(true);
    setError("");
    try {
      await fn();
      reload();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function login(e) {
    e.preventDefault();
    await act(async () => {
      const result = await request("/auth/login", {
        method: "POST",
        body: JSON.stringify({ password }),
      });
      csrf = result.csrf_token;
      setSession(true);
      setPassword("");
      const currentSettings = await request("/settings");
      setSettings(currentSettings);
      setTimezoneDraft(currentSettings.timezone);
    });
  }
  async function saveTask(e) {
    e.preventDefault();
    const f = e.currentTarget,
      form = new FormData(f),
      data = Object.fromEntries(form);
    data.tags = form.getAll("tags");
    data.custom_values = { ...(modal.custom_values || {}) };
    for (const field of customFields) {
      const key = `custom:${field.id}`;
      const attachedKey = `custom-attached:${field.id}`;
      if (!form.has(attachedKey)) continue;
      delete data[attachedKey];
      if (field.kind === "range") {
        const start = form.get(`custom-start:${field.id}`), end = form.get(`custom-end:${field.id}`);
        if (!!start !== !!end) { setError(settings.language === "ru" ? "Укажите обе границы пользовательского диапазона" : "Enter both custom range boundaries"); return; }
        data.custom_values[field.id] = start && end ? { start: toISO(start, settings.timezone), end: toISO(end, settings.timezone) } : null;
        delete data[`custom-start:${field.id}`]; delete data[`custom-end:${field.id}`];
      } else data.custom_values[field.id] = field.kind === "multi_select" ? form.getAll(key) : (form.get(key) || null);
      delete data[key];
    }
    delete data.file;
    const recurrenceEnabled = data.repeat === "yes";
    const recurrenceDays = form.getAll("repeat_day").map(Number);
    const recurrenceData = {
      start_date: data.repeat_date,
      weekdays: recurrenceDays,
      interval_weeks: Number(data.repeat_interval),
      local_time: data.repeat_time,
      duration_minutes: Number(data.repeat_duration),
      timezone: modal.recurrence?.timezone || settings.timezone,
    };
    if (data.repeat_until) recurrenceData.until_date = data.repeat_until;
    if (recurrenceEnabled && (!/^\d+$/.test(data.repeat_interval || '') || recurrenceData.interval_weeks < 1 || recurrenceData.interval_weeks > 520 || !/^\d+$/.test(data.repeat_duration || '') || recurrenceData.duration_minutes < 10 || recurrenceData.duration_minutes > 525600)) {
      setError(settings.language === "ru" ? "Шаг: целое 1–520; длительность: целое 10–525600 минут" : "Interval: integer 1–520; duration: integer 10–525600 minutes"); return;
    }
    for (const key of Object.keys(data))
      if (key.startsWith("repeat")) delete data[key];
    if (!modal.id && useQuick) {
      if (quick.errors.length || !quick.title) {
        setError(
          settings.language === "ru"
            ? "Проверьте быстрый ввод"
            : "Check quick input",
        );
        return;
      }
      data.title = quick.title;

      for (const key of ["project_id", "type_id", "priority_id"])
        if (quick.metadata[key]) {
          if (data[key] && data[key] !== quick.metadata[key]) {
            setError(
              settings.language === "ru"
                ? "Параметры быстрого ввода противоречат форме"
                : "Quick input conflicts with the form",
            );
            return;
          }
          data[key] = quick.metadata[key];
        }
    }
    if (!modal.id && useQuick && quick.metadata.tags) {
      data.tags = [...new Set([...data.tags, ...quick.metadata.tags])];
    }
    if (!modal.id && useQuick && !quick.recurrence && quick.metadata.date) {
      if (scheduleTouched || recurrenceEnabled) {
        setError(settings.language === "ru" ? "Дата быстрого ввода противоречит форме" : "Quick input date conflicts with the form");
        return;
      }
      data.start_at = `${quick.metadata.date}T${quick.metadata.time || "09:00"}`;
      const end = new Date(data.start_at + ":00Z");
      end.setUTCMinutes(end.getUTCMinutes() + 10);
      data.end_at = end.toISOString().slice(0, 16);
    } else if (!modal.id && useQuick && !quick.recurrence && quick.metadata.time && !quick.metadata.date) {
      setError(settings.language === "ru" ? "Укажите дату начала" : "Specify a start date");
      return;
    }
    if (recurrenceEnabled) {
      if (data.recurrence) {
        setError(
          settings.language === "ru"
            ? "Повтор задан дважды"
            : "Repeat is specified twice",
        );
        return;
      }
      if (!recurrenceDays.length) {
        setError(
          settings.language === "ru"
            ? "Выберите дни повтора"
            : "Choose repeat days",
        );
        return;
      }
      data.recurrence = recurrenceData;
    }
    if (recurrenceEnabled && !scheduleTouched && !modal.start_at && !modal.end_at) { data.start_at = ''; data.end_at = ''; }
    if (!!data.start_at !== !!data.end_at) { setError(t("invalidInterval")); return; }
    for (const key of ["start_at", "end_at"]) {
      const fromQuick = !modal.id && useQuick && !quick.recurrence && !!quick.metadata.date;
      data[key] = !fromQuick && !touchedDates.current.has(key) && modal[key] ? modal[key] : toISO(data[key], settings.timezone);
    }
    if (data.start_at && Date.parse(data.end_at) - Date.parse(data.start_at) < 600000) { setError(t("invalidInterval")); return; }
    data.project_id = data.project_id || null;
    data.priority_id = data.priority_id || null;
    if (!data.type_id) delete data.type_id;
    const previousProject = savedDraft ? savedDraft.saved.project_id : modal.project_id;
    if (!modal.series_id && previousProject && data.project_id && previousProject !== data.project_id) {
      if (!window.confirm(settings.language === "ru" ? "Перенести задачу из другого проекта?" : "Move task from another project?")) return;
      data.confirm_move = true;
    }
    const payload = modal.series_id ? { scope: "one", start_at: data.start_at, end_at: data.end_at, status: data.status } : { ...data };
    delete payload.confirm_move;
    if (savedDraft && JSON.stringify(payload.recurrence) !== JSON.stringify(savedDraft.payload.recurrence)) {
      setError(settings.language === "ru" ? "Повтор уже создан; измените его после сохранения вложений" : "Recurrence is already created; change it after saving attachments"); return;
    }
    if (modal.id) data.version = modal.version;
    if (
      await act(async () => {
        let saved = savedDraft?.saved;
        if (savedDraft && JSON.stringify(payload) !== JSON.stringify(savedDraft.payload)) {
          const patch = { ...payload, version: saved.version, ...(data.confirm_move && { confirm_move: true }) };
          delete patch.recurrence;
          saved = await request(modal.series_id ? `/series/${modal.series_id}/occurrences/${modal.occurrence_date}` : `/tasks/${saved.id}`, { method: "PATCH", body: JSON.stringify(patch) });
          setSavedDraft({ saved, payload });
        }
        if (!saved) saved = await (modal.boardLocation
          ? request(`/boards/${selectedBoard.id}/blocks/${modal.boardLocation.blockId}/cards`, {
              method: "POST", headers: {"Idempotency-Key": modal.boardLocation.key},
              body: JSON.stringify({version: modal.boardLocation.version, column_id: modal.boardLocation.columnId, task: data}),
            }).then(result => {setSelectedBoard(result.board); setBoardTasks(items => [...items.filter(item => item.id !== result.task.id), result.task]); return result.task;})
          : modal.series_id
          ? request(
              `/series/${modal.series_id}/occurrences/${modal.occurrence_date}`,
              {
                method: "PATCH",
                body: JSON.stringify({
                  scope: "one",
                  start_at: data.start_at,
                  end_at: data.end_at,
                  status: data.status,
                  version: modal.version,
                }),
              },
            )
          : request("/tasks" + (modal.id ? "/" + modal.id : ""), {
              method: modal.id ? "PATCH" : "POST",
              ...(!modal.id && { headers: { "Idempotency-Key": draftKey } }),
              body: JSON.stringify(data),
            }));
        if (draftFiles.length) {
          setSavedDraft({ saved, payload });
          for (const file of draftFiles) {
            const body = new FormData(); body.append("file", file);
            await request(`/tasks/${saved.task_id || saved.id}/attachments`, { method: "POST", body });
            setDraftFiles(current => current.filter(item => item !== file));
          }
        }
      })
    )
      setModal(null);
  }
  async function saveProject(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (modal.id) data.version = modal.version;
    if (
      await act(() =>
        request("/projects" + (modal.id ? "/" + modal.id : ""), {
          method: modal.id ? "PATCH" : "POST",
          body: JSON.stringify(data),
        }),
      )
    )
      setModal(null);
  }
  async function saveBoard(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    data.project_id = data.project_id || null;
    delete data.description;
    if (modal.id) data.version = modal.version;
    if (
      await act(() =>
        request("/boards" + (modal.id ? "/" + modal.id : ""), {
          method: modal.id ? "PATCH" : "POST",
          body: JSON.stringify(data),
        }),
      )
    )
      setModal(null);
  }
  async function remove(kind, id) {
    if (
      window.confirm(t("confirmDelete")) &&
      (await act(() => request(`/${kind}/${id}`, { method: "DELETE" })))
    ) {
      setModal(null);
      if (kind === "boards") setSelectedBoard(null);
    }
  }
  const fmt = (value) =>
    value
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: settings.timezone,
        }).format(new Date(value))
      : t("noSchedule");
  const projectName = (id) =>
    projects.find((p) => String(p.id) === String(id))?.title || t("noProject");
  const updateBlocks = async (blocks) => {
    const updated = await request("/boards/" + selectedBoard.id, {
      method: "PATCH",
      body: JSON.stringify({ version: selectedBoard.version, blocks }),
    });
    setSelectedBoard(updated);
    reload();
  };
  const changeStatus = async (task, value) => {
    if (statusPending[task.id]) return;
    let audio;
    if (value === 'done') {
      try { audio = new AudioContext(); audio.resume?.().catch(() => {}); } catch {}
    }
    setStatusPending(items => ({...items, [task.id]:value}));
    setStatusErrors(items => ({...items, [task.id]:''}));
    try {
      const updated = await request(task.series_id ? `/series/${task.series_id}/occurrences/${task.occurrence_date}` : `/tasks/${task.id}`, {method:'PATCH', body:JSON.stringify(task.series_id ? {scope:'one', status:value} : {status:value, version:task.version})});
      taskController.current?.abort();
      const changed = {...task, ...updated, status:value};
      setTasks(rows => rows.filter(row => row.id !== task.id));
      setArchive(rows => value === 'done' ? [changed, ...rows.filter(row => row.id !== task.id)] : rows.filter(row => row.id !== task.id));
      if (audio) {
        try { const oscillator = audio.createOscillator(), gain = audio.createGain(); oscillator.frequency.value = 520; gain.gain.setValueAtTime(0.035, audio.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.12); oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(audio.currentTime + 0.12); oscillator.onended = () => audio.close(); audio = null; } catch {}
      }
      reload();
    } catch (e) { setStatusErrors(items => ({...items, [task.id]:e.message})); }
    finally { audio?.close(); setStatusPending(items => ({...items, [task.id]:null})); }
  };
  async function moveTask(task, anchor, placement) {
    if (!task || !anchor || task.id === anchor.id || task.series_id || anchor.series_id) return;
    try {
      const result = await request('/tasks/order', {method:'PATCH', body:JSON.stringify({task_id:task.id, anchor_id:anchor.id, placement, version:orderVersion})});
      setOrderVersion(result.version);
      previousPositions.current = new Map([...(taskList.current?.querySelectorAll("[data-task-id]") || [])].map(row => [row.dataset.taskId, row.getBoundingClientRect().top]));
      setTasks(rows => { if (!rows.some(row => row.id === task.id) || !rows.some(row => row.id === anchor.id)) return rows; const next = rows.filter(row => row.id !== task.id); const index = next.findIndex(row => row.id === anchor.id); next.splice(index + (placement === 'after' ? 1 : 0), 0, task); return next; });
    } catch (e) { setError(e.message); reload(); }
  }
  const filters = <Filters query={query} setQuery={setQuery} registry={filterRegistry} parsed={parsed} language={settings.language} lookup={lookup} />;
  const taskRow = (task, index, activeList = false) => (
    <div data-task-id={task.id} className={'task-row' + (['done','skipped'].includes(statusPending[task.id] || task.status) ? ' task-row-closed' : '')} key={task.id} draggable={activeList && !task.series_id && !['done','skipped'].includes(task.status)} onDragStart={e => { setDragId(task.id); e.dataTransfer.effectAllowed = 'move'; }} onDragOver={e => { if (dragId && dragId !== task.id) e.preventDefault(); }} onDrop={e => { e.preventDefault(); moveTask(tasks.find(row => row.id === dragId), task, e.clientY < e.currentTarget.getBoundingClientRect().top + e.currentTarget.offsetHeight / 2 ? 'before' : 'after'); setDragId(null); }} onDragEnd={() => setDragId(null)}>
      <button
        className={"status-dot " + (statusPending[task.id] || task.status)}
        title={t(statusPending[task.id] || task.status)}
        aria-label={t(statusPending[task.id] || task.status)}
        disabled={!!statusPending[task.id]}
        onClick={() =>
          changeStatus(task, ["done", "skipped"].includes(task.status) ? "todo" : "done")
        }
      >
        {(statusPending[task.id] || task.status) === "done" ? "✓" : ""}
      </button>
      <button
        className="task-title"
        onClick={() => setModal({ kind: "task", ...task })}
      >
        <strong>{task.title}</strong>
        <span>{projectName(task.project_id)}</span>
        {statusErrors[task.id] && <span role="alert">{statusErrors[task.id]}</span>}
      </button>
      <span className={"badge " + task.status}>{t(task.status)}</span>
      <span className="task-date">{fmt(task.start_at || task.due_at)}</span>
      <span className="row-actions">{activeList && !task.series_id && tasks.some(row => row.id === task.id) && <><button type="button" aria-label={settings.language === 'ru' ? 'Переместить вверх' : 'Move up'} onClick={() => { const index = tasks.findIndex(row => row.id === task.id); if (index > 0) moveTask(task, tasks[index-1], 'before'); }}>↑</button><button type="button" aria-label={settings.language === 'ru' ? 'Переместить вниз' : 'Move down'} onClick={() => { const index = tasks.findIndex(row => row.id === task.id); if (index < tasks.length - 1) moveTask(task, tasks[index+1], 'after'); }}>↓</button></>}
      <button
        className="icon-button"
        aria-label={t("openTask")}
        onClick={() => setModal({ kind: "task", ...task })}
      >
        ↗
      </button></span>
    </div>
  );
  if (session === null) return <div className="center">{t("loading")}</div>;
  if (!session)
    return (
      <main className="login">
        <div className="login-card">
          <div className="brand-mark">F</div>
          <h1>FreeTrack</h1>
          <p>{t("login")}</p>
          <form onSubmit={login}>
            <label>
              {t("password")}
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <button type="button" className="link" onClick={() => setShowPassword(!showPassword)} aria-pressed={showPassword} aria-label={showPassword ? (settings.language === "ru" ? "Скрыть пароль" : "Hide password") : (settings.language === "ru" ? "Показать пароль" : "Show password")}>{showPassword ? "🙈" : "👁"}</button>
            {error && (
              <p role="alert" className="error">
                {t("error")}: {error}
              </p>
            )}
            <button className="primary" disabled={busy}>
              {t("login")}
            </button>
          </form>
        </div>
      </main>
    );
  const nav = ["tasks", "calendar", "gantt", "projects", "boards"];
  const icons = {
    tasks: "☰",
    calendar: "▦",
    gantt: "▤",
    projects: "▱",
    boards: "▥",
    settings: "⚙",
  };
  const heading =
    selectedBoard && view === "boards"
      ? selectedBoard.title
      : selectedProject && view === "projects"
        ? selectedProject.title
        : t(view);
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">F</div>
          <span>FreeTrack</span>
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav aria-label="Navigation">
          {nav.map((n) => (
            <button
              key={n}
              className={view === n ? "active" : ""}
              onClick={() => {
                setView(n);
                setSelectedBoard(null);
                setSelectedProjectId(null);
              }}
            >
              <span aria-hidden="true">{icons[n]}</span>
              {t(n)}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span className="avatar">F</span>
          <div>
            <strong>FreeTrack</strong>
            <button className="link" onClick={() => { setSettingsOpen(true); request("/timezones").then(setTimezones).catch(e => setError(e.message)); }}>{t("settings")}</button>
          </div>
          <button
            className="icon-button"
            aria-label={t("logout")}
            title={t("logout")}
            onClick={() =>
              act(async () => {
                await request("/auth/logout", { method: "POST" });
                csrf = "";
                setSession(false);
              })
            }
          >
            ↪
          </button>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="crumb">
            FreeTrack <span>/</span> {heading}
          </div>
          <button
            className="primary compact"
            onClick={() => {
              setQuickTitle("");
              setModal({
                kind: "task",
                project_id: view === "projects" ? selectedProjectId : null,
              });
            }}
          >
            <span>＋</span> {t("newTask")}
          </button>
        </header>
        <div className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                FREE TRACK / {t(view).toUpperCase()}
              </div>
              <h1>{heading}</h1>
              <p>
                {view === "tasks"
                  ? `${total} ${t("tasks").toLowerCase()}`
                  : view === "projects"
                    ? `${projects.length} ${t("projects").toLowerCase()}`
                    : view === "boards"
                      ? `${boards.length} ${t("boards").toLowerCase()}`
                      : ""}
              </p>
            </div>
            {view === "projects" && !selectedProject && (
              <button
                className="primary"
                onClick={() => setModal({ kind: "project" })}
              >
                ＋ {t("newProject")}
              </button>
            )}
            {view === "boards" && (
              <button
                className="primary"
                onClick={() => setModal({ kind: "board" })}
              >
                ＋ {t("newBoard")}
              </button>
            )}
          </div>
          {error && (
            <div className="alert" role="alert">
              {t("error")}: {error}{" "}
              <button className="link" onClick={reload}>
                {t("retry")}
              </button>
            </div>
          )}
          {view === "tasks" && (
            <>
              <section className="panel">
                <div className="task-search">{filters}<button type="button" className="archive-toggle" aria-pressed={archiveOpen} title={archiveOpen ? (settings.language === "ru" ? "Скрыть архив" : "Hide archive") : (settings.language === "ru" ? "Показать архив" : "Show archive")} aria-label={archiveOpen ? (settings.language === "ru" ? "Скрыть архив" : "Hide archive") : (settings.language === "ru" ? "Показать архив" : "Show archive")} onClick={() => setArchiveOpen(!archiveOpen)}>◉</button></div>
                <div ref={taskList}><div className="table-head">
                  <span>{t("title")}</span>
                  <span>{t("status")}</span>
                  <span>
                    {t("start")} / {t("due")}
                  </span>
                  <span />
                </div>
                {loading && !tasks.length ? (
                  <div className="empty">{t("loading")}</div>
                ) : tasks.length ? (
                  tasks.map((task, index) => taskRow(task, index, true))
                ) : (
                  <div className="empty">
                    <div className="empty-icon">✓</div>
                    <strong>{query ? t("noResults") : t("empty")}</strong>
                    <p>{t("noTasks")}</p>
                    <button
                      className="secondary"
                      onClick={() => {
                        setQuickTitle("");
                        setModal({ kind: "task" });
                      }}
                    >
                      ＋ {t("newTask")}
                    </button>
                  </div>
                )}
                {cursor && (
                  <button className="more" disabled={loading} onClick={() => loadMore()}>
                    {t("showMore")}
                  </button>
                )}</div>{archiveOpen && <section className="archive-section"><h2>{settings.language === "ru" ? "Архив" : "Archive"}</h2>{archive.map(taskRow)}{archiveCursor && <button className="more" onClick={() => loadMore('archive')}>{t('showMore')}</button>}</section>}
              </section>
            </>
          )}
          {view === "projects" &&
            (selectedProject ? (
              <section>
                <button
                  className="link back"
                  onClick={() => setSelectedProjectId(null)}
                >
                  ← {t("projects")}
                </button>
                <div className="board-actions">
                  <button className="icon-button" aria-label={t("edit")} onClick={() => setEditingProject(!editingProject)}>✎</button>
                  <button className="secondary" onClick={() => setChoosingTask(true)}>{settings.language === "ru" ? "Добавить задачу" : "Add task"}</button>
                  <button
                    className="secondary"
                    onClick={() =>
                      setModal({
                        kind: "board",
                        project_id: selectedProject.id,
                      })
                    }
                  >
                    ＋ {t("newBoard")}
                  </button>
                </div>
                {editingProject && <form onSubmit={async e => { e.preventDefault(); const data = Object.fromEntries(new FormData(e.currentTarget)); data.version = selectedProject.version; if (await act(() => request(`/projects/${selectedProject.id}`, { method: "PATCH", body: JSON.stringify(data) }))) setEditingProject(false); }}><label>{t("name")}<input name="title" required defaultValue={selectedProject.title}/></label><label>{t("goal")}<textarea name="goal" defaultValue={selectedProject.goal || ""}/></label><label>{t("description")}<textarea name="description" defaultValue={selectedProject.description || ""}/></label><button className="primary">{t("save")}</button></form>}
                {choosingTask && <TaskPicker request={request} language={settings.language} exclude={projectTasks.map(task => task.id)} onClose={() => setChoosingTask(false)} onSelect={async task => { if (task.project_id && task.project_id !== selectedProject.id && !window.confirm(settings.language === "ru" ? "Перенести задачу из другого проекта?" : "Move task from another project?")) return; if (await act(() => request(`/tasks/${task.id}`, { method: "PATCH", body: JSON.stringify({ project_id: selectedProject.id, version: task.version, confirm_move: !!task.project_id }) }))) setChoosingTask(false); }} />}

                {!editingProject && selectedProject.goal && (
                  <>
                    <h2>{t("goal")}</h2>
                    {renderMarkdown(selectedProject.goal)}
                  </>
                )}
                {!editingProject && selectedProject.description && (
                  <>
                    <h2>{t("description")}</h2>
                    {renderMarkdown(selectedProject.description)}
                  </>
                )}
                <h2>{t("tasks")}</h2>
                <div className="panel">
                  {projectTasks.length ? (
                    projectTasks.map(taskRow)
                  ) : (
                    <p>{t("noTasks")}</p>
                  )}
                </div>
                <h2>{t("boards")}</h2>
                <div className="cards">
                  {boards
                    .filter(
                      (b) =>
                        String(b.project_id) === String(selectedProject.id),
                    )
                    .map((b) => (
                      <article className="project-card" key={b.id}>
                        <button
                          className="card-title"
                          onClick={() => {
                            setSelectedBoard(b);
                            setView("boards");
                          }}
                        >
                          {b.title}
                        </button>
                        <button
                          className="link"
                          onClick={() => setModal({ kind: "board", ...b })}
                        >
                          {t("edit")}
                        </button>
                      </article>
                    ))}
                </div>
              </section>
            ) : (
              <div className="cards">
                {projects.map((p) => (
                  <article className="project-card" key={p.id} tabIndex={0} role="button" onClick={() => setSelectedProjectId(p.id)} onKeyDown={e => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setSelectedProjectId(p.id); } }}>
                    <div className="card-top">
                      <div className="project-icon">▱</div>
                      <button
                        className="icon-button"
                        aria-label={t("edit")}
                        onClick={(e) => { e.stopPropagation(); setSelectedProjectId(p.id); setEditingProject(true); }}
                      >
                        ···
                      </button>
                    </div>
                    <button
                      className="card-title"
                      onClick={() => setSelectedProjectId(p.id)}
                    >
                      {p.title}
                    </button>
                    {renderMarkdown(p.goal || p.description || "—")}
                    <div className="card-foot">
                      <span className="badge">
                        {p.closed ? t("closed") : t("open")}
                      </span>
                      <button
                        className="link"
                        onClick={() => setSelectedProjectId(p.id)}
                      >
                        {t("open")} →
                      </button>
                    </div>
                  </article>
                ))}
                {!projects.length && (
                  <div className="empty">
                    <strong>{t("empty")}</strong>
                  </div>
                )}
              </div>
            ))}
          {view === "boards" &&
            (!selectedBoard ? (
              <div className="cards">
                {boards.map((b) => (
                  <article className="project-card" key={b.id}>
                    <div className="card-top">
                      <div className="project-icon">▥</div>
                      <button
                        className="icon-button"
                        onClick={() => setModal({ kind: "board", ...b })}
                        aria-label={t("edit")}
                      >
                        ···
                      </button>
                    </div>
                    <button
                      className="card-title"
                      onClick={() => setSelectedBoard(b)}
                    >
                      {b.title}
                    </button>
                    <p>{b.description || "—"}</p>
                    <div className="card-foot">
                      <span>{projectName(b.project_id)}</span>
                      <button
                        className="link"
                        onClick={() => setSelectedBoard(b)}
                      >
                        {t("open")} →
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <>
                <button
                  className="link back"
                  onClick={() => setSelectedBoard(null)}
                >
                  ← {t("boards")}
                </button>
                <Boards language={settings.language} projectName={projectName} board={selectedBoard} tasks={boardTasks}
                  onSaveBoard={blocks => act(() => updateBlocks(blocks))}
                  onCreateCard={(blockId, columnId) => setModal({kind: "task", project_id: selectedBoard.project_id, boardLocation: {blockId, columnId, version: selectedBoard.version, key: crypto.randomUUID()}})}
                  onOpenTask={task => setModal({kind: "task", ...task})}
                  onMoveCard={(blockId, taskId, columnId, anchorId, placement) => act(async () => {
                    const task = boardTasks.find(item => item.id === taskId);
                    const result = await request(`/boards/${selectedBoard.id}/blocks/${blockId}/cards/${taskId}`, {method:"PATCH", body:JSON.stringify({version:selectedBoard.version, task_version:task.version, column_id:columnId, anchor_id:anchorId, placement})});
                    setSelectedBoard(result.board);
                    setBoardTasks(items => items.map(item => item.id === taskId ? result.task : item));
                    reload();
                  })} />
              </>
            ))}
          {(view === "calendar" || view === "gantt") && (
            <>
              <div className="toolbar">
                <div className="segmented">
                  {view === "gantt" &&
                    ["week", "month"].map((m) => (
                      <button
                        className={scale === m ? "active" : ""}
                        key={m}
                        onClick={() => setScale(m)}
                      >
                        {m === "week"
                          ? t("week")
                          : settings.language === "ru"
                            ? "Месяц"
                            : "Month"}
                      </button>
                    ))}
                  {view === "calendar" &&
                    ["day", "week"].map((m) => (
                      <button
                        className={calendarMode === m ? "active" : ""}
                        key={m}
                        onClick={() => setCalendarMode(m)}
                      >
                        {t(m)}
                      </button>
                    ))}
                </div>
                <div className="date-controls">
                  <button
                    className="secondary"
                    aria-label={t("previous")}
                    onClick={() => {
                      const d = new Date(date + "T12:00");
                      d.setDate(
                        d.getDate() - (calendarMode === "week" ? 7 : 1),
                      );
                      setDate(dateKey(d));
                    }}
                  >
                    ‹
                  </button>
                  <input
                    aria-label={t("current")}
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                  <button
                    className="secondary"
                    aria-label={t("next")}
                    onClick={() => {
                      const d = new Date(date + "T12:00");
                      d.setDate(
                        d.getDate() + (calendarMode === "week" ? 7 : 1),
                      );
                      setDate(dateKey(d));
                    }}
                  >
                    ›
                  </button>
                  <button
                    className="secondary"
                    onClick={() => setDate(dateKey(new Date()))}
                  >
                    {t("today")}
                  </button>
                </div>
              </div>
              {filters}
              {view === "calendar" ? (
                <Calendar
                  date={date}
                  mode={calendarMode}
                  tasks={calendarTasks}
                  locale={locale}
                  timezone={settings.timezone}
                  t={t}
                  open={setModal}
                  saveSchedule={async (task, start_at, end_at) => { await act(() => request(task.series_id ? `/series/${task.series_id}/occurrences/${task.occurrence_date}` : `/tasks/${task.id}`, {method:'PATCH', body:JSON.stringify(task.series_id ? {scope:'one', start_at, end_at, version:task.version} : {start_at, end_at, version:task.version})})); }}
                />
              ) : (
                <Gantt
                  date={date}
                  tasks={calendarTasks}
                  projects={projects}
                  locale={locale}
                  timezone={settings.timezone}
                  t={t}
                  open={setModal}
                  scale={scale}
                />
              )}
            </>
          )}
          {settingsOpen && (
            <Dialog wide label={t("settings")} language={settings.language} onClose={() => setSettingsOpen(false)}>
              <button type="button" className="icon-button" data-dialog-close aria-label={t("closeDialog")}>✕</button>
              <div role="tablist" className="settings-tabs">{[["general", "Общие", "General"], ["custom", "Кастомизация", "Customization"], ["tasks", "Настройки задач", "Task settings"], ["api", "API", "API"]].map(([key, ru, en]) => <button type="button" role="tab" aria-selected={settingsTab === key} key={key} onClick={() => setSettingsTab(key)}>{settings.language === "ru" ? ru : en}</button>)}</div>
              <h2>{t("settings")}</h2>
              {settingsTab === "general" && <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await act(async () => {
                    const saved = await request("/settings", {
                      method: "PUT",
                      body: JSON.stringify({ ...settings, timezone: timezoneDraft }),
                    });
                    setSettings((current) => ({ ...current, timezone: saved.timezone }));
                  });
                }}
              >
                <label>
                  {t("language")}
                  <select
                    value={settings.language}
                    onChange={(e) =>
                      setSettings({ ...settings, language: e.target.value })
                    }
                  >
                    <option value="ru">Русский</option>
                    <option value="en">English</option>
                  </select>
                </label>
                <label>
                  {t("timezone")}
                  <input
                    required
                    value={timezoneDraft}
                    onChange={(e) => setTimezoneDraft(e.target.value)}
                    list="timezones"
                  />
                  <datalist id="timezones">
                    {timezones.map(
                      (zone) => (
                        <option key={zone} value={zone} />
                      ),
                    )}
                  </datalist>
                </label>
                <label>
                  {t("theme")}
                  <select
                    value={settings.theme}
                    onChange={(e) =>
                      setSettings({ ...settings, theme: e.target.value })
                    }
                  >
                    {["system", "light", "dark", "sepia", "solarized-light", "solarized-dark", "nord", "dracula", "gruvbox-dark", "monokai", "high-contrast"].map((x) => (
                      <option value={x} key={x}>
                        {t(x)}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="primary" disabled={busy}>
                  {t("saveSettings")}
                </button>
              </form>}
              {settingsTab === "custom" && <CustomFieldEditor request={request} language={settings.language} />}
              {["tasks", "api"].includes(settingsTab) && <SettingsDetails tab={settingsTab}
                request={request}
                language={settings.language}
                onChanged={async () => {
                  const current = await request("/settings");
                  setSettings(current);
                  setTimezoneDraft(current.timezone);
                  reload();
                }}
              />}
            </Dialog>
          )}
        </div>
      </main>
      {modal && (
        <Dialog key={`${modal.kind}:${modal.id || 'new'}`} label={modal.kind === "task" ? t("newTask") : modal.kind === "project" ? t("project") : t("boards")} language={settings.language} dirty={draftFiles.length > 0} onClose={() => setModal(null)}>
            <div className="dialog-head">
              <h2>
                {modal.id
                  ? t("edit")
                  : modal.kind === "task"
                    ? t("newTask")
                    : modal.kind === "project"
                      ? t("newProject")
                      : t("newBoard")}
              </h2>
              <button
                className="icon-button"
                aria-label={t("closeDialog")}
                data-dialog-close
              >
                ✕
              </button>
            </div>
            {error && (
              <p className="error" role="alert">
                {t("error")}: {error}
              </p>
            )}
            {modal.kind === "task" ? (
              <form key={modal.id || modal.template?.id || "new-task"} onSubmit={saveTask}>
                {modal.series_id && (
                  <p className="alert">
                    {settings.language === "ru"
                      ? "Изменяются только время и статус этого вхождения."
                      : "Only the time and status of this occurrence will change."}
                  </p>
                )}
                <label>
                  {t("title")}{" "}
                  <details className="help">
                    <summary aria-label={t("help")}>?</summary>
                    <div>{quickInputHelp(settings.language)}</div>
                  </details>
                  <input
                    data-autofocus
                    name="title"
                    required
                    maxLength="500"
                    defaultValue={modal.title || ""}
                    onChange={(e) => setQuickTitle(e.target.value)}
                  />
                </label>
                {!modal.id && quickTitle && (
                  <div className="quick-preview">
                    <label>
                      <input
                        type="checkbox"
                        checked={useQuick}
                        onChange={(e) => setUseQuick(e.target.checked)}
                      />
                      {settings.language === "ru"
                        ? "Применить быстрый ввод"
                        : "Apply quick input"}
                    </label>
                    {useQuick && quick.recurrence && <button type="button" className="secondary" onClick={() => { setApplyRepeat(true); setRepeatEnabled(true); }}>{settings.language === "ru" ? "Применить повторение" : "Apply recurrence"}</button>}
                    {useQuick && (
                      <p>
                        {quick.errors.length
                          ? quick.errors.map((e) => e.reason).join(", ")
                          : [
                              quick.title,
                              quick.recurrence &&
                                `${quick.recurrence.start_date} ${quick.recurrence.local_time}`,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                      </p>
                    )}
                  </div>
                )}
                {modal.id &&
                  modal.description &&
                  renderMarkdown(modal.description)}
                <label>
                  {t("description")}
                  <textarea
                    name="description"
                    rows="4"
                    defaultValue={modal.description || ""}
                  />
                  <span className="attachment-picker">📎 <input type="file" multiple disabled={!attachmentLimits} accept={attachmentLimits?.content_types.join(",")} aria-label={settings.language === "ru" ? "Добавить вложения" : "Add attachments"} onChange={e => { const files = [...e.target.files]; const invalid = files.find(file => !attachmentLimits.content_types.includes(file.type) || file.size > attachmentLimits.max_bytes); if (invalid) setError(`${invalid.name}: ${settings.language === "ru" ? "недопустимый тип или размер файла" : "unsupported file type or size"}`); else setDraftFiles(current => [...current, ...files]); e.target.value = ""; }} /></span>
                  {attachmentLimits && <small>{attachmentLimits.content_types.join(", ")} · {Math.floor(attachmentLimits.max_bytes / 1048576)} MB</small>}
                  {draftFiles.map((file, i) => <span key={i}>{file.name} <button type="button" onClick={() => setDraftFiles(current => current.filter((_, n) => n !== i))}>×</button></span>)}
                </label>
                <div className="form-grid">
                  <label>
                    {t("status")}
                    <select name="status" defaultValue={modal.status || "todo"}>
                      {statuses.map((s) => (
                        <option key={s} value={s}>
                          {t(s)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("project")}
                    <select
                      name="project_id"
                      defaultValue={modal.project_id || ""}
                    >
                      <option value="">{t("noProject")}</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("type")}
                    <select name="type_id" defaultValue={modal.type_id || ""}>
                      <option value="">{t("all")}</option>
                      {lookup.types.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("priority")}
                    <select
                      name="priority_id"
                      defaultValue={modal.priority_id || ""}
                    >
                      <option value="">—</option>
                      {lookup.priorities.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <CustomValues fields={customFields} values={modal.custom_values} request={request} localInput={localInput} timezone={settings.timezone} language={settings.language} />
                  <TagInput tags={lookup.tags} selected={modal.tags || []} label={t("tags")} />
                  <DateTimeField name="start_at" label={t("start")} initial={localInput(modal.start_at || (!modal.id ? draftStart.toISOString() : null), settings.timezone)} locale={locale} onChange={() => { touchedDates.current.add("start_at"); setScheduleTouched(true); }} />
                  <DateTimeField name="end_at" label={t("end")} initial={localInput(modal.end_at || (!modal.id ? new Date(draftStart.getTime() + 1800000).toISOString() : null), settings.timezone)} locale={locale} onChange={() => { touchedDates.current.add("end_at"); setScheduleTouched(true); }} />
                </div>
                {!modal.id && (
                  <div className="repeat-fields">
                    <label>
                      <input
                        type="checkbox"
                        name="repeat"
                        value="yes"
                        checked={repeatEnabled}
                        onChange={e => setRepeatEnabled(e.target.checked)}
                      />
                      {settings.language === "ru"
                        ? "Повторять задачу"
                        : "Repeat task"}
                    </label>
                    {repeatEnabled && <React.Fragment key={applyRepeat ? "quick" : "manual"}><div className="form-grid">
                      <label>
                        {t("start")}
                        <input
                          type="date"
                          name="repeat_date"
                          defaultValue={(applyRepeat && quick.recurrence?.start_date) || date}
                        />
                      </label>
                      <label>
                        {settings.language === "ru" ? "Время" : "Time"}
                        <input
                          type="time"
                          name="repeat_time"
                          defaultValue={
                            (applyRepeat && quick.recurrence?.local_time?.slice(0, 5)) || modal.recurrence?.local_time?.slice(0, 5) || "09:00"
                          }
                        />
                      </label>
                      <label>
                        {settings.language === "ru"
                          ? "Каждые N недель"
                          : "Every N weeks"}
                        <input
                          type="number"
                          name="repeat_interval"
                          min="1" max="520" step="1" required
                          defaultValue={modal.recurrence?.interval_weeks || 1}
                        /><small>1–520, целое / integer</small>
                      </label>
                      <label>
                        {settings.language === "ru"
                          ? "Длительность, мин"
                          : "Duration, min"}
                        <input
                          type="number"
                          name="repeat_duration"
                          min="10" max="525600" step="1" required
                          defaultValue={
                            modal.recurrence?.duration_minutes || 30
                          }
                        /><small>10–525600, целое / integer</small>
                      </label>
                      <label>
                        {settings.language === "ru" ? "До даты" : "Until date"}
                        <input type="date" name="repeat_until" defaultValue={modal.recurrence?.until_date || ""} />
                      </label>
                    </div>
                    <div className="repeat-days">
                      {(settings.language === "ru"
                        ? ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]
                        : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
                      ).map((day, i) => (
                        <label key={day}>
                          <input
                            type="checkbox"
                            name="repeat_day"
                            value={i + 1}
                            defaultChecked={((applyRepeat && quick.recurrence) || modal.recurrence)?.weekdays?.includes(
                              i + 1,
                            )}
                          />
                          {day}
                        </label>
                      ))}
                    </div></React.Fragment>}
                  </div>
                )}
                <div className="dialog-actions">
                  {modal.id && (
                    <button
                      type="button"
                      className="danger"
                      onClick={async () => {
                        if (modal.series_id) {
                          if (
                            window.confirm(t("confirmDelete")) &&
                            (await act(() =>
                              request(
                                `/series/${modal.series_id}/occurrences/${modal.occurrence_date}?scope=one`,
                                { method: "DELETE" },
                              ),
                            ))
                          )
                            setModal(null);
                        } else remove("tasks", modal.id);
                      }}
                    >
                      {t("delete")}
                    </button>
                  )}
                  <span />
                  <button
                    type="button"
                    className="secondary"
                    data-dialog-close
                  >
                    {t("cancel")}
                  </button>
                  <button className="primary" disabled={busy}>
                    {busy ? t("saving") : t("save")}
                  </button>
                </div>
              </form>
            ) : (
              <form
                onSubmit={modal.kind === "project" ? saveProject : saveBoard}
              >
                <label>
                  {t("name")}
                  <input
                    data-autofocus
                    name="title"
                    required
                    maxLength="200"
                    defaultValue={modal.title || ""}
                    onChange={(e) => setQuickTitle(e.target.value)}
                  />
                </label>
                {!modal.id && quickTitle && (
                  <div className="quick-preview">
                    <label>
                      <input
                        type="checkbox"
                        checked={useQuick}
                        onChange={(e) => setUseQuick(e.target.checked)}
                      />
                      {settings.language === "ru"
                        ? "Применить быстрый ввод"
                        : "Apply quick input"}
                    </label>
                    {useQuick && (
                      <p>
                        {quick.errors.length
                          ? quick.errors.map((e) => e.reason).join(", ")
                          : [
                              quick.title,
                              quick.recurrence &&
                                `${quick.recurrence.start_date} ${quick.recurrence.local_time}`,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                      </p>
                    )}
                  </div>
                )}
                {modal.id &&
                  modal.description &&
                  renderMarkdown(modal.description)}
                <label>
                  {t("description")}
                  <textarea
                    name="description"
                    rows="4"
                    defaultValue={modal.description || ""}
                  />
                </label>
                {modal.kind === "project" && (
                  <label>
                    {t("goal")}
                    <textarea
                      name="goal"
                      rows="2"
                      defaultValue={modal.goal || ""}
                    />
                  </label>
                )}
                {modal.kind === "board" && (
                  <label>
                    {t("project")}
                    <select
                      name="project_id"
                      defaultValue={modal.project_id || ""}
                    >
                      <option value="">{t("noProject")}</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <div className="dialog-actions">
                  {modal.id && (
                    <button
                      type="button"
                      className="danger"
                      onClick={() =>
                        remove(
                          modal.kind === "project" ? "projects" : "boards",
                          modal.id,
                        )
                      }
                    >
                      {t("delete")}
                    </button>
                  )}
                  {modal.id && modal.kind === "project" && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={async () => {
                        const info = await request(
                          "/projects/" + modal.id + "/open-count",
                        );
                        if (
                          modal.closed ||
                          window.confirm(
                            `${t("confirmClose")} (${info.open_count})`,
                          )
                        ) {
                          if (
                            await act(() =>
                              request("/projects/" + modal.id, {
                                method: "PATCH",
                                body: JSON.stringify({
                                  closed: !modal.closed,
                                  version: modal.version,
                                  confirm_close: true,
                                }),
                              }),
                            )
                          )
                            setModal(null);
                        }
                      }}
                    >
                      {modal.closed ? t("reopen") : t("close")}
                    </button>
                  )}
                  <span />
                  <button
                    type="button"
                    className="secondary"
                    data-dialog-close
                  >
                    {t("cancel")}
                  </button>
                  <button className="primary" disabled={busy}>
                    {t("save")}
                  </button>
                </div>
              </form>
            )}
            {modal.kind === "task" && modal.series_id && (
              <SeriesFollowing
                key={modal.series_id + modal.occurrence_date}
                occurrence={modal}
                request={request}
                language={settings.language}
                onDone={() => {
                  setModal(null);
                  reload();
                }}
              />
            )}
            {modal.kind === "task" && modal.id && (
              <TaskDetails
                key={modal.task_id || modal.id}
                taskId={modal.task_id || modal.id}
                request={request}
                language={settings.language}
                onOpenTask={async (id) => {
                  try {
                    const task = await request("/tasks/" + id);
                    setModal({ kind: "task", ...task });
                  } catch (e) {
                    setError(e.message);
                  }
                }}
              />
            )}
        </Dialog>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
