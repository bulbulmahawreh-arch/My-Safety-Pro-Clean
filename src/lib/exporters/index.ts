import type { ExportDocument, ExportFormat } from "@/types/export";
import { renderCsvContent } from "./csv";
import { renderJsonContent } from "./json";
import { renderPrintableHtml } from "./printableHtml";
import { buildSafeFileName, sanitizeText, validateExportDocument } from "./validate";

export interface ExportArtifact {
  fileName: string;
  mimeType: string;
  content: string;
}

export function buildExportArtifact(
  doc: ExportDocument,
  format: Exclude<ExportFormat, "xlsx">,
  baseName = "report"
): ExportArtifact {
  const validation = validateExportDocument(doc);
  if (!validation.ok) {
    throw new Error(`فشل التحقق من المستند: ${validation.errors.join(" | ")}`);
  }

  if (format === "csv") {
    return {
      fileName: buildSafeFileName(baseName, "csv"),
      mimeType: "text/csv;charset=utf-8",
      content: renderCsvContent(doc, { includeBom: true, includeMetaHeader: true }),
    };
  }

  if (format === "json") {
    return {
      fileName: buildSafeFileName(baseName, "json"),
      mimeType: "application/json;charset=utf-8",
      content: renderJsonContent(doc),
    };
  }

  if (format === "html") {
    return {
      fileName: buildSafeFileName(baseName, "html"),
      mimeType: "text/html;charset=utf-8",
      content: renderPrintableHtml(doc),
    };
  }

  const lines = [
    doc.meta.title,
    "=".repeat(40),
    ...doc.rows.map((r, i) =>
      `${i + 1}. ${doc.columns.map((c) => `${c.label}: ${sanitizeText(r[c.key])}`).join(" | ")}`
    ),
  ];

  return {
    fileName: buildSafeFileName(baseName, "txt"),
    mimeType: "text/plain;charset=utf-8",
    content: `\uFEFF${lines.join("\r\n")}`,
  };
}

export function triggerBrowserDownload(artifact: ExportArtifact): void {
  const blob = new Blob([artifact.content], { type: artifact.mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = artifact.fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
