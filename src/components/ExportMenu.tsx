"use client";

import React, { useId, useState } from "react";
import type { ExportDocument, ExportFormat } from "@/types/export";
import { buildExportArtifact, triggerBrowserDownload } from "@/lib/exporters";

interface ExportMenuProps {
  document: ExportDocument;
  baseName?: string;
  formats?: Array<Exclude<ExportFormat, "xlsx">>;
  onExportXlsx?: (doc: ExportDocument, baseName: string) => Promise<void> | void;
}

export function ExportMenu({
  document: doc,
  baseName = "export-document",
  formats = ["csv", "json", "html", "txt"],
  onExportXlsx,
}: ExportMenuProps) {
  const a11yId = useId();
  const [error, setError] = useState<string | null>(null);

  const handleDownload = async (format: ExportFormat) => {
    setError(null);
    try {
      if (format === "xlsx") {
        if (!onExportXlsx) {
          throw new Error("معالج تصدير XLSX غير مفعّل لهذا النموذج.");
        }
        await onExportXlsx(doc, baseName);
        return;
      }
      const artifact = buildExportArtifact(doc, format, baseName);
      triggerBrowserDownload(artifact);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر إتمام التحميل.");
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2" dir="rtl">
      {onExportXlsx && (
        <button
          type="button"
          id={`${a11yId}-xlsx`}
          name="export-xlsx"
          onClick={() => handleDownload("xlsx")}
          className="rounded-md bg-slate-800 px-3 py-1.5 text-sm text-white hover:bg-slate-700"
        >
          تحميل XLSX
        </button>
      )}
      {formats.map((fmt) => (
        <button
          key={fmt}
          type="button"
          id={`${a11yId}-${fmt}`}
          name={`export-${fmt}`}
          onClick={() => handleDownload(fmt)}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 hover:bg-slate-50"
        >
          تحميل {fmt.toUpperCase()}
        </button>
      ))}
      {error && (
        <span role="alert" className="text-xs text-red-600">
          {error}
        </span>
      )}
    </div>
  );
}
