import React, { useEffect, useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import { icon } from './ui';

export default function PinPad({ onUnlock }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const press = async (digit) => {
    if (checking || pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    setError('');
    if (next.length < 4) return;
    setChecking(true);
    try { await onUnlock(next); } catch (e) { setError(e.message); setPin(''); setChecking(false); }
  };
  const erase = () => !checking && setPin((p) => p.slice(0, -1));

  useEffect(() => {
    const onKey = (e) => { if (/^\d$/.test(e.key)) press(e.key); if (e.key === 'Backspace') erase(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <section className="glass mx-auto max-w-xs p-6 text-center" aria-label="Acceso Modo Piloto">
      <Lock {...icon} size={24} className="mx-auto text-mute" />
      <h2 className="mt-2 text-lg font-semibold">Modo Piloto</h2>
      <p className="text-sm text-mute">{checking ? 'Verificando...' : 'Ingrese su PIN de 4 dígitos'}</p>
      <div className="my-5 flex justify-center gap-3" aria-label={`${pin.length} de 4 dígitos`}>
        {[0, 1, 2, 3].map((i) => <span key={i} className={`h-3 w-3 rounded-full border border-ink/50 ${i < pin.length ? 'bg-ink' : ''}`} />)}
      </div>
      <p role="alert" className="mb-2 min-h-5 text-sm font-medium text-[#7A2727]">{error}</p>
      <div className="grid grid-cols-3 gap-3">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((k) => (k === '' ? <span key="gap" /> : (
          <button key={k} type="button" disabled={checking} onClick={() => (k === 'del' ? erase() : press(k))}
            aria-label={k === 'del' ? 'Borrar' : k} className="btn-soft aspect-square !rounded-full !text-2xl tabular-nums">
            {k === 'del' ? <Delete {...icon} size={22} /> : k}
          </button>
        )))}
      </div>
    </section>
  );
}
