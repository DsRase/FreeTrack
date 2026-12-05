import React, { useEffect, useRef } from 'react';

export default function Dialog({ children, label, onClose, language, wide = false, dirty = false }) {
  const content = useRef(null), changed = useRef(false), close = useRef(onClose), dirtyRef = useRef(dirty);
  close.current = onClose; dirtyRef.current = dirty;
  useEffect(() => {
    const previous = document.activeElement;
    const root = content.current;
    const focusable = () => [...root.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')].filter(el => el.getClientRects().length);
    (root.querySelector('[data-autofocus]') || focusable()[0] || root).focus();
    const handle = e => {
      if (e.key === 'Escape' && e.target.closest('.date-popup')) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dismiss(); }
      if (e.key === 'Tab') {
        const items = focusable();
        if (!items.length) { e.preventDefault(); root.focus(); return; }
        if (e.shiftKey && (document.activeElement === items[0] || !root.contains(document.activeElement))) { e.preventDefault(); items.at(-1).focus(); }
        else if (!e.shiftKey && document.activeElement === items.at(-1)) { e.preventDefault(); items[0].focus(); }
      }
    };
    function dismiss() { if (!(changed.current || dirtyRef.current) || window.confirm(language === 'ru' ? 'Отказаться от несохранённых изменений? Нажмите «Отмена», чтобы продолжить работу.' : 'Discard unsaved changes? Choose Cancel to keep editing.')) close.current(); }
    root.addEventListener('keydown', handle);
    root.dismissDialog = dismiss;
    return () => { root.removeEventListener('keydown', handle); previous?.focus(); };
  }, []);
  return <div className="overlay" onMouseDown={e => { if (e.button === 0 && e.target === e.currentTarget) content.current.dismissDialog(); }}><div ref={content} className={`dialog${wide ? ' settings-dialog' : ''}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} onChangeCapture={() => { changed.current = true; }} onClickCapture={e => { if (e.target.closest('[data-dialog-close]')) { e.preventDefault(); e.stopPropagation(); content.current.dismissDialog(); } else if (e.target.closest('form') && e.target.closest('button[type=button]')) changed.current = true; }}>{children}</div></div>;
}
