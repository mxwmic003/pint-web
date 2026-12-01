import { direction, percentText } from "../lib/format";

/** "+1.2%" in a coloured pill. Red = dearer, green = cheaper (the drinker's view, like the app). */
export function ChangePill({ percent }: { percent: number }) {
  return <span className={`pill ${direction(percent)}`}>{percentText(percent)}</span>;
}
