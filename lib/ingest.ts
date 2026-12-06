import type { IngestEvent } from "./types";

export type NormalizedLead = {
  name: string;
  company: string;
  phone: string;
  email: string;
  city: string;
  industry: string;
  source: string;
  notes: string;
};

type Source = IngestEvent["source"];

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeIngest(source: Source, payload: unknown): NormalizedLead {
  const body = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
  if (source === "meta_ads") {
    const fields = new Map<string, string>();
    const entry = Array.isArray(body.entry) ? body.entry[0] : undefined;
    const changes = entry && typeof entry === "object" && Array.isArray((entry as { changes?: unknown[] }).changes)
      ? (entry as { changes: { value?: { field_data?: { name?: string; values?: string[] }[] } }[] }).changes
      : [];
    const data = changes[0]?.value?.field_data ?? [];
    for (const field of data) {
      if (field?.name) fields.set(field.name, field.values?.[0] ?? "");
    }
    return {
      name: fields.get("full_name") || fields.get("name") || "Meta lead",
      company: fields.get("company") || fields.get("company_name") || "",
      phone: fields.get("phone_number") || fields.get("phone") || "",
      email: fields.get("email") || "",
      city: fields.get("city") || "",
      industry: fields.get("industry") || "",
      source: "Meta Ads",
      notes: "Ingested from a Meta lead form.",
    };
  }
  if (source === "indiamart") {
    return {
      name: str(body.SENDER_NAME) || "IndiaMART lead",
      company: str(body.SENDER_COMPANY) || str(body.GLUSR_USR_COMPANYNAME),
      phone: str(body.SENDER_MOBILE) || str(body.MOBILE),
      email: str(body.SENDER_EMAIL),
      city: str(body.SENDER_CITY),
      industry: str(body.QUERY_PRODUCT_NAME),
      source: "IndiaMART",
      notes: str(body.SUBJECT) || str(body.QUERY_MESSAGE) || "IndiaMART enquiry.",
    };
  }
  if (source === "justdial") {
    return {
      name: str(body.name) || "Justdial lead",
      company: str(body.company),
      phone: str(body.mobile) || str(body.phone),
      email: str(body.email),
      city: str(body.city),
      industry: str(body.category),
      source: "Justdial",
      notes: str(body.leadid) ? `Justdial lead ${str(body.leadid)}` : "Justdial enquiry.",
    };
  }
  return {
    name: str(body.name) || "Website lead",
    company: str(body.company),
    phone: str(body.phone) || str(body.mobile),
    email: str(body.email),
    city: str(body.city),
    industry: str(body.industry),
    source: "website",
    notes: str(body.message) || "Website form.",
  };
}

export function samplePayload(source: Source): unknown {
  if (source === "meta_ads") {
    return {
      entry: [
        {
          changes: [
            {
              value: {
                leadgen_id: "demo-meta-1",
                field_data: [
                  { name: "full_name", values: ["Asha Krishnan"] },
                  { name: "phone_number", values: ["9000003331"] },
                  { name: "email", values: ["asha.krishnan@example.com"] },
                  { name: "company", values: ["Asha Home Foods"] },
                  { name: "city", values: ["Chennai"] },
                  { name: "industry", values: ["food"] },
                ],
              },
            },
          ],
        },
      ],
    };
  }
  if (source === "indiamart") {
    return {
      SENDER_NAME: "Ravi Subramanian",
      SENDER_COMPANY: "Subramanian Fasteners",
      SENDER_MOBILE: "9000003332",
      SENDER_EMAIL: "ravi.subramanian@example.com",
      SENDER_CITY: "Ambattur",
      QUERY_PRODUCT_NAME: "manufacturing",
      SUBJECT: "Need a WhatsApp catalogue for distributors",
    };
  }
  if (source === "justdial") {
    return {
      leadid: "JD-DEMO-19",
      name: "Meera Iyer",
      company: "Iyer Dental Care",
      mobile: "9000003333",
      email: "meera.iyer@example.com",
      city: "Adyar",
      category: "healthcare",
    };
  }
  return {
    name: "Karthik Raman",
    company: "Raman Tutors",
    phone: "9000003334",
    email: "karthik.raman@example.com",
    city: "Mylapore",
    industry: "education",
    message: "We want appointment booking on WhatsApp.",
  };
}
