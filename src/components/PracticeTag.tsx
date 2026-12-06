/** "PRACTICE · Pint Credits, not real money": on every practice screen, in the practice colour (the app's PracticeTag) */
export function PracticeTag({ text = "PRACTICE · Pint Credits, not real money" }: { text?: string }) {
  return <span className="practice-tag" data-testid="practice-tag">{text}</span>;
}
