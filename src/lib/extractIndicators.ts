export type IndicatorType = "Phone" | "UPI ID" | "URL" | "Remote App";

export interface ExtractedIndicatorItem {
  type: IndicatorType;
  value: string;
}

export interface ExtractedIndicators {
  phones: string[];
  upiIds: string[];
  urls: string[];
  remoteApps: string[];
  all: ExtractedIndicatorItem[];
  totalCount: number;
}

const REMOTE_APP_CANONICAL: Array<{ name: string; pattern: RegExp }> = [
  { name: "AnyDesk", pattern: /any\s*desk/gi },
  { name: "TeamViewer", pattern: /team\s*viewer/gi },
  { name: "RustDesk", pattern: /rust\s*desk/gi },
  { name: "QuickSupport", pattern: /quick\s*support/gi },
  { name: "UltraViewer", pattern: /ultra\s*viewer/gi },
  { name: "AirDroid", pattern: /air\s*droid/gi },
];

const TIMESTAMP_PATTERN = /\b\d{1,2}:\d{2}(?::\d{2})?\b/g;

// Matches Indian (+91 / 10-digit [6-9]xxxxxxxxx) and international numbers.
const INTL_PHONE_PATTERN =
  /(?<![\d:])\+\d{1,3}(?:[-.\s]?\d{2,5}){2,4}(?:[-.\s]?[\dX]{2,4})?/gi;
const INDIAN_MOBILE_PATTERN = /(?<![\d+])(?:0[-.\s]?)?[6-9]\d{4}[-.\s]?\d{5}(?!\d)/g;

// Matches UPI handles (e.g. name@okaxis) while ignoring emails like user@domain.com
// without rejecting sentence-ending periods (e.g. "send to name@okicici.").
const UPI_PATTERN =
  /(?<![A-Za-z0-9._-])([A-Za-z0-9][A-Za-z0-9._-]{1,63}@[A-Za-z][A-Za-z0-9]{1,31})(?!(?:\.[A-Za-z0-9]|[\w]))/g;

const URL_PATTERN = /(?:https?:\/\/|www\.)[^\s<>"'()[\]{}]+/gi;

function isValidPhoneCandidate(raw: string): boolean {
  const digitsOnly = raw.replace(/\D/g, "");
  // Accept real >=10-digit numbers or masked caller numbers like +91-11-4092-XXXX.
  if (digitsOnly.length >= 10 && digitsOnly.length <= 15) {
    return true;
  }
  const hasMaskedDigits = raw.includes("X") && digitsOnly.length >= 6;
  return hasMaskedDigits;
}

function addUnique(list: string[], seen: Set<string>, value: string, key?: string) {
  const trimmed = value.trim();
  if (!trimmed) return;
  const dedupeKey = (key ?? trimmed).toLowerCase();
  if (seen.has(dedupeKey)) return;
  seen.add(dedupeKey);
  list.push(trimmed);
}

/**
 * Pure, Unicode-safe client-side IoC extractor scanning live call transcript
 * lines and optional caller ID for phone numbers, UPI IDs, URLs, and remote apps.
 */
export function extractIndicators(
  lines: string[],
  callerId?: string
): ExtractedIndicators {
  const safeLines = lines
    .filter((line): line is string => typeof line === "string")
    .map((line) => line.trim())
    .filter(Boolean);

  const combinedText = safeLines.join("\n");
  const callerText = typeof callerId === "string" ? callerId.trim() : "";

  const phones: string[] = [];
  const seenPhones = new Set<string>();

  const scanPhonesFrom = (source: string, allowMaskedCallerId: boolean) => {
    if (!source) return;
    // Strip HH:MM(:SS) timestamps before scanning numbers.
    const sanitized = source.replace(TIMESTAMP_PATTERN, " ");

    INTL_PHONE_PATTERN.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = INTL_PHONE_PATTERN.exec(sanitized)) !== null) {
      const candidate = match[0].replace(/\s+/g, " ").trim();
      const digits = candidate.replace(/\D/g, "");
      const valid = allowMaskedCallerId
        ? isValidPhoneCandidate(candidate)
        : digits.length >= 10 && digits.length <= 15;
      if (valid) {
        addUnique(phones, seenPhones, candidate, digits || candidate);
      }
    }

    INDIAN_MOBILE_PATTERN.lastIndex = 0;
    while ((match = INDIAN_MOBILE_PATTERN.exec(sanitized)) !== null) {
      const candidate = match[0].replace(/\s+/g, " ").trim();
      const digits = candidate.replace(/\D/g, "");
      const normalizedKey = digits.length === 11 && digits.startsWith("0")
        ? `91${digits.slice(1)}`
        : digits.length === 10
          ? `91${digits}`
          : digits;
      addUnique(phones, seenPhones, candidate, normalizedKey);
    }
  };

  // Extract caller ID first if it contains a real or masked phone number.
  scanPhonesFrom(callerText, true);
  scanPhonesFrom(combinedText, false);

  const upiIds: string[] = [];
  const seenUpi = new Set<string>();
  UPI_PATTERN.lastIndex = 0;
  let upiMatch: RegExpExecArray | null;
  while ((upiMatch = UPI_PATTERN.exec(combinedText)) !== null) {
    const handle = upiMatch[1].replace(/[.,;:!?]+$/, "");
    addUnique(upiIds, seenUpi, handle);
  }

  const urls: string[] = [];
  const seenUrls = new Set<string>();
  URL_PATTERN.lastIndex = 0;
  let urlMatch: RegExpExecArray | null;
  while ((urlMatch = URL_PATTERN.exec(combinedText)) !== null) {
    const cleanedUrl = urlMatch[0].replace(/[.,;:!?]+$/, "");
    if (cleanedUrl.length >= 5) {
      addUnique(urls, seenUrls, cleanedUrl);
    }
  }

  const remoteApps: string[] = [];
  const seenApps = new Set<string>();
  for (const app of REMOTE_APP_CANONICAL) {
    app.pattern.lastIndex = 0;
    if (app.pattern.test(combinedText)) {
      addUnique(remoteApps, seenApps, app.name);
    }
  }

  const all: ExtractedIndicatorItem[] = [
    ...phones.map((value) => ({ type: "Phone" as const, value })),
    ...upiIds.map((value) => ({ type: "UPI ID" as const, value })),
    ...urls.map((value) => ({ type: "URL" as const, value })),
    ...remoteApps.map((value) => ({ type: "Remote App" as const, value })),
  ];

  return {
    phones,
    upiIds,
    urls,
    remoteApps,
    all,
    totalCount: all.length,
  };
}
