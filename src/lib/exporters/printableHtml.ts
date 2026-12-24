import type { ExportDocument } from "@/types/export";
import { sanitizeText, validateExportDocument } from "./validate";

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderPrintableHtml(doc: ExportDocument): string {
  const validation = validateExportDocument(doc);
  if (!validation.ok) {
    throw new Error(`فشل التحقق من المستند قبل التصدير: ${validation.errors.join(" | ")}`);
  }

  const dir = doc.meta.direction ?? "rtl";
  const ths = doc.columns
    .map(
      (c) =>
        `<th style="text-align:${c.align ?? (dir === "rtl" ? "right" : "left")}">${escapeHtml(
          sanitizeText(c.label)
        )}</th>`
    )
    .join("");

  const trs = doc.rows
    .map((row) => {
      const tds = doc.columns
        .map((c) => {
          const val = sanitizeText(row[c.key]);
          const align = c.type === "code" || c.type === "date" ? "center" : c.align ?? "right";
          return `<td style="text-align:${align}">${escapeHtml(val)}</td>`;
        })
        .join("");
      return `<tr>${tds}</tr>`;
    })
    .join("");

  const notesHtml =
    doc.notes && doc.notes.length > 0
      ? `<div class="notes"><h3>ملاحظات</h3><ul>${doc.notes
          .map((n) => `<li>${escapeHtml(sanitizeText(n))}</li>`)
          .join("")}</ul></div>`
      : "";

  return `<!doctype html>
<html lang="ar" dir="${dir}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(doc.meta.title)}</title>
  <style>
    @page { size: A4 landscape; margin: 14mm; }
    body { font-family: "Segoe UI", Tahoma, Arial, sans-serif; color: #0f172a; margin: 0; }
    .banner { background: #1b365d; color: #fff; padding: 14px 18px; border-radius: 6px; margin-bottom: 12px; }
    .banner h1 { margin: 0 0 4px; font-size: 18px; }
    .meta { font-size: 12px; opacity: 0.92; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    th { background: #2c5282; color: #fff; padding: 8px 10px; border: 1px solid #cbd5e1; }
    td { padding: 8px 10px; border: 1px solid #cbd5e1; vertical-align: top; }
    tbody tr:nth-child(even) { background: #f8fafc; }
    .notes { margin-top: 14px; font-size: 12px; }
  </style>
</head>
<body>
  <div class="banner">
    <h1>${escapeHtml(doc.meta.title)}</h1>
    <div class="meta">${escapeHtml(
      [doc.meta.code, doc.meta.organization, doc.meta.location, doc.meta.reviewedAt]
        .filter(Boolean)
        .join(" · ")
    )}</div>
  </div>
  <table>
    <thead><tr>${ths}</tr></thead>
    <tbody>${trs}</tbody>
  </table>
  ${notesHtml}
</body>
</html>`;
}
