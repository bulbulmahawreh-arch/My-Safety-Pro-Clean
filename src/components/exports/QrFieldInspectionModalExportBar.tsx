"use client";

import React, { useMemo } from "react";
import { ExportMenu } from "@/components/ExportMenu";
import { exportDocumentToXlsx } from "@/lib/exporters/xlsx";
import type { ExportDocument } from "@/types/export";

export interface QrFieldInspectionModalExportProps {
  rows: Array<Record<string, string | number | null | undefined>>;
  reviewedAt?: string;
}

export function buildQrFieldInspectionModalExportDocument(
  rows: Array<Record<string, string | number | null | undefined>>,
  reviewedAt?: string
): ExportDocument {
  return {
    meta: {
      title: "\u062a\u0642\u0631\u064a\u0631 \u0627\u0644\u0641\u062d\u0635 \u0627\u0644\u0645\u064a\u062f\u0627\u0646\u064a (QR)",
      code: "QR-INSP",
      organization: "\u0627\u0644\u0634\u0631\u0643\u0629 \u0627\u0644\u062a\u062c\u0627\u0631\u064a\u0629 \u0644\u0644\u0645\u0648\u0627\u062f \u0627\u0644\u0623\u0633\u0627\u0633\u064a\u0629 - \u0645\u062c\u0645\u0648\u0639\u0629 \u0634\u0639\u0628\u0627\u0646",
      location: "\u0627\u0644\u0642\u0633\u0637\u0644",
      reviewedAt: reviewedAt ?? new Date().toISOString().slice(0, 10),
      direction: "rtl",
      sheetName: "QrInspection",
    },
    columns: [
      { key: "id", label: "\u0627\u0644\u0631\u0645\u0632", width: 14, align: "center", type: "code" },
      { key: "name", label: "\u0627\u0644\u0628\u064a\u0627\u0646", width: 32, align: "right", type: "text" },
      { key: "status", label: "\u0627\u0644\u062d\u0627\u0644\u0629", width: 18, align: "center", type: "text" },
      { key: "updatedAt", label: "\u0627\u0644\u062a\u0627\u0631\u064a\u062e", width: 16, align: "center", type: "date" },
    ],
    rows,
  };
}

export function QrFieldInspectionModalExportBar({ rows, reviewedAt }: QrFieldInspectionModalExportProps) {
  const exportDoc = useMemo(
    () => buildQrFieldInspectionModalExportDocument(rows, reviewedAt),
    [rows, reviewedAt]
  );

  return (
    <ExportMenu
      document={exportDoc}
      baseName="qr-field-inspection"
      formats={["csv", "json", "html", "txt"]}
      onExportXlsx={(doc, name) => exportDocumentToXlsx(doc, name)}
    />
  );
}