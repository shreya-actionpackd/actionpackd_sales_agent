/** A small CSV parser that understands quotes, commas, and newlines inside cells. */

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i += 1) {
    const char = src[i];
    if (quoted) {
      if (char === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
      continue;
    }
    if (char === ",") {
      row.push(cell.trim());
      cell = "";
      continue;
    }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && src[i + 1] === "\n") i += 1;
      row.push(cell.trim());
      cell = "";
      if (row.some((value) => value.length > 0)) rows.push(row);
      row = [];
      continue;
    }
    cell += char;
  }
  row.push(cell.trim());
  if (row.some((value) => value.length > 0)) rows.push(row);
  return rows;
}

export const LEAD_FIELDS = [
  "name",
  "company",
  "phone",
  "email",
  "city",
  "industry",
  "source",
  "notes",
] as const;

export type LeadField = (typeof LEAD_FIELDS)[number];

const SYNONYMS: Record<LeadField, string[]> = {
  name: ["name", "full name", "contact", "contact name", "lead name"],
  company: ["company", "business", "organisation", "organization", "firm"],
  phone: ["phone", "mobile", "whatsapp", "phone number", "mobile number"],
  email: ["email", "e-mail", "mail"],
  city: ["city", "location", "town"],
  industry: ["industry", "category", "vertical", "segment"],
  source: ["source", "origin", "portal", "channel"],
  notes: ["notes", "note", "message", "comment", "query"],
};

export function suggestMapping(headers: string[]): Partial<Record<LeadField, string>> {
  const mapping: Partial<Record<LeadField, string>> = {};
  for (const field of LEAD_FIELDS) {
    const hit = headers.find((header) => SYNONYMS[field].includes(header.trim().toLowerCase()));
    if (hit) mapping[field] = hit;
  }
  return mapping;
}

export type IncomingLead = Record<LeadField, string>;

export function mapRows(
  headers: string[],
  rows: string[][],
  mapping: Partial<Record<LeadField, string>>,
): IncomingLead[] {
  const index = new Map(headers.map((header, i) => [header, i]));
  return rows.map((row) => {
    const lead = {} as IncomingLead;
    for (const field of LEAD_FIELDS) {
      const header = mapping[field];
      const at = header ? index.get(header) : undefined;
      lead[field] = at === undefined ? "" : (row[at] ?? "").trim();
    }
    return lead;
  });
}
