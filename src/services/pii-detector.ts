import {
  ITALIAN_CAPITALS,
  ITALIAN_MUNICIPALITIES,
  ITALIAN_PROVINCES,
  ITALIAN_REGIONS,
} from "../data/italian-places";

export type DetectionSource = "regex" | "manuale";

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

const LABEL = {
  persona: "persona",
  email: "email",
  pec: "pec",
  data: "data",
  dataNascita: "data_nascita",
  citta: "città",
  localita: "località",
  indirizzo: "indirizzo",
  telefono: "telefono",
  codiceFiscale: "codice_fiscale",
  partitaIva: "partita_iva",
  iban: "iban",
  carta: "carta",
  documento: "documento",
  targa: "targa",
  azienda: "azienda",
  cap: "cap",
  account: "account",
  credenziale: "credenziale",
  token: "token",
  ip: "ip",
  mac: "mac",
  url: "url",
  uuid: "uuid",
  coordinate: "coordinate",
  bic: "bic_swift",
  importo: "importo",
} as const;

const cleanTrailingPunctuation = (value: string): string =>
  value.replace(/[\s.,;:!?\)\]\}]+$/g, "").trim();

const cleanTrailingDelimiters = (value: string): string =>
  value.replace(/[\s,;:!?\)\]\}]+$/g, "").trim();

const cleanCompactCode = (value: string): string =>
  value.toUpperCase().replace(/^[^A-Z0-9]+|[^A-Z0-9]+$/g, "").trim();

const compactAlphaNumeric = (value: string): string =>
  value.toUpperCase().replace(/[\s-]/g, "");

const compactDigits = (value: string): string => value.replace(/\D/g, "");

