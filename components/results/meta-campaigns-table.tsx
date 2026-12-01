"use client";

import { useMemo, useState } from "react";
import { eur, int, monthSpan } from "@/lib/results/format";
import type { MetaCampaign } from "@/lib/services/results";

const TH = "border-b border-ink px-2 py-1.5 text-left font-mono text-[11px] font-medium text-muted uppercase";
const TD = "border-b border-line px-2 py-1.5 font-mono text-[13px] whitespace-nowrap";
const NUM = `${TD} text-right`;

const costPerPurchase = (c: MetaCampaign) => (c.spend !== null && c.purchases ? c.spend / c.purchases : null);

type Key = "name" | "months" | "spend" | "clicks" | "purchases" | "cpp";
type Dir = "asc" | "desc";

const COLUMNS: { key: Key; label: string; num: boolean; value: (c: MetaCampaign) => string | number | null }[] = [
  { key: "name", label: "Campaña", num: false, value: (c) => c.campaign_name },
  { key: "months", label: "Meses", num: false, value: (c) => ([...c.months].sort()[0] ?? null) },
  { key: "spend", label: "Gasto", num: true, value: (c) => c.spend },
  { key: "clicks", label: "Clics", num: true, value: (c) => c.clicks },
  { key: "purchases", label: "Compras (Meta)*", num: true, value: (c) => c.purchases },
  { key: "cpp", label: "Coste por compra", num: true, value: costPerPurchase },
];

/** Campañas de Meta del periodo, ordenables por columna. Las compras son las que cuenta Meta, no pedidos de Shopify. */
export function MetaCampaignsTable({ campaigns, empty = "No hay campañas de Meta en este periodo." }: { campaigns: MetaCampaign[]; empty?: string }) {
  const [sort, setSort] = useState<{ key: Key; dir: Dir }>({ key: "spend", dir: "desc" });

  const rows = useMemo(() => {
    const col = COLUMNS.find((c) => c.key === sort.key)!;
    const sign = sort.dir === "asc" ? 1 : -1;
    return [...campaigns].sort((a, b) => {
      const va = col.value(a), vb = col.value(b);
      // Sin dato siempre al final, sea cual sea el sentido.
      if (va === null || vb === null) return va === vb ? 0 : va === null ? 1 : -1;
      const cmp = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), "es", { numeric: true });
      return cmp * sign || a.campaign_name.localeCompare(b.campaign_name, "es");
    });
  }, [campaigns, sort]);

  if (campaigns.length === 0) return <p className="py-2 text-sm text-muted">{empty}</p>;

  const toggle = (key: Key, num: boolean) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: num ? "desc" : "asc" }));

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse">
          <thead>
            <tr>
              {COLUMNS.map((c) => {
                const active = sort.key === c.key;
                return (
                  <th key={c.key} className={`${TH} ${c.num ? "text-right" : ""}`} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                    <button type="button" onClick={() => toggle(c.key, c.num)} className={`inline-flex items-center gap-1 uppercase hover:text-ink ${active ? "text-ink" : ""}`}>
                      {c.label}
                      <span aria-hidden className={active ? "" : "opacity-30"}>{active ? (sort.dir === "asc" ? "↑" : "↓") : "↕"}</span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => {
              const cpp = costPerPurchase(c);
              return (
                <tr key={c.campaign_name} className="hover:bg-subtle">
                  <td className="border-b border-line px-2 py-1.5 text-sm">{c.campaign_name}</td>
                  <td className={TD}>{monthSpan(c.months)}</td>
                  <td className={NUM}>{eur(c.spend)}</td>
                  <td className={NUM}>{int(c.clicks)}</td>
                  <td className={NUM}>{int(c.purchases)}</td>
                  <td className={NUM}>{cpp === null ? "—" : eur(cpp)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">* Compras que cuenta Meta; no son pedidos de Shopify y suelen ser bastantes más.</p>
    </>
  );
}
