import type { SyncStatus } from '../lib/sync';

function time(ms: number): string {
  return new Date(ms).toLocaleTimeString('da-DK', { hour: '2-digit', minute: '2-digit' });
}

/** Viser hvor og hvornår data senest blev gemt. */
export function SaveStatus({ status }: { status: SyncStatus }) {
  let text: string;
  let tone = '';
  switch (status.kind) {
    case 'connecting':
      text = 'Forbinder …';
      break;
    case 'saving':
      text = 'Gemmer …';
      break;
    case 'saved':
      text = `Gemt i din konto ${time(status.at)}`;
      tone = 'ok';
      break;
    case 'error':
      text = `${status.message}. Gemt på denne enhed.`;
      tone = 'error';
      break;
    default:
      text = 'Gemt på denne enhed';
  }
  return <p className={`save-status ${tone}`} role="status">{text}</p>;
}