const normalizeLookup = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’`]/g, "'")
    .replace(/[‐‑‒–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("it-IT");

const makeLookupSet = (values: readonly string[]): Set<string> =>
  new Set(values.map(normalizeLookup));

const municipalitySet = makeLookupSet(ITALIAN_MUNICIPALITIES);
const regionSet = makeLookupSet(ITALIAN_REGIONS);
const provinceSet = makeLookupSet(ITALIAN_PROVINCES);
const capitalSet = makeLookupSet(ITALIAN_CAPITALS);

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

// Lunghezze ufficiali più comuni. Per paesi non presenti viene comunque usato
// il checksum MOD-97, quindi gli IBAN validi restano riconoscibili.
const IBAN_LENGTH_BY_COUNTRY: Readonly<Record<string, number>> = {
  AD: 24, AE: 23, AL: 28, AT: 20, AZ: 28, BA: 20, BE: 16, BG: 22,
  BH: 22, BR: 29, BY: 28, CH: 21, CR: 22, CY: 28, CZ: 24, DE: 22,
  DK: 18, DO: 28, EE: 20, EG: 29, ES: 24, FI: 18, FO: 18, FR: 27,
  GB: 22, GE: 22, GI: 23, GL: 18, GR: 27, GT: 28, HR: 21, HU: 28,
  IE: 22, IL: 23, IQ: 23, IS: 26, IT: 27, JO: 30, KW: 30, KZ: 20,
  LB: 28, LC: 32, LI: 21, LT: 20, LU: 20, LV: 21, MC: 27, MD: 24,
  ME: 22, MK: 19, MR: 27, MT: 31, MU: 30, NL: 18, NO: 15, OM: 23,
  PK: 24, PL: 28, PS: 29, PT: 25, QA: 29, RO: 24, RS: 22, SA: 24,
  SC: 31, SE: 24, SI: 19, SK: 24, SM: 27, ST: 25, SV: 28, TL: 23,
  TN: 24, TR: 26, UA: 29, VA: 22, VG: 24, XK: 20,
};

const hasIbanLabelBefore = (text: string, start: number): boolean =>
  /\biban(?:\s*(?:n(?:umero)?\.?))?\s*[:=]?\s*$/iu.test(
    text.slice(Math.max(0, start - 30), start),
  );

const scanIbanAt = (
  text: string,
  start: number,
  expectedLength?: number,
): { value: string; end: number } | null => {
  let compact = "";
  let end = start;
  let lastAlphaNumericEnd = start;

  while (end < text.length && compact.length < 34) {
    const character = text[end];
    if (/[A-Z0-9]/iu.test(character)) {
      compact += character.toUpperCase();
      end += 1;
      lastAlphaNumericEnd = end;

      if (expectedLength && compact.length === expectedLength) break;
      continue;
    }

    if (/[\s-]/u.test(character)) {
      end += 1;
      continue;
    }
    break;
  }

  if (expectedLength && compact.length !== expectedLength) return null;
  if (!expectedLength && (compact.length < 15 || compact.length > 34)) return null;

  // Un carattere alfanumerico attaccato significa che abbiamo troncato un codice più lungo.
  if (lastAlphaNumericEnd < text.length && /[A-Z0-9]/iu.test(text[lastAlphaNumericEnd])) return null;

  const value = text.slice(start, lastAlphaNumericEnd);
  return ibanShape(value) ? { value, end: lastAlphaNumericEnd } : null;
};

const detectIbans = (text: string): PiiDetection[] => {
  const found: PiiDetection[] = [];
  const starts = /\b[A-Z]{2}[\s-]*\d{2}/giu;
  let match: RegExpExecArray | null;

  while ((match = starts.exec(text)) !== null) {
    const country = match[0].replace(/[\s-]/g, "").slice(0, 2).toUpperCase();
    const expectedLength = IBAN_LENGTH_BY_COUNTRY[country];
    const contextual = hasIbanLabelBefore(text, match.index);
    let candidate = scanIbanAt(text, match.index, expectedLength);

    // Per paesi non mappati proviamo tutte le lunghezze possibili e accettiamo
    // soltanto il prefisso che supera il checksum MOD-97.
    if (!candidate && !expectedLength) {
      for (let length = 15; length <= 34; length += 1) {
        const current = scanIbanAt(text, match.index, length);
        if (current && validateIban(current.value)) {
          candidate = current;
          break;
        }
      }
    }

    if (!candidate) continue;
    if (!contextual && !validateIban(candidate.value)) continue;

    found.push({
      type: "iban",
      label: LABEL.iban,
      value: candidate.value,
      start: match.index,
      end: candidate.end,
      priority: contextual ? 161 : 160,
      source: "regex",
    });

    starts.lastIndex = candidate.end;
  }

  return found;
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

const validateNumericDate = (value: string): boolean => {
  const normalized = value.trim();
  let day: number;
  let month: number;
  let year: number;

  const italian = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})$/.exec(normalized);
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(normalized);
  if (italian) {
    day = Number(italian[1]);
    month = Number(italian[2]);
    year = Number(italian[3]);
    if (year < 100) year += year >= 30 ? 1900 : 2000;
  } else if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else {
    return false;
  }

  if (year < 1900 || year > 2100) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
};

const MONTHS: Record<string, number> = {
  gennaio: 1, febbraio: 2, marzo: 3, aprile: 4, maggio: 5, giugno: 6,
  luglio: 7, agosto: 8, settembre: 9, ottobre: 10, novembre: 11, dicembre: 12,
};

const validateTextDate = (value: string): boolean => {
  const match = /^(\d{1,2})\s+(?:di\s+)?([\p{L}]+)\s+(\d{4})$/iu.exec(value.trim());
  if (!match) return false;
  const day = Number(match[1]);
  const month = MONTHS[normalizeLookup(match[2])];
  const year = Number(match[3]);
  if (!month || year < 1900 || year > 2100) return false;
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

const validateCoordinates = (value: string): boolean => {
  const numbers = value.match(/-?\d{1,3}(?:[.,]\d+)?/g) ?? [];
  if (numbers.length < 2) return false;
  const latitude = Number(numbers[0]!.replace(",", "."));
  const longitude = Number(numbers[1]!.replace(",", "."));
  return Number.isFinite(latitude) && latitude >= -90 && latitude <= 90
    && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
};

const PERSON_WORD = String.raw`[\p{Lu}][\p{L}'’\-]+`;
const PERSON_PARTICLE = String.raw`(?:[Dd](?:e|el|ella|ei|egli|elle|i|a)|[Dd]['’]|[Vv]an|[Vv]on|[Ll]a|[Ll]o)`;
const PERSON_VALUE = String.raw`${PERSON_WORD}(?:[ \t]+(?:${PERSON_PARTICLE}[ \t]+)?${PERSON_WORD}){0,3}`;
const ORGANIZATION_VALUE = String.raw`[\p{L}\d][\p{L}\d&'’.,()\/\-]*(?:[ \t]+[\p{L}\d][\p{L}\d&'’.,()\/\-]*){0,8}`;
const ROAD_PREFIX = String.raw`(?:[Vv]ia|[Vv]iale|[Cc]orso|[Pp]iazza|[Pp]iazzale|[Ll]argo|[Vv]icolo|[Ss]trada|[Cc]ontrada|[Ff]razione|[Bb]orgo|[Ss]alita|[Dd]iscesa|[Ll]ungomare|[Ll]ungarno|[Gg]alleria|[Pp]arco|[Ll]ocalit(?:à|a)|[Ll]oc\.)`;
const ROAD_CONNECTOR = String.raw`(?:di|del|della|dei|degli|delle|da|dal|dalla|al|alla|ai|alle|san|santa|sant['’]?|d['’])`;
const ROAD_TITLE_TOKEN = String.raw`(?:[\p{Lu}][\p{L}'’\-]*|[IVXLCDM]+|\d+(?:°|º)?)`;
const ROAD_TITLE_VALUE = String.raw`${ROAD_PREFIX}\s+(?:(?:${ROAD_CONNECTOR})\s+|${ROAD_CONNECTOR})?${ROAD_TITLE_TOKEN}(?:\s+(?:(?:${ROAD_CONNECTOR})\s+|${ROAD_CONNECTOR})?${ROAD_TITLE_TOKEN}){0,6}(?:\s*,?\s*(?:n(?:umero)?\.?\s*)?\d+[A-Z]?(?:\/[A-Z0-9]+)?)?`;

const MONEY_NUMBER = String.raw`(?:\d{1,3}(?:[.,'’ \u00A0\u202F]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)`;
const MONEY_SPACING = String.raw`[ \t\u00A0\u202F]*`;

const validateMoneyAmount = (value: string): boolean => {
  const symbols = value.match(/[€$]/g) ?? [];
  if (symbols.length !== 1) return false;

  const numeric = value
    .replace(/[€$]/g, "")
    .trim()
    .replace(/[\u00A0\u202F]/g, " ");

  if (!numeric || !/^\d/.test(numeric) || !/\d$/.test(numeric)) return false;

  // Numero non raggruppato, con eventuali uno o due decimali.
  if (/^\d+(?:[.,]\d{1,2})?$/.test(numeric)) return true;

  // Formato italiano/europeo: 1.234,56 oppure 1 234,56.
  if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(numeric)) return true;
  if (/^\d{1,3}(?:[ '’]\d{3})+(?:[.,]\d{1,2})?$/.test(numeric)) return true;

  // Formato anglosassone: 1,234.56.
  return /^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(numeric);
};

const rules: DetectionRule[] = [
  {
    type: "importo", label: LABEL.importo, priority: 159,
    regex: new RegExp(String.raw`(?:€|\$)${MONEY_SPACING}${MONEY_NUMBER}(?!\d|[.,]\d)`, "gu"),
    validate: validateMoneyAmount,
  },
  {
    type: "importo", label: LABEL.importo, priority: 159,
    regex: new RegExp(String.raw`(?<![\d.,])${MONEY_NUMBER}${MONEY_SPACING}(?:€|\$)`, "gu"),
    validate: validateMoneyAmount,
  },
  {
    type: "jwt", label: LABEL.token, priority: 170,
    regex: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
  },
  {
    type: "secret", label: LABEL.credenziale, priority: 169,
    regex: /\b(?:password|passwd|pwd|token|api[_\s-]?key|secret|chiave[_\s-]?api|bearer)\b\s*[:=]\s*["']?([A-Z0-9_./+=:-]{6,})/gi,
    group: 1,
    clean: cleanTrailingPunctuation,
  },
  {
    type: "pec", label: LABEL.pec, priority: 166,
    regex: /(?:pec|posta\s+elettronica\s+certificata)\s*[:=]?\s*([A-Z0-9.!#$%&'*+\/?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,63})\b/gi,
    group: 1,
    validate: validateEmail,
  },
  {
    type: "pec", label: LABEL.pec, priority: 165,
    regex: /\b[A-Z0-9.!#$%&'*+\/?^_`{|}~-]+@[A-Z0-9.-]+\.(?:pec\.it|legalmail\.it|postecert\.it|cert\.legalmail\.it)\b/gi,
    validate: validateEmail,
  },
  {
    type: "email", label: LABEL.email, priority: 164,
    regex: /\b[A-Z0-9.!#$%&'*+\/?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,63}\b/gi,
    validate: validateEmail,
  },
  {
    type: "codfisc", label: LABEL.codiceFiscale, priority: 162,
    regex: /(?:codice\s+fiscale|cod\.?\s*fisc\.?|c\.?\s*f\.?)\s*[:=]?\s*([A-Z]{6}[0-9LMNPQRSTUV]{2}[A-EHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z])/gi,
    group: 1,
    clean: cleanCompactCode,
    validate: fiscalCodeShape,
  },
  {
    type: "codfisc", label: LABEL.codiceFiscale, priority: 161,
    regex: /(^|[^A-Z0-9])([A-Z]{6}[0-9LMNPQRSTUV]{2}[A-EHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z])(?![A-Z0-9])/gi,
    group: 2,
    clean: cleanCompactCode,
    validate: validateItalianFiscalCode,
  },
  {
    type: "piva", label: LABEL.partitaIva, priority: 158,
    regex: /(?:p\.?\s*iva|partita\s+iva|vat(?:\s+number)?)\s*[:=]?\s*((?:IT\s*)?\d{11})/gi,
    group: 1,
    validate: (value) => /^\d{11}$/.test(compactDigits(value)),
  },
  {
    type: "piva", label: LABEL.partitaIva, priority: 157,
    regex: /\bIT\s?\d{11}\b/gi,
    validate: validateItalianVat,
  },
  {
    type: "carta", label: LABEL.carta, priority: 156,
    regex: /\b(?:\d[ -]*?){13,19}\b/g,
    validate: luhnCheck,
  },
  {
    type: "bic", label: LABEL.bic, priority: 155,
    regex: /(?:bic|swift)\s*[:=]?\s*([A-Z]{4}[A-Z]{2}[A-Z0-9]{2}(?:[A-Z0-9]{3})?)/gi,
    group: 1,
    clean: cleanCompactCode,
    validate: (value) => /^[A-Z]{6}[A-Z0-9]{2}(?:[A-Z0-9]{3})?$/.test(compactAlphaNumeric(value)),
  },
  {
    type: "ip", label: LABEL.ip, priority: 152,
    regex: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g,
  },
  {
    type: "ipv6", label: LABEL.ip, priority: 151,
    regex: /(^|[^A-F0-9:])((?:[A-F0-9]{0,4}:){2,7}[A-F0-9]{0,4})(?![A-F0-9:])/gi,
    group: 2,
    validate: validateIpv6,
  },
  {
    type: "mac", label: LABEL.mac, priority: 150,
    regex: /\b(?:[0-9A-F]{2}[:-]){5}[0-9A-F]{2}\b/gi,
  },
  {
    type: "uuid", label: LABEL.uuid, priority: 149,
    regex: /\b[0-9A-F]{8}-[0-9A-F]{4}-[1-5][0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}\b/gi,
  },
  {
    type: "url", label: LABEL.url, priority: 148,
    regex: /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi,
    clean: cleanTrailingPunctuation,
    validate: validateUrl,
  },
  {
    type: "account", label: LABEL.account, priority: 147,
    regex: /(?:username|user|utente|account|profilo|nickname|handle)\s*[:=]?\s*(@?[A-Z0-9._-]{3,40})/gi,
    group: 1,
  },
  {
    type: "account", label: LABEL.account, priority: 146,
    regex: /(^|[^\p{L}\d._-])(@[A-Z0-9_](?:[A-Z0-9._-]{1,28}[A-Z0-9_])?)(?![\p{L}\d._-])/giu,
    group: 2,
  },
  {
    type: "documento", label: LABEL.documento, priority: 144,
    regex: /(?:carta\s+d['’]?identit(?:à|a)|cie|passaporto|patente|tessera\s+sanitaria|permesso\s+di\s+soggiorno)\s*(?:n(?:umero)?\.?|numero|codice)?\s*[:=]?\s*([A-Z0-9][A-Z0-9./-]{4,24})/gi,
    group: 1,
    clean: cleanTrailingPunctuation,
  },
  {
    type: "targa", label: LABEL.targa, priority: 142,
    regex: /(?:targa|veicolo\s+targato)\s*[:=]?\s*([A-Z]{2}\s*\d{3}\s*[A-Z]{2}|[A-Z]{2}\s*\d{5}|[A-Z]{1,2}\s*\d{4,6})\b/gi,
    group: 1,
    clean: cleanCompactCode,
  },
  {
    type: "telefono", label: LABEL.telefono, priority: 138,
    regex: /(?:telefono|tel\.?|cellulare|cell\.?|mobile|fax)\s*[:=]?\s*((?:(?:\+|00)39[\s./-]*)?(?:\(?0?\d{2,4}\)?[\s./-]*)?\d(?:[\s./-]*\d){5,9})/gi,
    group: 1,
    validate: validateItalianPhone,
  },
  {
    type: "telefono", label: LABEL.telefono, priority: 137,
    regex: /(?:\+39|0039)[\s./-]*(?:\(?\d{2,4}\)?[\s./-]*)?\d(?:[\s./-]*\d){6,9}\b/g,
    validate: validateItalianPhone,
  },
  {
    type: "indirizzo", label: LABEL.indirizzo, priority: 136,
    regex: new RegExp(`\\b(${ROAD_PREFIX}\\s+[\\p{L}'’.-]+(?:\\s+[\\p{L}'’.-]+){0,7}\\s*,?\\s*(?:n(?:umero)?\\.?\\s*)?\\d+[A-Z]?(?:\\/[A-Z0-9]+)?)`, "giu"),
    group: 1,
    clean: cleanTrailingPunctuation,
  },
  {
    type: "indirizzo", label: LABEL.indirizzo, priority: 135,
    regex: new RegExp(`\\b(${ROAD_TITLE_VALUE})`, "gu"),
    group: 1,
    clean: cleanTrailingPunctuation,
  },
  {
    type: "cap", label: LABEL.cap, priority: 134,
    regex: /\b(?:cap|codice\s+postale)\s*[:=]?\s*(\d{5})\b/gi,
    group: 1,
    validate: validateCap,
  },
  {
    type: "persona", label: LABEL.persona, priority: 132,
    regex: new RegExp(`(?:sig(?:nor|nora)?\\.?|dott(?:or|oressa)?\\.?|avv\\.?|ing\\.?|geom\\.?|arch\\.?|prof\\.?|gentile|egregio|spett(?:abile)?\\.?)\\s+(${PERSON_VALUE})`, "giu"),
    group: 1,
  },
  {
    type: "persona", label: LABEL.persona, priority: 131,
    regex: new RegExp(`(?:nome(?:\\s+e\\s+cognome)?|cognome|nominativo|intestatario|richiedente|contraente|assistito|paziente|dipendente|cliente|beneficiario|delegato|referente)\\s*[:=]\\s*(${PERSON_VALUE})`, "giu"),
    group: 1,
  },
  {
    type: "persona", label: LABEL.persona, priority: 130,
    regex: new RegExp(`(?:il|la)\\s+sottoscritt[oa]\\s+(${PERSON_VALUE})`, "giu"),
    group: 1,
  },
  {
    type: "persona", label: LABEL.persona, priority: 129,
    regex: new RegExp(`\\bio\\s*,?\\s+(${PERSON_VALUE})(?=\\s*[,;:.]|\\s+(?:dichiaro|comunico|chiedo|residente|nato|nata)\\b)`, "giu"),
    group: 1,
  },
  {
    type: "luogo", label: LABEL.citta, priority: 128,
    regex: new RegExp(`(?:[Nn]at[oa]|[Rr]esidente|[Dd]omiciliat[oa]|[Aa]bitante|[Tt]rasferit[oa]|[Ss]ede)\\s+(?:a|ad|in)\\s+(${PERSON_WORD}(?:[ \t]+${PERSON_WORD}){0,4})`, "gu"),
    group: 1,
  },
  {
    type: "luogo", label: LABEL.citta, priority: 127,
    regex: new RegExp(`(?:[Cc]omune|[Cc]itt(?:à|a)|[Ll]ocalit(?:à|a)|[Ll]uogo\\s+di\\s+nascita)\\s*(?:di)?\\s*[:=]?\\s*(${PERSON_WORD}(?:[ \t]+${PERSON_WORD}){0,4})`, "gu"),
    group: 1,
  },
  {
    type: "data_nascita", label: LABEL.dataNascita, priority: 128,
    regex: /(?:data\s+di\s+nascita\s*[:=]?|(?:nato|nata)(?:\s+a\s+[\p{L}'’.-]+(?:\s+[\p{L}'’.-]+){0,4})?\s+il)\s*(\d{1,2}[\/.-]\d{1,2}[\/.-](?:\d{4}|\d{2})|\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\s+(?:di\s+)?(?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\s+\d{4})/giu,
    group: 1,
    validate: (value) => validateNumericDate(value) || validateTextDate(value),
  },
  {
    type: "data", label: LABEL.data, priority: 78,
    regex: /\b(?:\d{1,2}[\/.-]\d{1,2}[\/.-](?:\d{4}|\d{2})|\d{4}-\d{1,2}-\d{1,2})\b/g,
    validate: validateNumericDate,
  },
  {
    type: "data", label: LABEL.data, priority: 77,
    regex: /\b\d{1,2}\s+(?:di\s+)?(?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\s+\d{4}\b/giu,
    validate: validateTextDate,
  },
  {
    type: "organizzazione", label: LABEL.azienda, priority: 125,
    regex: new RegExp(`(?:ragione\s+sociale|societ(?:à|a)|azienda|ditta|ente|datore\s+di\s+lavoro|organizzazione)\s*(?:[:=]|denominata|denominato|chiamata|chiamato)?\s*(${ORGANIZATION_VALUE}?(?:S\.?\s*p\.?\s*A\.?|S\.?\s*r\.?\s*l\.?|S\.?\s*n\.?\s*c\.?|S\.?\s*a\.?\s*s\.?|S\.?\s*s\.?|Coop(?:erativa)?|Onlus|ETS))(?=\s|[,;:!?)]|$)`, "giu"),
    group: 1,
    clean: cleanTrailingDelimiters,
  },
  {
    type: "organizzazione", label: LABEL.azienda, priority: 124,
    regex: /(?<![\p{L}\d])((?!(?:La|Il|Lo|Le|Gli|Società|Azienda|Ditta|Ente)\b)[\p{Lu}\d][\p{L}\d&'’.-]*(?:\s+[\p{Lu}\d][\p{L}\d&'’.-]*){0,5}\s+(?:S\.?\s*p\.?\s*A\.?|S\.?\s*r\.?\s*l\.?|S\.?\s*n\.?\s*c\.?|S\.?\s*a\.?\s*s\.?|S\.?\s*s\.?|Coop(?:erativa)?|Onlus|ETS))(?=\s|[,;:!?)]|$)/gu,
    group: 1,
    clean: cleanTrailingDelimiters,
  },
  {
    type: "coordinate", label: LABEL.coordinate, priority: 123,
    regex: /(?:lat(?:itudine)?\s*[:=]?\s*-?\d{1,2}(?:[.,]\d+)?)\s*[,; ]+\s*(?:lon(?:gitudine)?\s*[:=]?\s*-?\d{1,3}(?:[.,]\d+)?)/gi,
    validate: validateCoordinates,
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

  const leadingWhitespace = rawValue.length - rawValue.trimStart().length;
  const originalValue = rawValue.trim();
  const validationValue = rule.clean ? rule.clean(originalValue) : originalValue;
  if (!originalValue || !validationValue || (rule.validate && !rule.validate(validationValue))) return null;

  let relativeStart = full.indexOf(rawValue);
  if (relativeStart < 0) {
    relativeStart = full.toLocaleLowerCase("it-IT").indexOf(rawValue.toLocaleLowerCase("it-IT"));
  }
  if (relativeStart < 0) relativeStart = 0;
  relativeStart += leadingWhitespace;

  const start = match.index + relativeStart;
  const end = start + originalValue.length;
  if (start < 0 || end > text.length || start >= end) return null;

  return {
    type: rule.type,
    label: rule.label,
    value: text.slice(start, end),
    start,
    end,
    priority: rule.priority,
    source: "regex",
  };
};

const LOCATION_LEFT_CONTEXT = /(?:\b(?:a|ad|da|in|di|presso|verso|vicino\s+a|nel|nella|sul|sulla|comune\s+di|citt(?:à|a)\s+di|provincia\s+di|nato\s+a|nata\s+a|residente\s+a|residente\s+in|domiciliat[oa]\s+a|sede\s+(?:a|in)|recapito\s+(?:a|in)|abitante\s+a)\s*)$/iu;
const LOCATION_RIGHT_CONTEXT = /^\s*(?:\([A-Z]{2}\)|,\s*(?:provincia\s+di|prov\.?|cap\b)|\d{5}\b)/u;

const AMBIGUOUS_PLACES = new Set([
  "affi", "ala", "alba", "albi", "alice", "andora", "arco", "artegna", "barga", "barile",
  "bomba", "bono", "borgo", "campo", "cane", "capra", "carro", "cervo", "chiave", "colle",
  "come", "cura", "fara", "fiastra", "fino", "furore", "gallo", "garda", "genga", "giglio",
  "goro", "lago", "lama", "lenta", "male", "meta", "miele", "milo", "mira", "muro", "nave",
  "noci", "nole", "norma", "opera", "pace", "piano", "pieve", "porto", "prato", "riva", "rocca",
  "sale", "sasso", "scala", "sella", "serra", "sesto", "sole", "stella", "tora", "torre", "valle",
  "vara", "vela", "venezia nuova", "vita", "volo",
].map(normalizeLookup));

interface WordToken {
  value: string;
  start: number;
  end: number;
  titleCase: boolean;
}

const tokenizeWords = (text: string): WordToken[] => {
  const result: WordToken[] = [];
  const regex = /[\p{L}][\p{L}'’\-]*/gu;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const value = match[0];
    result.push({
      value,
      start: match.index,
      end: match.index + value.length,
      titleCase: /^\p{Lu}/u.test(value),
    });
  }
  return result;
};

const contiguousWords = (text: string, left: WordToken, right: WordToken): boolean =>
  /^[ \t'’-]+$/u.test(text.slice(left.end, right.start));

const hasLocationContext = (text: string, start: number, end: number): boolean => {
  const left = text.slice(Math.max(0, start - 90), start);
  const right = text.slice(end, Math.min(text.length, end + 45));
  return LOCATION_LEFT_CONTEXT.test(left) || LOCATION_RIGHT_CONTEXT.test(right);
};

const detectGazetteerPlaces = (text: string): PiiDetection[] => {
  const tokens = tokenizeWords(text);
  const found: PiiDetection[] = [];

  for (let startIndex = 0; startIndex < tokens.length; startIndex += 1) {
    for (let length = 1; length <= 6 && startIndex + length <= tokens.length; length += 1) {
      const endIndex = startIndex + length - 1;
      if (length > 1 && !contiguousWords(text, tokens[endIndex - 1], tokens[endIndex])) break;

      const first = tokens[startIndex];
      const last = tokens[endIndex];
      const value = text.slice(first.start, last.end);
      const key = normalizeLookup(value);
      const isMunicipality = municipalitySet.has(key);
      const isRegionOrProvince = regionSet.has(key) || provinceSet.has(key);
      if (!isMunicipality && !isRegionOrProvince) continue;

      const contextual = hasLocationContext(text, first.start, last.end);
      const capitalized = first.titleCase;
      const isCapital = capitalSet.has(key);
      const isAmbiguous = AMBIGUOUS_PLACES.has(key);
      const confidentMunicipality = isMunicipality && (
        contextual
        || isCapital
        || (capitalized && !isAmbiguous && (length > 1 || value.length >= 6))
      );
      const confidentArea = isRegionOrProvince && (contextual || (capitalized && value.length >= 5));
      if (!confidentMunicipality && !confidentArea) continue;

      found.push({
        type: isMunicipality ? "luogo" : "area_geografica",
        label: isMunicipality ? LABEL.citta : LABEL.localita,
        value,
        start: first.start,
        end: last.end,
        priority: contextual ? 127 : isCapital ? 121 : 116,
        source: "regex",
      });
    }
  }

  return found;
};

const COMMON_FIRST_NAMES = new Set([
  "aaron", "ada", "adam", "adamo", "adele", "adriana", "adriano", "agata", "agnese", "alberto",
  "aldo", "alessandra", "alessandro", "alessia", "alex", "alice", "alina", "ambra", "amedeo",
  "amalia", "amanda", "ambra", "amelia", "amina", "andrea", "angelo", "angela", "anna", "annalisa",
  "annamaria", "antonella", "antonia", "antonio", "arianna", "armando", "arturo", "aurora", "barbara",
  "beatrice", "benedetta", "bianca", "bruno", "camilla", "carla", "carlo", "carmela", "carmelo",
  "caterina", "cecilia", "cesare", "chiara", "christian", "cinzia", "claudia", "claudio", "cristian",
  "cristina", "damiano", "daniela", "daniele", "dario", "davide", "deborah", "diego", "domenico",
  "donatella", "edoardo", "elena", "eleonora", "elia", "elisa", "elisabetta", "emanuele", "emanuela",
  "emilio", "emma", "enrico", "enzo", "erica", "erika", "ernesto", "ester", "ettore", "eva",
  "fabio", "fabrizio", "federica", "federico", "filippo", "flavia", "francesca", "francesco",
  "franco", "gaia", "gabriele", "gabriella", "gaetano", "gennaro", "george", "gerardo", "giacomo",
  "giada", "gianluca", "gianmarco", "gianpaolo", "ginevra", "gioele", "giorgia", "giorgio", "giovanna",
  "giovanni", "giulia", "giuliano", "giulio", "giuseppe", "gloria", "greta", "guido", "ilaria",
  "irene", "isabella", "ivan", "jacopo", "james", "jasmine", "jessica", "john", "karim", "laura",
  "leonardo", "letizia", "lidia", "linda", "lisa", "lorena", "lorenzo", "loris", "lucia", "luciano",
  "lucio", "lucrezia", "luigi", "luca", "manuel", "manuela", "marco", "margherita", "maria", "mariam",
  "marina", "mario", "marisa", "marta", "martina", "massimo", "matilde", "matteo", "mattia", "maurizio",
  "mauro", "melissa", "michela", "michele", "miriam", "mirko", "monica", "nadia", "natalia", "nicola",
  "nicole", "noemi", "omar", "paola", "paolo", "pasquale", "patrizia", "piero", "pietro", "raffaele",
  "raffaella", "renato", "riccardo", "rita", "roberta", "roberto", "rocco", "rosa", "rosario", "rossella",
  "sabrina", "samanta", "samuele", "sara", "sebastiano", "serena", "sergio", "silvia", "simona", "simone",
  "sofia", "sonia", "stefania", "stefano", "susanna", "teresa", "tiziana", "tommaso", "umberto", "valentina",
  "valentino", "valeria", "valerio", "vanessa", "veronica", "vincenzo", "viola", "vittoria", "vittorio",
  "youssef", "zaira",
].map(normalizeLookup));

const PERSON_STOP_WORDS = new Set([
  "agenzia", "allegato", "amministrazione", "azienda", "banca", "cap", "carta", "citta", "codice", "comune",
  "contratto", "corso", "data", "ditta", "documento", "email", "ente", "fattura", "gentile", "indirizzo",
  "italia", "localita", "nato", "nata", "nome", "numero", "oggetto", "partita", "piazza", "pratica", "provincia",
  "regione", "residente", "societa", "spettabile", "telefono", "ufficio", "via", "viale",
  ...Object.keys(MONTHS),
].map(normalizeLookup));

const PERSON_PARTICLES = new Set([
  "da", "de", "del", "della", "dei", "degli", "delle", "di", "la", "lo", "van", "von",
].map(normalizeLookup));

const detectLikelyPeople = (text: string): PiiDetection[] => {
  const tokens = tokenizeWords(text);
  const found: PiiDetection[] = [];

  for (let startIndex = 0; startIndex < tokens.length; startIndex += 1) {
    for (let length = 2; length <= 4 && startIndex + length <= tokens.length; length += 1) {
      const endIndex = startIndex + length - 1;
      if (length > 1 && !contiguousWords(text, tokens[endIndex - 1], tokens[endIndex])) break;
      const slice = tokens.slice(startIndex, startIndex + length);
      if (!slice.every((token) => token.titleCase || PERSON_PARTICLES.has(normalizeLookup(token.value)))) continue;

      const keys = slice.map((token) => normalizeLookup(token.value));
      const core = keys.filter((key) => !PERSON_PARTICLES.has(key));
      if (core.length < 2 || core.some((key) => PERSON_STOP_WORDS.has(key))) continue;
      if (!COMMON_FIRST_NAMES.has(core[0]) && !COMMON_FIRST_NAMES.has(core[core.length - 1])) continue;

      const first = slice[0];
      const last = slice[slice.length - 1];
      const value = text.slice(first.start, last.end);
      const wholeKey = normalizeLookup(value);
      if (municipalitySet.has(wholeKey) || regionSet.has(wholeKey) || provinceSet.has(wholeKey)) continue;

      const left = text.slice(Math.max(0, first.start - 35), first.start);
      if (/(?:via|viale|corso|piazza|comune|citt(?:à|a)|provincia)\s*$/iu.test(left)) continue;

      const startsWithKnownFirstName = COMMON_FIRST_NAMES.has(core[0]);
      const endsWithKnownFirstName = COMMON_FIRST_NAMES.has(core[core.length - 1]);

      found.push({
        type: "persona",
        label: LABEL.persona,
        value,
        start: first.start,
        end: last.end,
        // Un nome proprio noto seguito da un cognome deve prevalere sui comuni
        // omonimi usati anche come cognomi (es. "Elena Bianchi").
        priority: startsWithKnownFirstName
          ? 134 + Math.min(length, 3)
          : endsWithKnownFirstName
            ? 132 + Math.min(length, 3)
            : 120 + Math.min(length, 3),
        source: "regex",
      });
    }
  }

  return found;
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

  found.push(...detectIbans(text));
  found.push(...detectGazetteerPlaces(text));
  found.push(...detectLikelyPeople(text));
  return resolveOverlaps(found);
};

export const normalizeDetectionSource = (source: unknown): DetectionSource => {
  const normalized = String(source ?? "").trim().toLocaleLowerCase("it-IT");
  return normalized === "manuale" || normalized === "manual" ? "manuale" : "regex";
};
