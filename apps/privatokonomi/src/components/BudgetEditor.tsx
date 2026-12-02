import { toMonthly } from '../lib/budget';
import { emptyBudgetItem } from '../lib/defaults';
import { formatKr } from '../lib/format';
import { FREQUENCY_LABELS, type BudgetItem, type Frequency } from '../lib/types';
import { NumberInput } from './NumberInput';

interface Props {
  title: string;
  items: BudgetItem[];
  categories: string[];
  onChange: (items: BudgetItem[]) => void;
}

export function BudgetEditor({ title, items, categories, onChange }: Props) {
  const set = (id: string, patch: Partial<BudgetItem>) =>
    onChange(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const listId = `cat-${title}`;
  const total = items.reduce((s, i) => s + toMonthly(i.amount, i.frequency), 0);

  return (
    <section className="card">
      <div className="row space">
        <h2>{title}</h2>
        <strong>{formatKr(total)} / md.</strong>
      </div>
      <datalist id={listId}>
        {categories.map((c) => <option key={c} value={c} />)}
      </datalist>
      <div className="table-wrap">
        <table className="edit-table">
          <thead>
            <tr>
              <th>Navn</th>
              <th>Beløb</th>
              <th>Hyppighed</th>
              <th>Kategori</th>
              <th className="num">Pr. md.</th>
              <th aria-label="Handlinger" />
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id}>
                <td>
                  <input aria-label="Navn" value={i.name} placeholder="Beskrivelse" onChange={(e) => set(i.id, { name: e.target.value })} />
                </td>
                <td>
                  <NumberInput label="Beløb" value={i.amount} min={0} suffix="kr." onChange={(amount) => set(i.id, { amount })} />
                </td>
                <td>
                  <select aria-label="Hyppighed" value={i.frequency} onChange={(e) => set(i.id, { frequency: e.target.value as Frequency })}>
                    {Object.entries(FREQUENCY_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                </td>
                <td>
                  <input aria-label="Kategori" list={listId} value={i.category} onChange={(e) => set(i.id, { category: e.target.value })} />
                </td>
                <td className="num">{formatKr(toMonthly(i.amount, i.frequency))}</td>
                <td>
                  <button type="button" className="icon" aria-label={`Slet ${i.name}`} onClick={() => onChange(items.filter((x) => x.id !== i.id))}>✕</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" onClick={() => onChange([...items, emptyBudgetItem(categories[0])])}>+ Tilføj post</button>
    </section>
  );
}
