export type ExportFormat = "xlsx" | "csv" | "json" | "html" | "txt";

export type ExportColumnType = "code" | "text" | "severity" | "date" | "number";

export type ExportSeverity = "critical" | "high" | "medium" | "low";

export interface ExportColumn {
  key: string;
  label: string;
  width?: number;
  align?: "right" | "center" | "left";
  type?: ExportColumnType;
}

export interface ExportMeta {
  title: string;
  subtitle?: string;
  code?: string;
  organization?: string;
  location?: string;
  reviewedAt?: string;
  direction?: "rtl" | "ltr";
  sheetName?: string;
}

export interface ExportSection {
  title: string;
  columns: ExportColumn[];
  rows: Array<Record<string, string | number | null | undefined>>;
}

export interface ExportDocument {
  meta: ExportMeta;
  columns: ExportColumn[];
  rows: Array<Record<string, string | number | null | undefined>>;
  sections?: ExportSection[];
  notes?: string[];
}

export interface ExportValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
}
