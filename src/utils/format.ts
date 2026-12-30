import type { InningsScoreSummary } from "@/src/types/cricket";

export function formatInningsLine(innings: InningsScoreSummary[]): string {
  if (!innings || innings.length === 0) return "";
  return innings
    .map((inn) => {
      const wkt = inn.wickets === 10 ? "" : `/${inn.wickets}`;
      const dec = inn.isDeclared ? "d" : "";
      return `${inn.runs}${wkt}${dec}`;
    })
    .join(" & ");
}

export function formatOversCompact(innings: InningsScoreSummary[]): string {
  if (!innings || innings.length === 0) return "";
  const latest = innings[innings.length - 1];
  return latest?.overs ? `(${latest.overs} ov)` : "";
}

export function formatDateShort(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatNrr(nrr: number): string {
  if (!Number.isFinite(nrr)) return "0.000";
  const sign = nrr > 0 ? "+" : "";
  return `${sign}${nrr.toFixed(3)}`;
}

export function teamInitials(name: string, shortName?: string): string {
  if (shortName && shortName.trim()) return shortName.trim().slice(0, 3).toUpperCase();
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
}
