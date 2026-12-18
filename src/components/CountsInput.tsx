import { Checkbox, InputNumber } from 'antd';

/** "India: 2; USA: 1" ⇄ {India: 2, USA: 1} — how BimaSetu holds a pick-with-count answer (L1 #1). */
export function parseCounts(v?: string | null): Record<string, number> {
  const out: Record<string, number> = {};
  String(v || '')
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean)
    .forEach((p) => {
      const i = p.lastIndexOf(':');
      const name = (i >= 0 ? p.slice(0, i) : p).trim();
      const n = i >= 0 ? Number(p.slice(i + 1).trim()) : 1;
      if (name) out[name] = Number.isFinite(n) ? n : 1;
    });
  return out;
}

export function formatCounts(m: Record<string, number>): string {
  return Object.entries(m)
    .map(([k, n]) => `${k}: ${n}`)
    .join('; ');
}

/**
 * Locations of subsidiaries / business locations, as on the website: tick each place and give how many there are.
 * Places already answered but no longer on the list stay, so nothing the customer said is lost.
 */
export default function CountsInput({
  options,
  value,
  onChange,
  disabled,
}: {
  options: string[];
  value?: string | null;
  onChange?: (v: string | null) => void;
  disabled?: boolean;
}) {
  const picked = parseCounts(value);
  const names = [
    ...options,
    ...Object.keys(picked).filter((k) => !options.includes(k)),
  ];
  const set = (next: Record<string, number>) =>
    onChange?.(Object.keys(next).length ? formatCounts(next) : null);
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-solid border-neutral-200 p-3">
      {names.map((name) => {
        const on = picked[name] !== undefined;
        return (
          <div key={name} className="flex items-center justify-between gap-3">
            <Checkbox
              checked={on}
              disabled={disabled}
              onChange={(e) => {
                const next = { ...picked };
                if (e.target.checked) next[name] = next[name] || 1;
                else delete next[name];
                set(next);
              }}
            >
              {name}
            </Checkbox>
            <InputNumber
              size="small"
              min={1}
              precision={0}
              disabled={disabled || !on}
              value={on ? picked[name] : null}
              placeholder="How many"
              onChange={(n) => set({ ...picked, [name]: Number(n) || 1 })}
            />
          </div>
        );
      })}
    </div>
  );
}
