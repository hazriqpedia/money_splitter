const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** The local calendar day of a timestamp, as `<input type="date">` wants it (YYYY-MM-DD). */
export const toDateInputValue = (iso: string): string => {
  const d = new Date(iso);
  return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** Moves a timestamp to another local day, keeping its time of day. Unusable input leaves it unchanged. */
export const withDate = (iso: string, day: string): string => {
  const match = /^([1-9]\d{3})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return iso;
  const d = new Date(iso);
  d.setFullYear(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return d.toISOString();
};
