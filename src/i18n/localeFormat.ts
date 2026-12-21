export function formatLocaleNumber(
  value: number | string,
  isAr: boolean,
  options?: Intl.NumberFormatOptions
): string {
  const num = typeof value === "string" ? Number(value) : value;
  if (Number.isNaN(num)) return String(value);
  return new Intl.NumberFormat(isAr ? "ar-EG" : "en-US", {
    useGrouping: false,
    ...options,
  }).format(num);
}

export function formatLocalePercent(value: number, isAr: boolean): string {
  const formatted = formatLocaleNumber(value, isAr);
  return isAr ? `${formatted}?` : `${formatted}%`;
}

export function getDatePlaceholder(isAr: boolean): string {
  return isAr ? "??? / ??? / ???" : "dd / mm / yyyy";
}

export function getLocaleDir(isAr: boolean): "rtl" | "ltr" {
  return isAr ? "rtl" : "ltr";
}
