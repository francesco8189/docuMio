export type DetectionSource = "regex" | "manuale" | "ai";

export interface PiiDetection {
  type: string;
  label: string;
  value: string;
  start: number;
  end: number;
  priority: number;
  source: "regex";
}

type MatchCleaner = (value: string) => string;
type MatchValidator = (value: string) => boolean;

interface DetectionRule {
  type: string;
  label: string;
  priority: number;
  regex: RegExp;
  group?: number;
  clean?: MatchCleaner;
  validate?: MatchValidator;
}

const cleanTrailingPunctuation = (value: string): string =>
  value.replace(/[\s.,;:!?\)\]\}]+$/g, "").trim();

const cleanTrailingDelimiters = (value: string): string =>
  value.replace(/[\s,;:!?\)\]\}]+$/g, "").trim();

const cleanCompactCode = (value: string): string =>
  value.toUpperCase().replace(/^[^A-Z0-9]+|[^A-Z0-9]+$/g, "").trim();

const compactAlphaNumeric = (value: string): string =>
  value.toUpperCase().replace(/[\s-]/g, "");

const compactDigits = (value: string): string => value.replace(/\D/g, "");

const validateEmail = (value: string): boolean => {
  const email = cleanTrailingPunctuation(value).toLowerCase();
  if (email.length > 254 || !/^[^@\s]{1,64}@[^@\s]{1,253}$/.test(email)) return false;

  const separator = email.lastIndexOf("@");
  const local = email.slice(0, separator);
  const domain = email.slice(separator + 1);
  if (!local || !domain || local.includes("..") || domain.includes("..")) return false;

  const labels = domain.split(".");
  return labels.length >= 2
    && labels.every((part) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part))
    && /^[a-z]{2,63}$/.test(labels[labels.length - 1] ?? "");
};

const fiscalCodeShape = (value: string): boolean =>
  /^[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-EHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/.test(
    compactAlphaNumeric(value),
  );

const FISCAL_ODD_VALUES: Record<string, number> = {
  "0": 1, "1": 0, "2": 5, "3": 7, "4": 9,
  "5": 13, "6": 15, "7": 17, "8": 19, "9": 21,
  A: 1, B: 0, C: 5, D: 7, E: 9, F: 13, G: 15,
  H: 17, I: 19, J: 21, K: 2, L: 4, M: 18, N: 20,
  O: 11, P: 3, Q: 6, R: 8, S: 12, T: 14, U: 16,
  V: 10, W: 22, X: 25, Y: 24, Z: 23,
};

const fiscalEvenValue = (character: string): number =>
  /\d/.test(character) ? Number(character) : character.charCodeAt(0) - 65;

const validateItalianFiscalCode = (value: string): boolean => {
  const code = compactAlphaNumeric(value);
  if (!fiscalCodeShape(code)) return false;

  let sum = 0;
  for (let index = 0; index < 15; index += 1) {
    const character = code[index];
    sum += index % 2 === 0
      ? (FISCAL_ODD_VALUES[character] ?? Number.NaN)
      : fiscalEvenValue(character);
  }

  return Number.isFinite(sum) && code[15] === String.fromCharCode(65 + (sum % 26));
};

const ibanShape = (value: string): boolean => {
  const iban = compactAlphaNumeric(value);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban) || iban.length > 34) return false;
  return !iban.startsWith("IT") || /^IT\d{2}[A-Z]\d{10}[A-Z0-9]{12}$/.test(iban);
};

const validateIban = (value: string): boolean => {
  const iban = compactAlphaNumeric(value);
  if (!ibanShape(iban)) return false;

  const rearranged = `${iban.slice(4)}${iban.slice(0, 4)}`;
  let remainder = 0;
  for (const character of rearranged) {
    const numeric = /\d/.test(character)
      ? character
      : String(character.charCodeAt(0) - 55);
    for (const digit of numeric) remainder = (remainder * 10 + Number(digit)) % 97;
  }
  return remainder === 1;
};

const validateItalianVat = (value: string): boolean => {
  const digits = compactDigits(value);
  if (!/^\d{11}$/.test(digits) || /^(\d)\1{10}$/.test(digits)) return false;

  let sum = 0;
  for (let index = 0; index < 10; index += 1) {
    let number = Number(digits[index]);
    if (index % 2 === 1) {
      number *= 2;
      if (number > 9) number -= 9;
    }
    sum += number;
  }
  return (10 - (sum % 10)) % 10 === Number(digits[10]);
};

