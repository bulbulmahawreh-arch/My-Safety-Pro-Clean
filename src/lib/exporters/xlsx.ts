import * as XLSX from "xlsx";
import type { ExportDocument } from "@/types/export";
import { buildSafeFileName, sanitizeText, validateExportDocument } from "./validate";

function calcLines(text: string, width: number): number {
  const safe = String(text ?? "");
  if (!safe) return 1;
  const usable = Math.max(width - 3, 10);
  return safe
    .split(/\r?\n/)
    .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / usable)), 0);
}

export function exportDocumentToXlsx(
  doc: ExportDocument,
  baseName = "export-document"
): void {
  const validation = validateExportDocument(doc);
  if (!validation.ok) {
    throw new Error("Export validation failed: " + validation.errors.join(" | "));
  }

  const headers = doc.columns.map((c) => sanitizeText(c.label));
  const dataRows = doc.rows.map((row) =>
    doc.columns.map((c) => sanitizeText(row[c.key]))
  );

  const metaParts = [
    doc.meta.code ? `Code: ${doc.meta.code}` : "",
    doc.meta.organization ? `Org: ${doc.meta.organization}` : "",
    doc.meta.location ? `Location: ${doc.meta.location}` : "",
    doc.meta.reviewedAt ? `Reviewed: ${doc.meta.reviewedAt}` : "",
  ].filter(Boolean);

  const metaRows: string[][] = [
    [sanitizeText(doc.meta.title)],
    ...(metaParts.length > 0 ? [[metaParts.join(" | ")]] : []),
    [],
  ];

  const sheetData = [...metaRows, headers, ...dataRows];
  const ws = XLSX.utils.aoa_to_sheet(sheetData);

  const colCount = Math.max(doc.columns.length, 1);
  const computedWidths = doc.columns.map((c, colIdx) => {
    const headerLen = String(headers[colIdx] ?? "").length;
    const maxCellLen = dataRows.reduce(
      (max, r) => Math.max(max, String(r[colIdx] ?? "").length),
      0
    );
    const baseWidth = c.width ?? 22;
    const autoWidth = Math.min(
      Math.max(headerLen + 6, maxCellLen + 6, baseWidth),
      64
    );
    return { wch: autoWidth };
  });
  ws["!cols"] = computedWidths;

  if (colCount > 1) {
    ws["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } },
      ...(metaRows.length === 3
        ? [{ s: { r: 1, c: 0 }, e: { r: 1, c: colCount - 1 } }]
        : []),
    ];
  }

  const isRtl = (doc.meta.direction ?? "rtl") === "rtl";
  ws["!views"] = [{ RTL: isRtl }];

  const titleLines = calcLines(String(metaRows[0]?.[0] ?? ""), colCount * 18);
  const metaRowHeights =
    metaRows.length === 3
      ? [
          { hpt: Math.max(36, titleLines * 24 + 10) },
          { hpt: 26 },
          { hpt: 14 },
        ]
      : [{ hpt: Math.max(36, titleLines * 24 + 10) }, { hpt: 14 }];

  const headerHeight = Math.max(
    30,
    ...headers.map(
      (h, i) => calcLines(String(h), computedWidths[i]?.wch ?? 22) * 20 + 10
    )
  );

  const bodyRowHeights = dataRows.map((row) => {
    const maxLines = Math.max(
      1,
      ...row.map((cell, i) =>
        calcLines(String(cell ?? ""), computedWidths[i]?.wch ?? 22)
      )
    );
    return { hpt: Math.max(32, maxLines * 22 + 12) };
  });

  ws["!rows"] = [...metaRowHeights, { hpt: headerHeight }, ...bodyRowHeights];

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: isRtl }] };

  const sheetName = (doc.meta.sheetName || "Report").slice(0, 31);
  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  XLSX.writeFile(wb, buildSafeFileName(baseName, "xlsx"));
}

