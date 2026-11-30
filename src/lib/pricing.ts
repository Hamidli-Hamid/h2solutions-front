import type { Locale } from "@/i18n-config";

/**
 * "1 500" with a no-break space in az and ru — how prices are written there
 * (Intl gives az "1.500"); "1,500" in English.
 */
export function formatAmount(amount: number, lang: Locale): string {
  if (lang === "en") {
    return new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(amount);
  }
  return Math.round(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
}

/**
 * Admin values arrive as text ("1500", "1"), the bundled copy as numbers and
 * booleans; both are read here so the page works on either.
 */
export function amountOf(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(String(value ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function flagOf(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  return ["1", "true", "yes", "bəli", "beli"].includes(String(value ?? "").trim().toLowerCase());
}
