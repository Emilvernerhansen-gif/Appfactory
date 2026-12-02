import { useRef, useState } from 'react';
import { importState, serializeState } from '../lib/storage';
import type { AppState } from '../lib/types';

interface Props {
  state: AppState;
  onReplace: (s: AppState) => void;
  onReset: () => void;
}

export function SettingsPanel({ state, onReplace, onReset }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const exportFile = () => {
    const blob = new Blob([serializeState(state)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `privatokonomi-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage({ ok: true, text: 'Data eksporteret.' });
  };

  const importFile = async (file: File) => {
    try {
      onReplace(importState(await file.text()));
      setMessage({ ok: true, text: `Importerede "${file.name}".` });
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : 'Import fejlede' });
    }
  };

  return (
    <section className="card">
      <h2>Data og indstillinger</h2>
      <p className="muted">
        Dine data gemmes automatisk på denne enhed. Åbner du appen via claude.ai, gemmes de også privat i din konto,
        så de følger med til dine andre enheder. Eksportér en sikkerhedskopi, hvis du vil være helt sikker.
      </p>
      <div className="row gap">
        <button type="button" onClick={exportFile}>Eksportér JSON</button>
        <button type="button" onClick={() => fileRef.current?.click()}>Importér JSON</button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importFile(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          className="danger"
          onClick={() => {
            if (window.confirm('Nulstil alle data til eksempeldata?')) {
              onReset();
              setMessage({ ok: true, text: 'Data nulstillet.' });
            }
          }}
        >
          Nulstil til eksempel
        </button>
      </div>
      {message && <p className={message.ok ? 'ok' : 'error'} role="status">{message.text}</p>}
    </section>
  );
}
