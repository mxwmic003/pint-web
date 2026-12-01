import { typesToShow } from "../lib/drinkTypes";

/** All · Lager · Pale Ale · Ale · Stout · Cider · Alcohol-free (only types with drinks right now) */
export function TypeFilterBar({ selected, available, onChange }: {
  selected: string;
  available: (string | null)[];
  onChange: (value: string) => void;
}) {
  const types = typesToShow(available, selected);
  if (types.length === 0) return null;
  const chip = (title: string, value: string) => (
    <button key={title} className={`chip ${selected === value ? "on" : ""}`} aria-pressed={selected === value}
      onClick={() => onChange(value)}>
      {title}
    </button>
  );
  return (
    <div className="chips" role="group" aria-label="Drink type">
      {chip("All", "")}
      {types.map((t) => chip(t, t))}
    </div>
  );
}
