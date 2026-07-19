import type { Replacement } from "../domain/models";

export const normalizeText = (value: string): string =>
  value.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();

export const countOccurrences = (text: string, term: string): number => {
  const cleanTerm = normalizeText(term);
  if (!cleanTerm) return 0;
  const escaped = cleanTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return (text.match(new RegExp(escaped, "giu")) ?? []).length;
};

export const replaceAllLiteral = (text: string, from: string, to: string): string => {
  const escaped = from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.replace(new RegExp(escaped, "giu"), to);
};

export const restoreAll = (text: string, replacements: Replacement[]): string =>
  [...replacements]
    .sort((a, b) => b.to.length - a.to.length)
    .reduce((result, item) => replaceAllLiteral(result, item.to, item.from), text);
