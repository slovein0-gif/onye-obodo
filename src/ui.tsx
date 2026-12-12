import type { ReactNode } from "react";

export function Badge({ children, tone }: { children: ReactNode; tone?: "pos" | "neg" | "warn" | "muted" }) {
  return <span className={`badge${tone ? ` badge-${tone}` : ""}`}>{children}</span>;
}

export function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "pos" | "neg" | "warn" }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <strong className={tone ? `tone-${tone}` : ""}>{value}</strong>
      {hint ? <span className="stat-hint">{hint}</span> : null}
    </div>
  );
}

export function Caption({ children }: { children: ReactNode }) {
  return <p className="muted small">{children}</p>;
}

export function download(name: string, body: string, type = "text/plain"): void {
  const blob = new Blob([body], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
