import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { entityTag, fboTags } from '../lib/model';

export const icon = { size: 18, strokeWidth: 1.5, 'aria-hidden': true };

export const Badge = ({ user }) => (
  <span className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${entityTag(user)}`}>
    {user || 'Sin asignar'}
  </span>
);

export const FboTags = ({ fbo }) => fboTags(fbo).map((t) => (
  <span key={t} className="max-w-full break-words rounded-full border border-slate-200 bg-white/60 px-2.5 py-0.5 text-xs text-mute">{t}</span>
));

export function Segmented({ value, onChange, options, label }) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-2xl bg-slate-200/50 p-1">
      {options.map(({ value: v, label: text, active }) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
          className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-sm font-medium transition ${value === v
            ? active || 'border-white bg-white shadow-sm' : 'border-transparent text-mute hover:text-ink'}`}>
          {text}
        </button>
      ))}
    </div>
  );
}

export function Sheet({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  // Portal: el desenfoque de las tarjetas atraparía un elemento fijo.
  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/25 sm:items-center sm:p-6" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}
        className="glass max-h-[88vh] w-full max-w-lg overflow-y-auto !bg-white/85 !rounded-b-none p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:!rounded-3xl">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" className="btn-soft !p-2" onClick={onClose} aria-label="Cerrar"><X {...icon} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Confirm({ title, text, action, onConfirm, onClose }) {
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="mb-5 text-sm text-mute">{text}</p>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-soft" onClick={onClose}>Volver</button>
        <button type="button" className="btn-primary" onClick={() => { onClose(); onConfirm(); }}>{action}</button>
      </div>
    </Sheet>
  );
}
