"use client";

import * as XLSX from "xlsx";
import type { ExportDocument } from "@/types/export";
import { buildSafeFileName, sanitizeText, validateExportDocument } from "./validate";

export function exportDocumentToXlsx(doc: ExportDocument, baseName = "export-document"): void {
  const validation = validateExportDocument(doc);
  if (!validation.ok) {
    throw new Error("\u0641\u0634\u0644 \u0627\u0644\u062a\u062d\u0642\u0642 \u0645\u0646 \u0627\u0644\u0645\u0633\u062a\u0646\u062f: " + validation.errors.join(" | "));
  }

  const headers = doc.columns.map((c) => sanitizeText(c.label));
  const dataRows = doc.rows.map((row) =>
    doc.columns.map((c) => sanitizeText(row[c.key]))
  );

  const metaParts = [
    doc.meta.code ? `\u0627\u0644\u0631\u0645\u0632: ${doc.meta.code}` : "",
    doc.meta.organization ? `\u0627\u0644\u062c\u0647\u0629: ${doc.meta.organization}` : "",
    doc.meta.location ? `\u0627\u0644\u0645\u0648\u0642\u0639: ${doc.meta.location}` : "",
    doc.meta.reviewedAt ? `\u0627\u0644\u0645\u0631\u0627\u062c\u0639\u0629: ${doc.meta.reviewedAt}` : "",
  ].filter(Boolean);

  const metaRows: string[][] = [
    [sanitizeText(doc.meta.title)],
    ...(metaParts.length > 0 ? [[metaParts.join(" | ")]] : []),
    [],
  ];

  const sheetData = [...metaRows, headers, ...dataRows];
  const ws = XLSX.utils.aoa_to_sheet(sheetData);

  ws["!cols"] = doc.columns.map((c) => ({ wch: c.width ?? 22 }));
  if (doc.columns.length > 1) {
    ws["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: doc.columns.length - 1 } },
      ...(metaRows.length === 3
        ? [{ s: { r: 1, c: 0 }, e: { r: 1, c: doc.columns.length - 1 } }]
        : []),
    ];
  }

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: (doc.meta.direction ?? "rtl") === "rtl" }] };

  const sheetName = (doc.meta.sheetName || "Report").slice(0, 31);
  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  XLSX.writeFile(wb, buildSafeFileName(baseName, "xlsx"));
}