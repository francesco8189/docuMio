export interface Detection {
  type: string;
  label: string;
  value: string;
}

const rules: Array<{ type: string; label: string; regex: RegExp }> = [
  { type: "email", label: "email", regex: /\b[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi },
  { type: "codfisc", label: "cod_fisc", regex: /\b[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-EHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]\b/gi },
  { type: "iban", label: "iban", regex: /\b[A-Z]{2}\d{2}[A-Z0-9 ]{11,30}\b/gi },
  { type: "ip", label: "ip", regex: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g },
  { type: "url", label: "url", regex: /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi },
];

export function detectSensitiveData(text: string): Detection[] {
  const seen = new Set<string>();
  const detections: Detection[] = [];

  for (const rule of rules) {
    rule.regex.lastIndex = 0;
    for (const match of text.matchAll(rule.regex)) {
      const value = match[0].trim();
      const key = `${rule.type}:${value.toLocaleLowerCase("it-IT")}`;
      if (seen.has(key)) continue;
      seen.add(key);
      detections.push({ type: rule.type, label: rule.label, value });
    }
  }

  return detections;
}
