import type {YearItem} from './years';

/** Only the curated prefix belongs on the question face. Never expose a dated explanation. */
export function yearContext(item: Pick<YearItem, 'explanation'>): string {
  const match = /^補足：([^\n]+)/u.exec(item.explanation);
  if (!match) return '';
  const note = match[1].trim();
  if (/[0-9０-９]+\s*(?:年|世紀)|紀元前|前\s*[0-9０-９]+/u.test(note)) return '';
  return note;
}