const luhnCheck = (value: string): boolean => {
  const digits = compactDigits(value);
  if (!/^\d{13,19}$/.test(digits) || /^(\d)\1+$/.test(digits)) return false;

  let sum = 0;
  let doubleDigit = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let number = Number(digits[index]);
    if (doubleDigit) {
      number *= 2;
      if (number > 9) number -= 9;
    }
    sum += number;
    doubleDigit = !doubleDigit;
  }
  return sum % 10 === 0;
};

const validateUrl = (value: string): boolean => {
  let url = cleanTrailingPunctuation(value);
  if (/^www\./i.test(url)) url = `https://${url}`;
  try {
    const parsed = new URL(url);
    return ["http:", "https:"].includes(parsed.protocol) && parsed.hostname.includes(".");
  } catch {
    return false;
  }
};

const validateItalianPhone = (value: string): boolean => {
  const digits = compactDigits(value);
  const national = digits.startsWith("0039")
    ? digits.slice(4)
    : digits.startsWith("39") && digits.length > 10
      ? digits.slice(2)
      : digits;

  if (!/^\d{6,11}$/.test(national) || /^(\d)\1+$/.test(national)) return false;
  return /^(?:0\d|3\d|8\d)/.test(national);
};

const validateDate = (value: string): boolean => {
  const match = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})$/.exec(value.trim());
  if (!match) return false;

  const day = Number(match[1]);
  const month = Number(match[2]);
  let year = Number(match[3]);
  if (year < 100) year += year >= 30 ? 1900 : 2000;
  if (year < 1900 || year > 2100) return false;

  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
};

const validateIpv6 = (value: string): boolean => {
  const candidate = value.trim().toLowerCase();
  if (!candidate.includes(":") || !/[0-9a-f]/.test(candidate)) return false;

  const doubleColonCount = (candidate.match(/::/g) ?? []).length;
  if (doubleColonCount > 1) return false;

  const parts = candidate.split(":");
  if (doubleColonCount === 0 && parts.length !== 8) return false;
  if (doubleColonCount === 1 && parts.length > 8) return false;
  return parts.every((part) => part === "" || /^[0-9a-f]{1,4}$/.test(part));
};

const validateCap = (value: string): boolean => {
  const digits = compactDigits(value);
  return /^\d{5}$/.test(digits) && digits !== "00000";
};

const validateLatitude = (value: string): boolean => {
  const number = Number(value.replace(",", "."));
  return Number.isFinite(number) && number >= -90 && number <= 90;
};

const validateLongitude = (value: string): boolean => {
  const number = Number(value.replace(",", "."));
  return Number.isFinite(number) && number >= -180 && number <= 180;
};

const PERSON_WORD = String.raw`[\p{Lu}][\p{L}'’.-]+`;
const PERSON_VALUE = String.raw`${PERSON_WORD}(?:\s+${PERSON_WORD}){1,3}`;
const PLACE_VALUE = String.raw`[\p{Lu}][\p{L}'’.-]+(?:\s+[\p{Lu}][\p{L}'’.-]+){0,3}`;
const ORGANIZATION_VALUE = String.raw`[\p{L}\d][\p{L}\d&'’.,()\/-]*(?:\s+[\p{L}\d][\p{L}\d&'’.,()\/-]*){0,7}`;
const ADDRESS_VALUE = String.raw`(?:via|viale|corso|piazza|piazzale|largo|vicolo|strada|localit(?:à|a)|loc\.)\s+[\p{L}'’.-]+(?:\s+[\p{L}'’.-]+){0,8}(?:\s*,?\s*(?:n(?:umero)?\.?\s*)?\d+[A-Z]?(?:\/[A-Z0-9]+)?)`;

