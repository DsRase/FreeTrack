import React, { useEffect, useState } from "react";

export default function Templates({ request, language, onApply, onEdit, refresh }) {
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");
  const ru = language === "ru";
  const load = () =>
    request("/templates?limit=100")
      .then((data) => setItems(data.items))
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, [refresh]);
  async function remove(item) {
    if (!window.confirm(ru ? "Удалить шаблон?" : "Delete template?")) return;
    try {
      await request(`/templates/${item.id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <section className="panel settings-panel">
      <h2>{ru ? "Шаблоны" : "Templates"}</h2>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!items.length && (
        <p>
          {ru
            ? "Сохраните шаблон из карточки задачи или проекта."
            : "Save a template from a task or project."}
        </p>
      )}
      {items.map((item) => (
        <div className="dialog-actions" key={item.id}>
          <strong>{item.title}</strong>
          <span>
            (
            {item.kind === "task"
              ? ru
                ? "задача"
                : "task"
              : ru
                ? "проект"
                : "project"}
            )
          </span>
          <span />
          <button className="link" onClick={() => onApply(item)}>
            {ru ? "Применить" : "Apply"}
          </button>
          <button className="link" onClick={() => onEdit(item)}>
            {ru ? "Изменить" : "Edit"}
          </button>
          <button className="link" onClick={() => remove(item)}>
            {ru ? "Удалить" : "Delete"}
          </button>
        </div>
      ))}
    </section>
  );
}
