import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useCity } from "../lib/city";
import { fetchAreaLabels, labelsMatching } from "../lib/pubs";

/** Home area: type and pick from our own area list ("Borough · SE1"), matched in this browser. Typing anything else
 *  still works (it's only kept here). Arrow keys and Enter work, like any autocomplete. */
export function AreaPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { city } = useCity();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const labels = useQuery({ queryKey: ["area_labels", city.id], queryFn: () => fetchAreaLabels(city), staleTime: 60 * 60_000 });
  const matches = labelsMatching(labels.data ?? [], value);
  const show = open && matches.length > 0 && !matches.includes(value);
  const pick = (v: string) => { onChange(v); setOpen(false); };
  return (
    <div className="area-picker">
      <input role="combobox" aria-label="Home area" aria-expanded={show} aria-controls={`${id}-list`} aria-autocomplete="list"
        aria-activedescendant={show ? `${id}-${active}` : undefined} placeholder="e.g. Clapham or SW4" value={value} autoComplete="off"
        onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(0); }} onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!show) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, matches.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          else if (e.key === "Enter") { e.preventDefault(); pick(matches[active]); }
          else if (e.key === "Escape") setOpen(false);
        }} />
      {show && (
        <ul id={`${id}-list`} role="listbox" aria-label="Areas" className="area-list">
          {matches.map((m, i) => (
            <li key={m} id={`${id}-${i}`} role="option" aria-selected={i === active} className={i === active ? "on" : ""}
              onMouseDown={(e) => { e.preventDefault(); pick(m); }}>{m}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
