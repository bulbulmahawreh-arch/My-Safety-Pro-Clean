import type { ExportDocument } from "@/types/export";
import { sanitizeText, validateExportDocument } from "./validate";

export interface CsvExportOptions {
  delimiter?: "," | ";";
  includeBom?: boolean;
  includeMetaHeader?: boolean;
}

function escapeCsvCell(value: string, delimiter: string): string {
  const needsQuotes =
    value.includes('"') ||
    value.includes("\n") ||
    value.includes("\r") ||
    value.includes(delimiter);
  const escaped = value.replace(/"/g, '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

export function renderCsvContent(
  doc: ExportDocument,
  options: CsvExportOptions = {}
): string {
  const validation = validateExportDocument(doc);
  if (!validation.ok) {
    throw new Error(`فشل التحقق من المستند قبل التصدير: ${validation.errors.join(" | ")}`);
  }

  const delimiter = options.delimiter ?? ",";
  const includeBom = options.includeBom ?? true;
  const includeMeta = options.includeMetaHeader ?? true;
  const lines: string[] = [];

  if (includeMeta) {
    lines.push(escapeCsvCell(doc.meta.title, delimiter));
    const metaParts = [
      doc.meta.code ? `الرمز: ${doc.meta.code}` : "",
      doc.meta.organization ? `الجهة: ${doc.meta.organization}` : "",
      doc.meta.location ? `الموقع: ${doc.meta.location}` : "",
      doc.meta.reviewedAt ? `تاريخ المراجعة: ${doc.meta.reviewedAt}` : "",
    ].filter(Boolean);
    if (metaParts.length > 0) {
      lines.push(escapeCsvCell(metaParts.join(" | "), delimiter));
    }
    lines.push("");
  }

  lines.push(
    doc.columns.map((c) => escapeCsvCell(sanitizeText(c.label), delimiter)).join(delimiter)
  );

  for (const row of doc.rows) {
    lines.push(
      doc.columns
        .map((c) => escapeCsvCell(sanitizeText(row[c.key]), delimiter))
        .join(delimiter)
    );
  }

  if (doc.notes && doc.notes.length > 0) {
    lines.push("");
    lines.push(escapeCsvCell("ملاحظات", delimiter));
    for (const note of doc.notes) {
      lines.push(escapeCsvCell(sanitizeText(note), delimiter));
    }
  }

  const body = lines.join("\r\n");
  return includeBom ? `\uFEFF${body}` : body;
}
