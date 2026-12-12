"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import {
  Plus,
  Trash2,
  Copy,
  FileText,
  Banknote,
  RotateCcw,
  Check,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

type Row = {
  id: string;
  label: string; // e.g. "MR10", "50 cent"
  value: string; // unit value in main currency, e.g. "10", "0.5"
  qty: string;
};

const STORAGE_KEY = "cash-counter-v1";

const DEFAULT_ROWS: Row[] = [
  { id: "r1", label: "RM100", value: "100", qty: "" },
  { id: "r2", label: "RM50", value: "50", qty: "" },
  { id: "r3", label: "RM20", value: "20", qty: "" },
  { id: "r4", label: "RM10", value: "10", qty: "" },
  { id: "r5", label: "RM5", value: "5", qty: "" },
  { id: "r6", label: "RM1", value: "1", qty: "" },
  { id: "r7", label: "50 cent", value: "0.5", qty: "" },
  { id: "r8", label: "20 cent", value: "0.2", qty: "" },
  { id: "r9", label: "10 cent", value: "0.1", qty: "" },
  { id: "r10", label: "5 cent", value: "0.05", qty: "" },
];

const QUICK_ADD: { label: string; value: string }[] = [
  { label: "RM100", value: "100" },
  { label: "RM50", value: "50" },
  { label: "RM20", value: "20" },
  { label: "RM10", value: "10" },
  { label: "RM5", value: "5" },
  { label: "RM1", value: "1" },
  { label: "50 cent", value: "0.5" },
  { label: "20 cent", value: "0.2" },
  { label: "10 cent", value: "0.1" },
  { label: "5 cent", value: "0.05" },
];

function newId() {
  return `r${Date.now()}${Math.random().toString(36).slice(2, 7)}`;
}

/** Fallback: parse unit value from the label, e.g. "MYR10" -> 10, "50 cent"/"50c" -> 0.5 */
function parseValueFromLabel(label: string): number | null {
  const cleaned = label.toLowerCase().trim();
  const centMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*(?:cent|c|sen)\b/);
  if (centMatch) return parseFloat(centMatch[1]) / 100;
  const numMatch = cleaned.replace(/,/g, "").match(/(\d+(?:\.\d+)?)/);
  if (numMatch) return parseFloat(numMatch[1]);
  return null;
}

