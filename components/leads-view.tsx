"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api } from "@/components/client";
import { LEAD_FIELDS, mapRows, parseCsv, suggestMapping, type LeadField } from "@/lib/csv";
import { STAGE_LABEL, STAGES, type Lead, type Stage } from "@/lib/types";

export function LeadsView({
  leads,
  counters,
}: {
  leads: Lead[];
  counters: { total: number; reached: number; replies: number; conversions: number; hot: number };
}) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage | "all">("all");
  const [query, setQuery] = useState("");
  const [hotOnly, setHotOnly] = useState(false);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [view, setView] = useState<"list" | "board">("list");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Partial<Record<LeadField, string>>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const visible = useMemo(() => {
    return leads.filter((lead) => {
      if (stage !== "all" && lead.stage !== stage) return false;
      if (hotOnly && lead.score < 72) return false;
      const hay = `${lead.company} ${lead.name} ${lead.industry} ${lead.city} ${lead.tags.join(" ")}`.toLowerCase();
      return hay.includes(query.trim().toLowerCase());
    });
  }, [leads, stage, hotOnly, query]);

  async function onFile(file: File) {
    const text = await file.text();
    const parsed = parseCsv(text);
    const [head, ...rest] = parsed;
    setHeaders(head ?? []);
    setRows(rest);
    setMapping(suggestMapping(head ?? []));
    setStep(2);
    setMessage("");
  }

  async function importRows() {
    setBusy(true);
    setMessage("");
    try {
      const result = await api<{ created: number; duplicates: unknown[]; invalid: unknown[] }>("/api/leads/import", {
        method: "POST",
        body: JSON.stringify({ rows: mapRows(headers, rows, mapping) }),
      });
      setMessage(`Created ${result.created}. Skipped ${result.duplicates.length} duplicates and ${result.invalid.length} invalid rows.`);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Import failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="spread">
        <div>
          <h1>Leads</h1>
          <p className="lede">
            {counters.total} on the book · {counters.reached} reached · {counters.replies} replies · {counters.conversions} won · {counters.hot} hot
          </p>
        </div>
        <div className="row">
          <a className="ghost" href="/demo-leads.csv" style={{ textDecoration: "none", padding: "8px 14px" }}>
            Demo CSV
          </a>
          <button
            className="ghost"
            type="button"
            onClick={() =>
              void api<{ mode: string; detail: string }>("/api/sheets", { method: "POST", body: JSON.stringify({ target: "leads" }) }).then((result) =>
                setMessage(`${result.mode === "test" ? "Test mode. " : ""}${result.detail}`),
              )
            }
          >
            Mirror to Sheets
          </button>
          <button className="primary" type="button" onClick={() => { setOpen(true); setStep(1); }}>
            Import leads
          </button>
        </div>
      </div>
      {message && !open ? <p>{message}</p> : null}
      {leads.length === 0 ? (
        <article className="card" style={{ marginTop: 16 }}>
          <h2>No leads yet</h2>
          <p>Import a CSV to start the book. Duplicates match on phone or email and are skipped. You can also send a sample from Ingest.</p>
          <button className="primary" type="button" onClick={() => { setOpen(true); setStep(1); }}>
            Import leads
          </button>
        </article>
      ) : null}
      <div className="row" style={{ margin: "16px 0" }}>
        <label className="field" style={{ minWidth: 220 }}>
          Search
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Company, city, tag" />
        </label>
        <button className={hotOnly ? "chip on" : "chip"} type="button" onClick={() => setHotOnly((value) => !value)}>
          Hot only
        </button>
        <button className={view === "list" ? "chip on" : "chip"} type="button" onClick={() => setView("list")}>List</button>
        <button className={view === "board" ? "chip on" : "chip"} type="button" onClick={() => setView("board")} title="One column per stage">Board</button>
      </div>
      <div className="chips" style={{ marginBottom: 14 }}>
        <button className={stage === "all" ? "chip on" : "chip"} type="button" onClick={() => setStage("all")}>
          All
        </button>
        {STAGES.map((item) => (
          <button key={item} className={stage === item ? "chip on" : "chip"} type="button" onClick={() => setStage(item)}>
            {STAGE_LABEL[item]} {leads.filter((lead) => lead.stage === item).length}
          </button>
        ))}
      </div>
      {view === "board" ? (
        <div className="grid" style={{ gridTemplateColumns: "repeat(7, minmax(140px, 1fr))", overflowX: "auto" }}>
          {STAGES.map((item) => (
            <div key={item} className="card">
              <strong>{STAGE_LABEL[item]}</strong>
              {visible.filter((lead) => lead.stage === item).map((lead) => (
                <p key={lead.id}><Link href={`/leads/${lead.id}`}>{lead.company}</Link><span className="label"> · {lead.score}</span></p>
              ))}
            </div>
          ))}
        </div>
      ) : (
      <div className="card" style={{ overflowX: "auto" }}>
        <table>
          <thead>
            <tr>
              <th>Company</th>
              <th>Stage</th>
              <th>Score</th>
              <th>Source</th>
              <th>City</th>
              <th>Tags</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((lead) => (
              <tr key={lead.id}>
                <td>
                  <Link href={`/leads/${lead.id}`}>
                    <strong>{lead.company}</strong>
                  </Link>
                  <div className="label">{lead.name}</div>
                </td>
                <td>{STAGE_LABEL[lead.stage]}</td>
                <td>
                  {lead.score}
                  {lead.score >= 72 && lead.stage !== "won" && lead.stage !== "lost" && !lead.optedOut ? <span className="pill hot">Hot</span> : null}
                  {lead.optedOut ? <span className="pill">Opted out</span> : null}
                </td>
                <td>{lead.source}</td>
                <td>{lead.city}</td>
                <td>{lead.tags.join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
      {open ? (
        <div className="drawer" role="dialog" aria-modal="true" aria-label="Import leads">
          <section>
            <div className="spread">
              <h2>Import leads</h2>
              <button className="ghost" type="button" onClick={() => setOpen(false)}>Close</button>
            </div>
            <p className="label">Step {step} of 3 · {step === 1 ? "Upload" : step === 2 ? "Map columns" : "Preview"}</p>
            {step === 1 ? (
              <>
                <p>Choose a CSV. A sample file is linked as Demo CSV. Duplicates match on phone or email and are skipped.</p>
                <label className="field">
                  CSV file
                  <input type="file" accept=".csv,text/csv" onChange={(event) => { const file = event.target.files?.[0]; if (file) void onFile(file); }} />
                </label>
              </>
            ) : null}
            {step === 2 ? (
              <div className="grid">
                {LEAD_FIELDS.map((field) => (
                  <label key={field} className="field">
                    {field}
                    <select value={mapping[field] ?? ""} onChange={(event) => setMapping((current) => ({ ...current, [field]: event.target.value }))}>
                      <option value="">Ignore</option>
                      {headers.map((header) => <option key={header} value={header}>{header}</option>)}
                    </select>
                  </label>
                ))}
                <button className="primary" type="button" onClick={() => setStep(3)}>Review {rows.length} rows</button>
              </div>
            ) : null}
            {step === 3 ? (
              <>
                <p className="label">First rows after mapping. Nothing is saved until you import.</p>
                <table>
                  <thead><tr>{LEAD_FIELDS.map((field) => <th key={field}>{field}</th>)}</tr></thead>
                  <tbody>
                    {mapRows(headers, rows, mapping).slice(0, 5).map((row, index) => (
                      <tr key={index}>{LEAD_FIELDS.map((field) => <td key={field}>{row[field]}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
                <button className="primary" type="button" disabled={busy} onClick={() => void importRows()}>{busy ? "Importing…" : "Import"}</button>
              </>
            ) : null}
            {message ? <p>{message}</p> : null}
          </section>
        </div>
      ) : null}
    </>
  );
}
