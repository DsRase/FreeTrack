import React, { useEffect, useState } from "react";

export default function SeriesFollowing({
  occurrence,
  request,
  language,
  onDone,
}) {
  const [rule, setRule] = useState(null);
  const [exceptions, setExceptions] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ru = language === "ru";
  const path = `/series/${occurrence.series_id}/occurrences/${occurrence.occurrence_date}`;

  useEffect(() => {
    let active = true;
    Promise.all([
      request(`/series/${occurrence.series_id}`),
      request(`${path}/exceptions`),
    ])
      .then(([series, preview]) => {
        if (active) {
          const { count, ...existing } = series.rule;
          setRule({ ...existing, start_date: occurrence.occurrence_date, until_date: existing.until_date || (count ? preview.last_occurrence_date : null) });
          setExceptions(preview.items);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [path]);

  async function submit(method, payload) {
    const message = ru
      ? `Будут изменены последующие вхождения. Будущих исключений: ${exceptions.length}. Продолжить?`
      : `Following occurrences will change. Future exceptions: ${exceptions.length}. Continue?`;
    if (!window.confirm(message)) return;
    setBusy(true);
    setError("");
    try {
      await request(
        method === "DELETE" ? `${path}?scope=following&confirm=true` : path,
        {
          method,
          ...(payload && {
            body: JSON.stringify({
              scope: "following",
              confirm: true,
              rule: payload,
            }),
          }),
        },
      );
      onDone();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="repeat-fields">
      <summary>
        {ru ? "Это и последующие вхождения" : "This and following occurrences"}
      </summary>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {rule && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!/^\d+$/.test(String(rule.interval_weeks)) || Number(rule.interval_weeks) < 1 || Number(rule.interval_weeks) > 520 || !/^\d+$/.test(String(rule.duration_minutes)) || Number(rule.duration_minutes) < 10 || Number(rule.duration_minutes) > 525600) { setError(ru ? "Укажите целые значения в допустимом диапазоне" : "Enter whole numbers within the allowed range"); return; }
            submit("PATCH", { ...rule, interval_weeks: Number(rule.interval_weeks), duration_minutes: Number(rule.duration_minutes) });
          }}
        >
          <p>
            {ru ? "Будущие исключения" : "Future exceptions"}:{" "}
            {exceptions.length}
          </p>
          {exceptions.length > 0 && (
            <ul>
              {exceptions.map((item) => (
                <li key={item.occurrence_date}>
                  {item.occurrence_date}:{" "}
                  {item.cancelled
                    ? ru
                      ? "отменено"
                      : "cancelled"
                    : [item.status, item.start_at, item.end_at]
                        .filter(Boolean)
                        .join(" · ")}
                </li>
              ))}
            </ul>
          )}
          <div className="form-grid">
            <label>
              {ru ? "Время" : "Time"}
              <input
                type="time"
                required
                value={rule.local_time.slice(0, 5)}
                onChange={(e) =>
                  setRule({ ...rule, local_time: e.target.value })
                }
              />
            </label>
            <label>
              {ru ? "Каждые N недель" : "Every N weeks"}
              <input
                type="number"
                min="1"
                max="520" step="1"
                required
                value={rule.interval_weeks}
                onChange={(e) =>
                  setRule({ ...rule, interval_weeks: e.target.value })
                }
              /><small>1–520, {ru ? "целое" : "integer"}</small>
            </label>
            <label>
              {ru ? "Длительность, мин" : "Duration, min"}
              <input
                type="number"
                min="10"
                max="525600" step="1"
                required
                value={rule.duration_minutes}
                onChange={(e) =>
                  setRule({ ...rule, duration_minutes: e.target.value })
                }
              /><small>10–525600, {ru ? "целое" : "integer"}</small>
            </label>
            <label>
              {ru ? "Часовой пояс" : "Time zone"}
              <input
                readOnly
                value={rule.timezone}
              />
            </label>
            <label>
              {ru ? "До даты" : "Until date"}
              <input
                type="date"
                min={rule.start_date}
                value={rule.until_date || ""}
                onChange={(e) =>
                  setRule({
                    ...rule,
                    until_date: e.target.value || null,
                  })
                }
              />
            </label>
          </div>
          <div className="repeat-days">
            {(ru
              ? ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]
              : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
            ).map((day, i) => (
              <label key={day}>
                <input
                  type="checkbox"
                  checked={rule.weekdays.includes(i + 1)}
                  onChange={(e) =>
                    setRule({
                      ...rule,
                      weekdays: e.target.checked
                        ? [...rule.weekdays, i + 1].sort()
                        : rule.weekdays.filter((x) => x !== i + 1),
                    })
                  }
                />
                {day}
              </label>
            ))}
          </div>
          <div className="dialog-actions">
            <button
              type="button"
              className="danger"
              disabled={busy}
              onClick={() => submit("DELETE")}
            >
              {ru ? "Удалить последующие" : "Delete following"}
            </button>
            <button
              className="primary"
              disabled={busy || !rule.weekdays.length}
            >
              {ru ? "Изменить последующие" : "Update following"}
            </button>
          </div>
        </form>
      )}
    </details>
  );
}