const rules: DetectionRule[] = [
  // Credenziali e segreti: hanno la precedenza assoluta sugli altri codici.
  {
    type: "jwt",
    label: "token",
    priority: 160,
    regex: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
  },
  {
    type: "secret",
    label: "credenziale",
    priority: 159,
    regex: /\b(?:password|passwd|pwd|token|api[_\s-]?key|secret|chiave[_\s-]?api|bearer)\b\s*[:=]\s*["']?([A-Z0-9_./+=:-]{6,})/gi,
    group: 1,
    clean: cleanTrailingPunctuation,
  },
  {
    type: "pec",
    label: "pec",
    priority: 155,
    regex: /(?:pec|posta\s+elettronica\s+certificata)\s*[:=]?\s*([A-Z0-9.!#$%&'*+\/?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,63})\b/gi,
    group: 1,
    validate: validateEmail,
  },
  {
    type: "pec",
    label: "pec",
    priority: 154,
    regex: /\b[A-Z0-9.!#$%&'*+\/?^_`{|}~-]+@[A-Z0-9.-]+\.(?:pec\.it|legalmail\.it|postecert\.it|cert\.legalmail\.it)\b/gi,
    validate: validateEmail,
  },
  {
    type: "email",
    label: "email",
    priority: 152,
    regex: /\b[A-Z0-9.!#$%&'*+\/?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,63}\b/gi,
    validate: validateEmail,
  },

  // Codici italiani: match contestuale tollerante + match libero con checksum.
  {
    type: "codfisc",
    label: "cod fisc",
    priority: 150,
    regex: /(?:codice\s+fiscale|cod\.?\s*fisc\.?|c\.?\s*f\.?)\s*[:=]?\s*([A-Z]{6}[0-9LMNPQRSTUV]{2}[A-EHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z])/gi,
    group: 1,
    clean: cleanCompactCode,
    validate: fiscalCodeShape,
  },
  {
    type: "codfisc",
    label: "cod fisc",
    priority: 149,
    regex: /(^|[^A-Z0-9])([A-Z]{6}[0-9LMNPQRSTUV]{2}[A-EHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z])(?![A-Z0-9])/gi,
    group: 2,
    clean: cleanCompactCode,
    validate: validateItalianFiscalCode,
  },
  {
    type: "iban",
    label: "iban",
    priority: 148,
    regex: /\b(?:iban)\b\s*[:=]?\s*((?:[A-Z]{2}\s*\d{2})(?:[\s-]*[A-Z0-9]){11,30})/gi,
    group: 1,
    clean: cleanCompactCode,
    validate: ibanShape,
  },
  {
    type: "iban",
    label: "iban",
    priority: 147,
    regex: /(^|[^A-Z0-9])((?:IT\s?\d{2}\s?[A-Z](?:[\s-]?\d){10}(?:[\s-]?[A-Z0-9]){12})|(?:[A-Z]{2}\d{2}(?:[\s-]?[A-Z0-9]){11,30}))(?![A-Z0-9])/gi,
    group: 2,
    clean: cleanCompactCode,
    validate: validateIban,
  },
  {
    type: "piva",
    label: "p iva",
    priority: 146,
    regex: /(?:p\.?\s*iva|partita\s+iva|vat(?:\s+number)?)\s*[:=]?\s*(?:IT\s*)?(\d{11})/gi,
    group: 1,
    validate: (value) => /^\d{11}$/.test(compactDigits(value)),
  },
  {
    type: "piva",
    label: "p iva",
    priority: 145,
    regex: /\bIT\s?\d{11}\b/gi,
    validate: validateItalianVat,
  },
  {
    type: "carta",
    label: "carta",
    priority: 144,
    regex: /\b(?:\d[ -]*?){13,19}\b/g,
    validate: luhnCheck,
  },
  {
    type: "bic",
    label: "bic swift",
    priority: 143,
    regex: /(?:bic|swift)\s*[:=]?\s*([A-Z]{4}[A-Z]{2}[A-Z0-9]{2}(?:[A-Z0-9]{3})?)/gi,
    group: 1,
    clean: cleanCompactCode,
    validate: (value) => /^[A-Z]{6}[A-Z0-9]{2}(?:[A-Z0-9]{3})?$/.test(compactAlphaNumeric(value)),
  },

  // Rete e identificativi tecnici.
  {
    type: "ip",
    label: "ip",
    priority: 140,
    regex: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g,
  },
  {
    type: "ipv6",
    label: "ip",
    priority: 139,
    regex: /(^|[^A-F0-9:])((?:[A-F0-9]{0,4}:){2,7}[A-F0-9]{0,4})(?![A-F0-9:])/gi,
    group: 2,
    validate: validateIpv6,
  },
  {
    type: "mac",
    label: "mac",
    priority: 138,
    regex: /\b(?:[0-9A-F]{2}[:-]){5}[0-9A-F]{2}\b/gi,
  },
  {
    type: "uuid",
    label: "uuid",
    priority: 137,
    regex: /\b[0-9A-F]{8}-[0-9A-F]{4}-[1-5][0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}\b/gi,
  },
  {
    type: "url",
    label: "url",
    priority: 136,
    regex: /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi,
    clean: cleanTrailingPunctuation,
    validate: validateUrl,
  },

  // Documenti e numeri pratica: richiedono sempre una parola di contesto.
  {
    type: "documento",
    label: "documento",
    priority: 134,
    regex: /(?:carta\s+d['’]?identit(?:à|a)|cie|passaporto|patente|tessera\s+sanitaria|permesso\s+di\s+soggiorno)\s*(?:n(?:umero)?\.?|numero|codice)?\s*[:=]?\s*([A-Z0-9][A-Z0-9./-]{4,24})/gi,
    group: 1,
    clean: cleanTrailingPunctuation,
  },
  {
    type: "pratica",
    label: "pratica",
    priority: 133,
    regex: /(?:numero|n\.?|codice)?\s*(?:pratica|protocollo|contratto|polizza|sinistro|cliente|utente|matricola|fascicolo|ticket)\s*(?:n(?:umero)?\.?)?\s*[:=]?\s*([A-Z0-9][A-Z0-9._\/-]{3,30})/gi,
    group: 1,
    clean: cleanTrailingPunctuation,
  },
  {
    type: "targa",
    label: "targa",
    priority: 132,
    regex: /(?:targa|veicolo\s+targato)\s*[:=]?\s*([A-Z]{2}\s*\d{3}\s*[A-Z]{2}|[A-Z]{2}\s*\d{5}|[A-Z]{1,2}\s*\d{4,6})\b/gi,
    group: 1,
    clean: cleanCompactCode,
  },
  {
    type: "catasto",
    label: "catasto",
    priority: 131,
    regex: /(?:foglio|particella|mappale|subalterno|sub\.)\s*[:=]?\s*([A-Z0-9][A-Z0-9\/-]{0,12})/gi,
    group: 1,
    clean: cleanTrailingPunctuation,
  },

  // Telefono e indirizzo: formato forte o parola di contesto.
  {
    type: "telefono",
    label: "telefono",
    priority: 128,
    regex: /(?:telefono|tel\.?|cellulare|cell\.?|mobile|fax)\s*[:=]?\s*((?:\+|00)?39[\s./-]*)?(\(?0?\d{2,4}\)?[\s./-]*\d(?:[\s./-]*\d){5,9})/gi,
    group: 0,
    clean: (value) => value.replace(/^(?:telefono|tel\.?|cellulare|cell\.?|mobile|fax)\s*[:=]?\s*/i, "").trim(),
    validate: validateItalianPhone,
  },
  {
    type: "telefono",
    label: "telefono",
    priority: 127,
    regex: /(?:\+39|0039)[\s./-]*(?:\(?\d{2,4}\)?[\s./-]*)?\d(?:[\s./-]*\d){6,9}\b/g,
    validate: validateItalianPhone,
  },
  {
    type: "indirizzo",
    label: "indirizzo",
    priority: 126,
    regex: new RegExp(`\\b(${ADDRESS_VALUE})`, "giu"),
    group: 1,
    clean: cleanTrailingPunctuation,
  },
  {
    type: "cap",
    label: "cap",
    priority: 125,
    regex: /\b(?:cap|codice\s+postale)\s*[:=]?\s*(\d{5})\b/gi,
    group: 1,
    validate: validateCap,
  },

  // Dati contestuali: più prudenti per limitare falsi positivi.
  {
    type: "persona",
    label: "persona",
    priority: 122,
    regex: new RegExp(`(?:sig(?:nor|nora)?\\.?|dott(?:or|oressa)?\\.?|avv\\.?|ing\\.?|geom\\.?|arch\\.?|prof\\.?)\\s+(${PERSON_VALUE})`, "gu"),
    group: 1,
  },
  {
    type: "persona",
    label: "persona",
    priority: 121,
    regex: new RegExp(`(?:nome(?:\\s+e\\s+cognome)?|cognome|intestatario|richiedente|contraente|assistito|paziente|dipendente)\\s*[:=]\\s*(${PERSON_VALUE})`, "giu"),
    group: 1,
  },
  {
    type: "luogo",
    label: "citta",
    priority: 120,
    regex: new RegExp(`(?:nato|nata|residente|domiciliato|domiciliata)\\s+(?:a|in)\\s+(${PLACE_VALUE})`, "gu"),
    group: 1,
  },
  {
    type: "luogo",
    label: "citta",
    priority: 119,
    regex: new RegExp(`(?:comune|citt(?:à|a)|localit(?:à|a)|luogo\\s+di\\s+nascita)\\s*(?:di)?\\s*[:=]?\\s*(${PLACE_VALUE})`, "giu"),
    group: 1,
  },
  {
    type: "organizzazione",
    label: "azienda",
    priority: 118,
    regex: new RegExp(`(?:ragione\\s+sociale|societ(?:à|a)|azienda|ditta|ente|datore\\s+di\\s+lavoro)\\s*[:=]\\s*(${ORGANIZATION_VALUE})`, "giu"),
    group: 1,
    clean: cleanTrailingDelimiters,
  },
  {
    type: "data_nascita",
    label: "data nascita",
    priority: 117,
    regex: /(?:data\s+di\s+nascita\s*[:=]?|(?:nato|nata)(?:\s+a\s+[\p{L}'’.-]+(?:\s+[\p{L}'’.-]+){0,3})?\s+il)\s*(\d{1,2}[\/.-]\d{1,2}[\/.-](?:\d{4}|\d{2}))/giu,
    group: 1,
    validate: validateDate,
  },
  {
    type: "data",
    label: "data",
    priority: 65,
    regex: /\b\d{1,2}[\/.-]\d{1,2}[\/.-](?:\d{4}|\d{2})\b/g,
    validate: validateDate,
  },
  {
    type: "coordinate",
    label: "coordinate",
    priority: 116,
    regex: /(?:lat(?:itudine)?\s*[:=]?\s*)(-?\d{1,2}(?:[.,]\d+)?)\s*[,; ]+\s*(?:lon(?:gitudine)?\s*[:=]?\s*)(-?\d{1,3}(?:[.,]\d+)?)/gi,
    group: 0,
    validate: (value) => {
      const match = /(-?\d{1,2}(?:[.,]\d+)?)[\s\S]*?(-?\d{1,3}(?:[.,]\d+)?)\s*$/.exec(value);
      return !!match && validateLatitude(match[1]) && validateLongitude(match[2]);
    },
  },
];

const detectionFromMatch = (
  text: string,
  match: RegExpExecArray,
  rule: DetectionRule,
): PiiDetection | null => {
  const full = match[0] ?? "";
  const rawValue = rule.group === undefined ? full : (match[rule.group] ?? "");
  if (!rawValue) return null;

  const value = (rule.clean ? rule.clean(rawValue) : rawValue.trim());
  if (!value || (rule.validate && !rule.validate(value))) return null;

  let relativeStart = full.indexOf(rawValue);
  if (relativeStart < 0) relativeStart = full.toLocaleLowerCase("it-IT").indexOf(rawValue.toLocaleLowerCase("it-IT"));
  if (relativeStart < 0) relativeStart = 0;

  const cleanedOffset = rawValue.indexOf(value);
  if (cleanedOffset > 0) relativeStart += cleanedOffset;

  const start = match.index + relativeStart;
  const end = start + value.length;
  if (start < 0 || end > text.length || start >= end) return null;

  return {
    type: rule.type,
    label: rule.label,
    value,
    start,
    end,
    priority: rule.priority,
    source: "regex",
  };
};

const overlaps = (left: PiiDetection, right: PiiDetection): boolean =>
  left.start < right.end && left.end > right.start;

const insertByStart = (accepted: PiiDetection[], item: PiiDetection): void => {
  let low = 0;
  let high = accepted.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (accepted[middle].start < item.start) low = middle + 1;
    else high = middle;
  }
  accepted.splice(low, 0, item);
};

const resolveOverlaps = (found: PiiDetection[]): PiiDetection[] => {
  const accepted: PiiDetection[] = [];
  const ordered = found.slice().sort((left, right) =>
    right.priority - left.priority
    || (right.end - right.start) - (left.end - left.start)
    || left.start - right.start,
  );

  for (const item of ordered) {
    let low = 0;
    let high = accepted.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (accepted[middle].start < item.start) low = middle + 1;
      else high = middle;
    }

    const previous = accepted[low - 1];
    const next = accepted[low];
    if ((previous && overlaps(previous, item)) || (next && overlaps(next, item))) continue;
    insertByStart(accepted, item);
  }

  return accepted;
};

export const detectSensitiveData = (text: string): PiiDetection[] => {
  if (!text) return [];

  const found: PiiDetection[] = [];
  for (const rule of rules) {
    rule.regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = rule.regex.exec(text)) !== null) {
      const detection = detectionFromMatch(text, match, rule);
      if (detection) found.push(detection);
      if (match[0] === "") rule.regex.lastIndex += 1;
    }
  }

  return resolveOverlaps(found);
};

export const normalizeDetectionSource = (source: unknown): DetectionSource => {
  const normalized = String(source ?? "").trim().toLocaleLowerCase("it-IT");
  if (normalized === "regex") return "regex";
  if (["ai", "ia", "local-ai", "local_ai", "bert"].includes(normalized)) return "ai";
  return "manuale";
};
