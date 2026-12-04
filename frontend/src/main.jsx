import React, { useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import { createRoot } from "react-dom/client";
import "./style.css";
import TaskDetails from "./TaskDetails.jsx";
import SeriesFollowing from "./SeriesFollowing.jsx";
import Templates from "./Templates.jsx";
import SettingsDetails from "./SettingsDetails.jsx";
import { Calendar, Gantt, rangeFor } from "./CalendarViews.jsx";
import { parseSearch, setSearchCondition, parseQuickInput, calendarRange } from "./input.js";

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
    throw new Error(
      typeof data?.detail === "string"
        ? data.detail
        : `HTTP ${response.status}`,
    );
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
const toISO = (value, timezone) => {
  if (!value) return null;
  const [day, time] = value.split("T"),
    [h, m] = time.split(":").map(Number);
  let result =
    Date.parse(rangeFor(day, "day", timezone).from_at) + (h * 60 + m) * 60000;
  for (let i = 0; i < 3; i++) {
    const shown = localInput(result, timezone);
    const diff = Date.parse(value + "Z") - Date.parse(shown + "Z");
    if (!diff) break;
    result += diff;
  }
  return new Date(result).toISOString();
};
const dateKey = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
function App() {
  const [settings, setSettings] = useState(defaults),
    [timezoneDraft, setTimezoneDraft] = useState(defaults.timezone),
    [session, setSession] = useState(null),
    [password, setPassword] = useState(""),
    [view, setView] = useState("tasks");
  const [taxonomy, setTaxonomy] = useState([]),
    [quickTitle, setQuickTitle] = useState(""),
    [useQuick, setUseQuick] = useState(true);
  const [themes, setThemes] = useState([]),
    [calendarTasks, setCalendarTasks] = useState([]),
    [scale, setScale] = useState("week");
  const [tasks, setTasks] = useState([]),
    [projects, setProjects] = useState([]),
    [boards, setBoards] = useState([]),
    [total, setTotal] = useState(0),
    [cursor, setCursor] = useState(null);
  const taskController = useRef(null);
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
  const t = (key) => words[settings.language]?.[key] || words.ru[key] || key;
  const lookup = {
    projects,
    types: taxonomy.filter((x) => x.kind === "type"),
    tags: taxonomy.filter((x) => x.kind === "tag"),
    priorities: taxonomy.filter((x) => x.kind === "priority"),
  };
  const parsed = parseSearch(query, lookup);
  const quick = parseQuickInput(quickTitle, lookup, settings.timezone);
  const listRange = parsed.filters.from_at && parsed.filters.to_at && calendarRange(
    toISO(parsed.filters.from_at.slice(0, 16), settings.timezone),
    toISO(parsed.filters.to_at.slice(0, 16), settings.timezone),
  );
  const locale = settings.language === "en" ? "en-GB" : "ru-RU";
  useEffect(() => {
    const root = document.documentElement;
    root.lang = settings.language;
    root.dataset.theme = settings.theme;
    const selected = themes.find((theme) => theme.id === settings.theme);
    for (const [key, value] of Object.entries({
      bg: selected?.background,
      surface: selected?.surface,
      text: selected?.text,
      accent: selected?.accent,
    })) {
      if (value && /^#[0-9a-f]{6}$/i.test(value))
        root.style.setProperty("--" + key, value);
      else root.style.removeProperty("--" + key);
    }
  }, [settings, themes]);
  useEffect(() => {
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
        request("/themes")
          .then((x) => setThemes(x.items || x))
          .catch(() => {});
      })
      .catch(() => setSession(false));
  }, []);
  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    taskController.current = controller;
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ limit: "50" });
    if (parsed.text) params.set("q", parsed.text);
    for (const [key, value] of Object.entries(parsed.filters))
      params.set(
        key,
        ["from_at", "to_at"].includes(key)
          ? toISO(value.slice(0, 16), settings.timezone)
          : String(value),
      );
    if (listRange) for (const [key, value] of Object.entries(listRange)) params.set(key, value);
    Promise.all([
      request((listRange ? "/calendar?" : "/tasks?") + params, { signal: controller.signal }),
      request("/projects?limit=100", { signal: controller.signal }),
      request("/boards?limit=100", { signal: controller.signal }),
      request("/taxonomy?limit=100", { signal: controller.signal }),
    ])
      .then(([a, b, c, d]) => {
        setTasks(a.items);
        setCursor(listRange ? (a.items.length < a.total ? a.items.length : null) : a.next_cursor);
        setTotal(a.total);
        setProjects(b.items);
        setBoards(c.items);
        setTaxonomy(d.items);
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [
    session,
    query,
    status,
    project,
    schedule,
    overdue,
    refresh,
    projects.length,
    taxonomy.length,
    settings.timezone,
  ]);
  async function loadMore() {
    if (!cursor || loading) return;
    const controller = taskController.current;
    setLoading(true);
    const params = new URLSearchParams({ limit: "50", [listRange ? "offset" : "cursor"]: String(cursor) });
    if (parsed.text) params.set("q", parsed.text);
    for (const [key, value] of Object.entries(parsed.filters))
      params.set(key, ["from_at", "to_at"].includes(key)
        ? toISO(value.slice(0, 16), settings.timezone) : String(value));
    try {
      if (listRange) for (const [key, value] of Object.entries(listRange)) params.set(key, value);
      const page = await request((listRange ? "/calendar?" : "/tasks?") + params, { signal: controller.signal });
      if (!controller.signal.aborted) {
        setTasks((items) => [...items, ...page.items]);
        setCursor(listRange ? (Number(cursor) + page.items.length < page.total && page.items.length ? Number(cursor) + page.items.length : null) : page.next_cursor);
        setTotal(page.total);
      }
    } catch (e) {
      if (e.name !== "AbortError") setError(e.message);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }
  useEffect(() => {
    if (!session || !["calendar", "gantt"].includes(view)) return;
    const controller = new AbortController();
    const range = rangeFor(
      date,
      view === "gantt" ? scale : calendarMode,
      settings.timezone,
    );
    if (parsed.filters.from_at) range.from_at = new Date(Math.max(Date.parse(range.from_at), Date.parse(toISO(parsed.filters.from_at.slice(0, 16), settings.timezone)))).toISOString();
    if (parsed.filters.to_at) range.to_at = new Date(Math.min(Date.parse(range.to_at), Date.parse(toISO(parsed.filters.to_at.slice(0, 16), settings.timezone)) + 60000)).toISOString();
    if (range.from_at >= range.to_at) { setCalendarTasks([]); return () => controller.abort(); }
    const params = new URLSearchParams({ ...range, limit: "200", offset: "0" });
    if (parsed.text) params.set("q", parsed.text);
    for (const [key, value] of Object.entries(parsed.filters))
      if (!["from_at", "to_at"].includes(key)) params.set(key, String(value));
    (async () => {
      const items = [];
      let total;
      do {
        params.set("offset", String(items.length));
        const page = await request("/calendar?" + params, {
          signal: controller.signal,
        });
        items.push(...page.items);
        total = page.total;
        if (!page.items.length) break;
      } while (items.length < total);
      setCalendarTasks(items);
    })().catch((e) => {
      if (e.name !== "AbortError") setError(e.message);
    });
    return () => controller.abort();
  }, [
    session,
    view,
    date,
    calendarMode,
    scale,
    settings.timezone,
    project,
    status,
    query,
    overdue,
    refresh,
  ]);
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
    if (parsed.text) params.set("q", parsed.text);
    for (const [key, value] of Object.entries(parsed.filters))
      params.set(
        key,
        ["from_at", "to_at"].includes(key)
          ? toISO(value.slice(0, 16), settings.timezone)
          : String(value),
      );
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
  async function saveTemplate() {
    const title = window.prompt(
      settings.language === "ru" ? "Название шаблона" : "Template name",
      modal.title,
    );
    if (!title?.trim()) return;
    const keys =
      modal.kind === "task"
        ? [
            "title",
            "description",
            "project_id",
            "type_id",
            "priority_id",
            "tags",
          ]
        : ["title", "description", "goal"];
    const data = Object.fromEntries(
      keys.filter((key) => modal[key] != null).map((key) => [key, modal[key]]),
    );
    if (modal.series_id) {
      try {
        data.recurrence = (await request("/series/" + modal.series_id)).rule;
      } catch (e) {
        setError(e.message);
        return;
      }
    }
    await act(() =>
      request("/templates", {
        method: "POST",
        body: JSON.stringify({ title, kind: modal.kind, data }),
      }),
    );
  }
  function applyTemplate(item, editing = false) {
    const data = { ...item.data };
    const missing = [];
    for (const [key, values] of [
      ["project_id", projects],
      ["type_id", lookup.types],
      ["priority_id", lookup.priorities],
    ]) {
      if (data[key] && !values.some((x) => x.id === data[key])) {
        missing.push(key);
        delete data[key];
      }
    }
    if (data.tags) {
      const valid = data.tags.filter((id) =>
        lookup.tags.some((x) => x.id === id),
      );
      if (valid.length !== data.tags.length) missing.push("tags");
      data.tags = valid;
    }
    if (
      missing.length &&
      !window.confirm(
        (settings.language === "ru"
          ? "Недоступные значения будут удалены: "
          : "Unavailable values will be removed: ") + missing.join(", "),
      )
    )
      return;
    setModal({ kind: item.kind, ...data, fromTemplate: true, template: editing ? item : null });
  }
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
      const available = await request("/themes");
      setThemes(available.items || available);
    });
  }
  async function saveTask(e) {
    e.preventDefault();
    const f = e.currentTarget,
      form = new FormData(f),
      data = Object.fromEntries(form);
    data.tags = form.getAll("tags");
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
    if (data.repeat_count) recurrenceData.count = Number(data.repeat_count);
    if (data.repeat_until) recurrenceData.until_date = data.repeat_until;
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
      if (quick.recurrence) data.recurrence = quick.recurrence;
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
      if (data.start_at || data.end_at || recurrenceEnabled) {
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
    if (
      (data.start_at || data.end_at) &&
      (!data.start_at ||
        !data.end_at ||
        new Date(data.end_at) - new Date(data.start_at) < 600000)
    ) {
      setError(t("invalidInterval"));
      return;
    }
    for (const key of ["start_at", "end_at", "due_at"])
      data[key] = toISO(data[key], settings.timezone);
    data.project_id = data.project_id || null;
    data.priority_id = data.priority_id || null;
    if (!data.type_id) delete data.type_id;
    if (modal.template) {
      const title = window.prompt(settings.language === "ru" ? "Название шаблона" : "Template name", modal.template.title);
      if (!title?.trim()) return;
      const templateData = Object.fromEntries(["title", "description", "project_id", "type_id", "priority_id", "tags", "recurrence"].filter((key) => data[key] != null).map((key) => [key, data[key]]));
      if (await act(() => request(`/templates/${modal.template.id}`, {method: "PATCH", body: JSON.stringify({title, data: templateData, version: modal.template.version})}))) setModal(null);
      return;
    }
    if (modal.id) data.version = modal.version;
    if (
      await act(() =>
        modal.series_id
          ? request(
              `/series/${modal.series_id}/occurrences/${modal.occurrence_date}`,
              {
                method: "PATCH",
                body: JSON.stringify({
                  scope: "one",
                  start_at: data.start_at,
                  end_at: data.end_at,
                  status: data.status,
                }),
              },
            )
          : request("/tasks" + (modal.id ? "/" + modal.id : ""), {
              method: modal.id ? "PATCH" : "POST",
              body: JSON.stringify(data),
            }),
      )
    )
      setModal(null);
  }
  async function saveProject(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (modal.template) {
      const title = window.prompt(settings.language === "ru" ? "Название шаблона" : "Template name", modal.template.title);
      if (!title?.trim()) return;
      if (await act(() => request(`/templates/${modal.template.id}`, {method: "PATCH", body: JSON.stringify({title, data, version: modal.template.version})}))) setModal(null);
      return;
    }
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
  const changeStatus = (task, value) =>
    act(() =>
      request(task.series_id ? `/series/${task.series_id}/occurrences/${task.occurrence_date}` : "/tasks/" + task.id, {
        method: "PATCH",
        body: JSON.stringify(task.series_id ? { scope: "one", status: value } : { status: value, version: task.version }),
      }),
    );
  const filters = (
    <div className="filters">
      <label className="search">
        <span aria-hidden="true">⌕</span>
        <input
          aria-label={t("search")}
          placeholder={t("search")}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
          }}
        />
      </label>
      <select
        aria-label={t("status")}
        value={parsed.filters.status || ""}
        onChange={(e) =>
          setQuery(setSearchCondition(query, "status", e.target.value, lookup))
        }
      >
        <option value="">
          {t("status")}: {t("all")}
        </option>
        {statuses.map((s) => (
          <option key={s} value={s}>
            {t(s)}
          </option>
        ))}
      </select>
      <select
        aria-label={t("project")}
        value={parsed.filters.project_id || ""}
        onChange={(e) =>
          setQuery(
            setSearchCondition(query, "project_id", e.target.value, lookup),
          )
        }
      >
        <option value="">{t("allProjects")}</option>
        {projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.title}
          </option>
        ))}
      </select>
      <select
        aria-label={t("scheduled")}
        value={
          parsed.filters.scheduled === undefined
            ? ""
            : parsed.filters.scheduled
              ? "yes"
              : "no"
        }
        onChange={(e) =>
          setQuery(
            setSearchCondition(query, "scheduled", e.target.value, lookup),
          )
        }
      >
        <option value="">{t("all")}</option>
        <option value="yes">{t("scheduled")}</option>
        <option value="no">{t("unscheduled")}</option>
      </select>
      <label className="check">
        <input
          type="checkbox"
          checked={!!parsed.filters.overdue}
          onChange={(e) =>
            setQuery(
              setSearchCondition(query, "overdue", e.target.checked, lookup),
            )
          }
        />
        {t("overdue")}
      </label>
      {(query || status || project || schedule || overdue) && (
        <button
          className="link"
          onClick={() => {
            setQuery("");
            setStatus("");
            setProject("");
            setSchedule("");
            setOverdue(false);
          }}
        >
          {t("clear")}
        </button>
      )}
    </div>
  );
  const taskRow = (task) => (
    <div className="task-row" key={task.series_id ? `${task.series_id}:${task.occurrence_date}` : task.id}>
      <button
        className={"status-dot " + task.status}
        title={t(task.status)}
        aria-label={t(task.status)}
        onClick={() =>
          changeStatus(task, task.status === "done" ? "todo" : "done")
        }
      >
        {task.status === "done" ? "✓" : ""}
      </button>
      <button
        className="task-title"
        onClick={() => setModal({ kind: "task", ...task })}
      >
        <strong>{task.title}</strong>
        <span>{projectName(task.project_id)}</span>
      </button>
      <span className={"badge " + task.status}>{t(task.status)}</span>
      <span className="task-date">{fmt(task.start_at || task.due_at)}</span>
      <button
        className="icon-button"
        aria-label={t("openTask")}
        onClick={() => setModal({ kind: "task", ...task })}
      >
        ↗
      </button>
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
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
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
  const nav = ["tasks", "calendar", "gantt", "projects", "boards", "settings"];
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
            <small>{t("settings")}</small>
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
                {filters}
                {parsed.errors.length > 0 && (
                  <div className="alert" role="alert">
                    {parsed.errors
                      .map((e) => query.slice(e.start, e.end) + ": " + e.reason)
                      .join(", ")}
                  </div>
                )}
                <div className="table-head">
                  <span>{t("title")}</span>
                  <span>{t("status")}</span>
                  <span>
                    {t("start")} / {t("due")}
                  </span>
                  <span />
                </div>
                {loading ? (
                  <div className="empty">{t("loading")}</div>
                ) : tasks.length ? (
                  tasks.map(taskRow)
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
                  <button className="more" disabled={loading} onClick={loadMore}>
                    {t("showMore")}
                  </button>
                )}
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
                  <button
                    className="secondary"
                    onClick={() =>
                      setModal({ kind: "project", ...selectedProject })
                    }
                  >
                    {t("edit")}
                  </button>
                  <button
                    className="secondary"
                    onClick={() =>
                      setModal({ kind: "task", project_id: selectedProject.id })
                    }
                  >
                    ＋ {t("newTask")}
                  </button>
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
                {selectedProject.goal && (
                  <>
                    <h2>{t("goal")}</h2>
                    {renderMarkdown(selectedProject.goal)}
                  </>
                )}
                {selectedProject.description && (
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
                  <article className="project-card" key={p.id}>
                    <div className="card-top">
                      <div className="project-icon">▱</div>
                      <button
                        className="icon-button"
                        aria-label={t("edit")}
                        onClick={() => setModal({ kind: "project", ...p })}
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
                {filters}
                <div className="board-actions">
                  <button
                    className="secondary"
                    onClick={() =>
                      act(() =>
                        updateBlocks([
                          ...(selectedBoard.blocks || []),
                          { kind: "kanban" },
                        ]),
                      )
                    }
                  >
                    ＋ {t("kanban")}
                  </button>
                  <button
                    className="secondary"
                    onClick={() =>
                      act(() =>
                        updateBlocks([
                          ...(selectedBoard.blocks || []),
                          {
                            kind: "table",
                            columns: tableColumns,
                            sort: { field: "title", direction: "asc" },
                          },
                        ]),
                      )
                    }
                  >
                    ＋ {t("table")}
                  </button>
                  <button
                    className="secondary"
                    onClick={() => {
                      const title = window.prompt(t("title"));
                      if (title === null) return;
                      const text = window.prompt(t("boardText"));
                      if (text !== null)
                        act(() =>
                          updateBlocks([
                            ...(selectedBoard.blocks || []),
                            { kind: "text", title, text },
                          ]),
                        );
                    }}
                  >
                    ＋ {t("text")}
                  </button>
                </div>
                {(selectedBoard.blocks || []).map((block, index) => (
                  <section className="board-block" key={index}>
                    <div className="block-controls">
                      <strong>{t(block.kind)}</strong>
                      <span />
                      <button
                        className="link"
                        disabled={!index}
                        onClick={() =>
                          act(() => {
                            const blocks = [...selectedBoard.blocks];
                            [blocks[index - 1], blocks[index]] = [
                              blocks[index],
                              blocks[index - 1],
                            ];
                            return updateBlocks(blocks);
                          })
                        }
                      >
                        {t("moveUp")}
                      </button>
                      <button
                        className="link"
                        disabled={index === selectedBoard.blocks.length - 1}
                        onClick={() =>
                          act(() => {
                            const blocks = [...selectedBoard.blocks];
                            [blocks[index + 1], blocks[index]] = [
                              blocks[index],
                              blocks[index + 1],
                            ];
                            return updateBlocks(blocks);
                          })
                        }
                      >
                        {t("moveDown")}
                      </button>
                      <button
                        className="link"
                        onClick={() =>
                          act(() =>
                            updateBlocks(
                              selectedBoard.blocks.filter(
                                (_, i) => i !== index,
                              ),
                            ),
                          )
                        }
                      >
                        {t("removeBlock")}
                      </button>
                    </div>
                    {block.kind === "text" ? (
                      <>
                        <button
                          className="link"
                          onClick={() => {
                            const title = window.prompt(
                              t("title"),
                              block.title || "",
                            );
                            if (title === null) return;
                            const text = window.prompt(
                              t("boardText"),
                              block.text || "",
                            );
                            if (text !== null)
                              act(() =>
                                updateBlocks(
                                  selectedBoard.blocks.map((b, i) =>
                                    i === index ? { ...b, title, text } : b,
                                  ),
                                ),
                              );
                          }}
                        >
                          {t("edit")}
                        </button>
                        {block.title && <h3>{block.title}</h3>}
                        {renderMarkdown(block.text)}
                      </>
                    ) : block.kind === "table" ? (
                      <>
                        <fieldset>
                          <legend>
                            {settings.language === "ru" ? "Колонки" : "Columns"}
                          </legend>
                          {tableColumns.map((column) => (
                            <label key={column}>
                              <input
                                type="checkbox"
                                checked={(
                                  block.columns || tableColumns
                                ).includes(column)}
                                onChange={(e) => {
                                  const columns = e.target.checked
                                    ? [
                                        ...(block.columns || tableColumns),
                                        column,
                                      ]
                                    : (block.columns || tableColumns).filter(
                                        (x) => x !== column,
                                      );
                                  if (columns.length)
                                    act(() =>
                                      updateBlocks(
                                        selectedBoard.blocks.map((b, i) =>
                                          i === index ? { ...b, columns } : b,
                                        ),
                                      ),
                                    );
                                }}
                              />{" "}
                              {t(
                                column === "start_at"
                                  ? "start"
                                  : column === "due_at"
                                    ? "due"
                                    : column,
                              )}
                            </label>
                          ))}
                        </fieldset>
                        <label>
                          {settings.language === "ru" ? "Сортировка" : "Sort"}
                          <select
                            value={block.sort?.field || "title"}
                            onChange={(e) =>
                              act(() =>
                                updateBlocks(
                                  selectedBoard.blocks.map((b, i) =>
                                    i === index
                                      ? {
                                          ...b,
                                          sort: {
                                            field: e.target.value,
                                            direction:
                                              block.sort?.direction || "asc",
                                          },
                                        }
                                      : b,
                                  ),
                                ),
                              )
                            }
                          >
                            {tableColumns.map((column) => (
                              <option key={column} value={column}>
                                {t(
                                  column === "start_at"
                                    ? "start"
                                    : column === "due_at"
                                      ? "due"
                                      : column,
                                )}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          {settings.language === "ru"
                            ? "Направление"
                            : "Direction"}
                          <select
                            value={block.sort?.direction || "asc"}
                            onChange={(e) =>
                              act(() =>
                                updateBlocks(
                                  selectedBoard.blocks.map((b, i) =>
                                    i === index
                                      ? {
                                          ...b,
                                          sort: {
                                            field: block.sort?.field || "title",
                                            direction: e.target.value,
                                          },
                                        }
                                      : b,
                                  ),
                                ),
                              )
                            }
                          >
                            <option value="asc">
                              {settings.language === "ru"
                                ? "По возрастанию"
                                : "Ascending"}
                            </option>
                            <option value="desc">
                              {settings.language === "ru"
                                ? "По убыванию"
                                : "Descending"}
                            </option>
                          </select>
                        </label>
                        <div className="panel table-scroll">
                          <table>
                            <thead>
                              <tr>
                                {(block.columns || tableColumns).map(
                                  (column) => (
                                    <th key={column} scope="col">
                                      {t(
                                        column === "start_at"
                                          ? "start"
                                          : column === "due_at"
                                            ? "due"
                                            : column,
                                      )}
                                    </th>
                                  ),
                                )}
                              </tr>
                            </thead>
                            <tbody>
                              {boardTasks
                                .filter(
                                  (x) =>
                                    !selectedBoard.project_id ||
                                    String(x.project_id) ===
                                      String(selectedBoard.project_id),
                                )
                                .slice()
                                .sort((a, b) => {
                                  const field = block.sort?.field || "title";
                                  const value = (x) =>
                                    field === "project"
                                      ? projectName(x.project_id)
                                      : x[field] || "";
                                  return (
                                    String(value(a)).localeCompare(
                                      String(value(b)),
                                      locale,
                                    ) *
                                    (block.sort?.direction === "desc" ? -1 : 1)
                                  );
                                })
                                .map((task) => (
                                  <tr key={task.id}>
                                    {(block.columns || tableColumns).map(
                                      (column) => (
                                        <td key={column}>
                                          {column === "title" ? (
                                            <button
                                              className="link"
                                              onClick={() =>
                                                setModal({
                                                  kind: "task",
                                                  ...task,
                                                })
                                              }
                                            >
                                              {task.title}
                                            </button>
                                          ) : column === "status" ? (
                                            t(task.status)
                                          ) : column === "project" ? (
                                            projectName(task.project_id)
                                          ) : (
                                            fmt(task[column])
                                          )}
                                        </td>
                                      ),
                                    )}
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    ) : (
                      <div className="kanban">
                        {statuses.map((s) => (
                          <div className="kanban-column" key={s}>
                            <h3>
                              <span className={"status-dot " + s} />
                              {t(s)}{" "}
                              <small>
                                {
                                  boardTasks.filter((x) => x.status === s)
                                    .length
                                }
                              </small>
                            </h3>
                            {boardTasks
                              .filter(
                                (x) =>
                                  x.status === s &&
                                  (!selectedBoard.project_id ||
                                    String(x.project_id) ===
                                      String(selectedBoard.project_id)),
                              )
                              .map((task) => (
                                <article className="kanban-card" key={task.id}>
                                  <button
                                    className="card-title"
                                    onClick={() =>
                                      setModal({ kind: "task", ...task })
                                    }
                                  >
                                    {task.title}
                                  </button>
                                  <p>{projectName(task.project_id)}</p>
                                  <select
                                    aria-label={t("status")}
                                    value={task.status}
                                    onChange={(e) =>
                                      changeStatus(task, e.target.value)
                                    }
                                  >
                                    {statuses.map((x) => (
                                      <option value={x} key={x}>
                                        {t(x)}
                                      </option>
                                    ))}
                                  </select>
                                </article>
                              ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                ))}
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
                  onUnscheduled={() => {
                    setQuery(
                      setSearchCondition(query, "scheduled", "no", lookup),
                    );
                    setView("tasks");
                  }}
                />
              )}
            </>
          )}
          {view === "settings" && (
            <Templates
              request={request}
              language={settings.language}
              onApply={applyTemplate}
              onEdit={(item) => applyTemplate(item, true)}
              refresh={refresh}
            />
          )}
          {view === "settings" && (
            <section className="panel settings-panel">
              <h2>{t("settings")}</h2>
              <form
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
                    {(Intl.supportedValuesOf?.("timeZone") || ["UTC"]).map(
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
                    {["light", "dark", "sepia", "system"].map((x) => (
                      <option value={x} key={x}>
                        {t(x)}
                      </option>
                    ))}
                    {themes.map((x) => (
                      <option value={x.id} key={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="primary" disabled={busy}>
                  {t("saveSettings")}
                </button>
              </form>
              <SettingsDetails
                request={request}
                language={settings.language}
                theme={settings.theme}
                onChanged={async () => {
                  const [current, available] = await Promise.all([
                    request("/settings"),
                    request("/themes"),
                  ]);
                  setSettings(current);
                  setTimezoneDraft(current.timezone);
                  setThemes(available.items || available);
                  reload();
                }}
              />
            </section>
          )}
        </div>
      </main>
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
        >
          <div
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-label={
              modal.kind === "task"
                ? t("newTask")
                : modal.kind === "project"
                  ? t("project")
                  : t("boards")
            }
          >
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
                onClick={() => setModal(null)}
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
                    <div>{t("helpText")}</div>
                  </details>
                  <input
                    autoFocus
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
                  <fieldset>
                    <legend>{t("tags")}</legend>
                    {lookup.tags.map((tag) => <label key={tag.id}><input type="checkbox" name="tags" value={tag.id} defaultChecked={modal.tags?.includes(tag.id)} /> {tag.name}</label>)}
                  </fieldset>
                  <label>
                    {t("start")}
                    <input
                      type="datetime-local"
                      name="start_at"
                      defaultValue={localInput(
                        modal.start_at,
                        settings.timezone,
                      )}
                    />
                  </label>
                  <label>
                    {t("end")}
                    <input
                      type="datetime-local"
                      name="end_at"
                      defaultValue={localInput(modal.end_at, settings.timezone)}
                    />
                  </label>
                  <label>
                    {t("due")}
                    <input
                      type="datetime-local"
                      name="due_at"
                      defaultValue={localInput(modal.due_at, settings.timezone)}
                    />
                  </label>
                </div>
                {!modal.id && (
                  <details className="repeat-fields">
                    <summary>
                      {settings.language === "ru" ? "Повторение" : "Repeat"}
                    </summary>
                    <label>
                      <input
                        type="checkbox"
                        name="repeat"
                        value="yes"
                        defaultChecked={!!modal.recurrence}
                      />
                      {settings.language === "ru"
                        ? "Повторять задачу"
                        : "Repeat task"}
                    </label>
                    <div className="form-grid">
                      <label>
                        {t("start")}
                        <input
                          type="date"
                          name="repeat_date"
                          defaultValue={modal.template?.data.recurrence?.start_date || date}
                        />
                      </label>
                      <label>
                        {settings.language === "ru" ? "Время" : "Time"}
                        <input
                          type="time"
                          name="repeat_time"
                          defaultValue={
                            modal.recurrence?.local_time?.slice(0, 5) || "09:00"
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
                          min="1"
                          defaultValue={modal.recurrence?.interval_weeks || 1}
                        />
                      </label>
                      <label>
                        {settings.language === "ru"
                          ? "Длительность, мин"
                          : "Duration, min"}
                        <input
                          type="number"
                          name="repeat_duration"
                          min="10"
                          defaultValue={
                            modal.recurrence?.duration_minutes || 10
                          }
                        />
                      </label>
                      <label>
                        {settings.language === "ru" ? "Количество" : "Count"}
                        <input
                          type="number"
                          name="repeat_count"
                          min="1"
                          defaultValue={modal.recurrence?.count || ""}
                        />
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
                            defaultChecked={modal.recurrence?.weekdays?.includes(
                              i + 1,
                            )}
                          />
                          {day}
                        </label>
                      ))}
                    </div>
                  </details>
                )}
                <div className="dialog-actions">
                  {modal.id && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={saveTemplate}
                    >
                      {settings.language === "ru"
                        ? "Сохранить шаблон"
                        : "Save template"}
                    </button>
                  )}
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
                    onClick={() => setModal(null)}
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
                    autoFocus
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
                  {modal.id && modal.kind === "project" && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={saveTemplate}
                    >
                      {settings.language === "ru"
                        ? "Сохранить шаблон"
                        : "Save template"}
                    </button>
                  )}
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
                    onClick={() => setModal(null)}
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
          </div>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