function fmt(n: number, symbol: string) {
  return `${symbol}${n.toLocaleString("en-MY", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function Home() {
  const [symbol, setSymbol] = useState("RM");
  const [rows, setRows] = useState<Row[]>(DEFAULT_ROWS);
  const [loaded, setLoaded] = useState(false);
  const [copiedTotal, setCopiedTotal] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const { toast } = useToast();

  // Load saved state
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (data.symbol) setSymbol(data.symbol);
        if (Array.isArray(data.rows) && data.rows.length) setRows(data.rows);
      }
    } catch {
      /* ignore */
    }
    setLoaded(true);
  }, []);

  // Persist state
  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ symbol, rows }));
  }, [symbol, rows, loaded]);

  const computed = useMemo(() => {
    const lines = rows.map((r) => {
      const qty = parseInt(r.qty, 10) || 0;
      let unit = parseFloat(r.value);
      if (Number.isNaN(unit)) unit = parseValueFromLabel(r.label) ?? 0;
      return { row: r, qty, unit, line: qty * unit };
    });
    const total = lines.reduce((s, l) => s + l.line, 0);
    const count = lines.reduce((s, l) => s + l.qty, 0);
    return { lines, total, count };
  }, [rows]);

  const updateRow = (id: string, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const addRow = () => setRows((rs) => [...rs, { id: newId(), label: "", value: "", qty: "" }]);

  const addQuick = (item: { label: string; value: string }) =>
    setRows((rs) => [...rs, { id: newId(), label: item.label, value: item.value, qty: "" }]);

  const removeRow = (id: string) => setRows((rs) => rs.filter((r) => r.id !== id));

  const reset = () => {
    setRows(DEFAULT_ROWS.map((r) => ({ ...r, qty: "" })));
    toast({ title: "Cleared", description: "All quantities reset." });
  };

  const copyText = async (text: string, what: "total" | "summary") => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    if (what === "total") {
      setCopiedTotal(true);
      setTimeout(() => setCopiedTotal(false), 1500);
    } else {
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 1500);
    }
    toast({ title: "Copied", description: what === "total" ? "Total copied to clipboard." : "Summary copied to clipboard." });
  };

  const summaryText = useMemo(() => {
    const date = new Date().toLocaleString("en-MY");
    const items = computed.lines
      .filter((l) => l.qty > 0)
      .map((l) => `- ${l.row.label || "—"} x ${l.qty} = ${fmt(l.line, symbol)}`);
    return [
      `**Cash Count Summary**`,
      ``,
      `Currency: ${symbol}`,
      `Date: ${date}`,
      ``,
      ...items,
      ``,
      `**Total pieces: ${computed.count}**`,
      `**Total: ${fmt(computed.total, symbol)}**`,
    ].join("\n");
  }, [computed, symbol]);

  return (
    <div className="min-h-screen flex flex-col bg-muted/30">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3" style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Banknote className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-bold leading-tight">Cash Counter</h1>
            <p className="text-xs text-muted-foreground">POS opening float counter</p>
          </div>
          <Badge variant="secondary" className="ml-auto">PWA</Badge>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-4 pb-28">
        {/* Currency symbol */}
        <div className="mb-4 flex items-end gap-2">
          <div className="w-32">
            <label htmlFor="currency-symbol" className="mb-1 block text-xs font-medium text-muted-foreground">
              Currency symbol
            </label>
            <Input
              id="currency-symbol"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              placeholder="RM"
              inputMode="text"
              className="h-11 font-semibold"
            />
          </div>
          <Button variant="outline" onClick={reset} className="h-11">
            <RotateCcw className="mr-1 h-4 w-4" /> Reset
          </Button>
        </div>

        {/* Quick add chips */}
        <div className="mb-4">
          <p className="mb-2 text-xs font-medium text-muted-foreground">Quick add denomination</p>
          <div className="flex flex-wrap gap-2">
            {QUICK_ADD.map((q) => (
              <button
                key={q.label}
                onClick={() => addQuick(q)}
                className="rounded-full border bg-background px-3 py-1.5 text-sm font-medium transition-colors hover:bg-accent active:scale-95 min-h-[36px]"
              >
                + {q.label}
              </button>
            ))}
          </div>
        </div>

        {/* Rows */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Denominations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {computed.lines.map(({ row }) => (
              <div key={row.id} className="flex items-center gap-2">
                <Input
                  aria-label="Denomination name"
                  placeholder="e.g. RM10"
                  readOnly
                  value={row.label}
                  onChange={(e) => updateRow(row.id, { label: e.target.value })}
                  className="h-12 flex-1"
                />
                <Input
                  aria-label="Unit value"
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  placeholder="Value"
                  value={row.value}
                  onChange={(e) => updateRow(row.id, { value: e.target.value })}
                  className="h-12 w-20 shrink-0"
                />
                <span className="shrink-0 text-sm text-muted-foreground">x</span>
                <Input
                  aria-label="Quantity"
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  placeholder="Qty"
                  value={row.qty}
                  onChange={(e) => updateRow(row.id, { qty: e.target.value })}
                  className="h-12 w-20 shrink-0"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${row.label || "row"}`}
                  onClick={() => removeRow(row.id)}
                  className="h-12 w-10 shrink-0 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button onClick={addRow} variant="outline" className="w-full h-12">
              <Plus className="mr-1 h-4 w-4" /> Add row
            </Button>
          </CardContent>
        </Card>

        {/* Summary preview */}
        {computed.lines.some((l) => l.qty > 0) && (
          <Card className="mt-4">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="max-h-64 overflow-y-auto">
              <div className="space-y-1.5 text-sm">
                {computed.lines
                  .filter((l) => l.qty > 0)
                  .map((l) => (
                    <div key={l.row.id} className="flex justify-between">
                      <span className="text-muted-foreground">
                        {l.row.label || "—"} x {l.qty}
                      </span>
                      <span className="font-medium tabular-nums">{fmt(l.line, symbol)}</span>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        )}
      </main>

      {/* Sticky footer with total + actions */}
      <footer className="sticky bottom-0 z-10 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 shadow-[0_-4px_12px_rgba(0,0,0,0.05)]">
        <div className="mx-auto max-w-2xl px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          <div className="mb-3 flex items-baseline justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Total ({computed.count} pieces)</p>
              <p className="text-3xl font-bold tabular-nums tracking-tight text-primary">
                {fmt(computed.total, symbol)}
              </p>
            </div>
          </div>
          <Separator className="mb-3" />
          <div className="grid grid-cols-2 gap-2">
          {/* onClick={() => copyText(fmt(computed.total, symbol), "total")} */}
            <Button
              onClick={() => copyText(computed.total, "total")}
              className="h-12 text-sm font-semibold"
              size="lg"
            >
              {copiedTotal ? <Check className="mr-1 h-4 w-4" /> : <Copy className="mr-1 h-4 w-4" />}
              {copiedTotal ? "Copied!" : "Copy Total"}
            </Button>
            <Button
              onClick={() => copyText(summaryText, "summary")}
              variant="outline"
              className="h-12 text-sm font-semibold"
              size="lg"
            >
              {copiedSummary ? <Check className="mr-1 h-4 w-4" /> : <FileText className="mr-1 h-4 w-4" />}
              {copiedSummary ? "Copied!" : "Copy Summary"}
            </Button>
          </div>
        </div>
      </footer>
    </div>
  );
}
