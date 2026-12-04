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
          setRule({
            ...series.rule,
            start_date: occurrence.occurrence_date,
            count: preview.remaining_count,
          });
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
            submit("PATCH", rule);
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
                max="520"
                required
                value={rule.interval_weeks}
                onChange={(e) =>
                  setRule({ ...rule, interval_weeks: Number(e.target.value) })
                }
              />
            </label>
            <label>
              {ru ? "Длительность, мин" : "Duration, min"}
              <input
                type="number"
                min="10"
                max="525600"
                required
                value={rule.duration_minutes}
                onChange={(e) =>
                  setRule({ ...rule, duration_minutes: Number(e.target.value) })
                }
              />
            </label>
            <label>
              {ru ? "Часовой пояс" : "Time zone"}
              <input
                required
                value={rule.timezone}
                onChange={(e) => setRule({ ...rule, timezone: e.target.value })}
              />
            </label>
            <label>
              {ru ? "Количество" : "Count"}
              <input
                type="number"
                min="1"
                value={rule.count || ""}
                onChange={(e) =>
                  setRule({
                    ...rule,
                    count: e.target.value ? Number(e.target.value) : null,
                    until_date: null,
                  })
                }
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
                    count: null,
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
