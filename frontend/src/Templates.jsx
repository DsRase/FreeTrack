import React, { useEffect, useState } from "react";

export default function Templates({ request, language, onApply, refresh }) {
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
  async function edit(item) {
    const title = window.prompt(
      ru ? "Название шаблона" : "Template name",
      item.title,
    );
    if (!title?.trim()) return;
    const draftTitle = window.prompt(
      ru ? "Название будущей карточки" : "New item title",
      item.data.title || "",
    );
    if (draftTitle === null) return;
    const description = window.prompt(
      ru ? "Описание" : "Description",
      item.data.description || "",
    );
    if (description === null) return;
    const data = { ...item.data, title: draftTitle, description };
    if (item.kind === "project") {
      const goal = window.prompt(ru ? "Цель" : "Goal", item.data.goal || "");
      if (goal === null) return;
      data.goal = goal;
    }
    try {
      await request(`/templates/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ title, data, version: item.version }),
      });
      await load();
    } catch (e) {
      setError(e.message);
    }
  }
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
          <button className="link" onClick={() => edit(item)}>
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
