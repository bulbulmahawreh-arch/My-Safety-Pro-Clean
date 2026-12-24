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
      title: "تقرير الفحص الميداني (QR)",
      code: "QR-INSP",
      organization: "الشركة التجارية للمواد الأساسية - مجموعة شعبان",
      location: "القسطل",
      reviewedAt: reviewedAt ?? new Date().toISOString().slice(0, 10),
      direction: "rtl",
      sheetName: "QrInspection",
    },
    columns: [
      { key: "id", label: "الرمز", width: 14, align: "center", type: "code" },
      { key: "name", label: "البيان", width: 32, align: "right", type: "text" },
      { key: "status", label: "الحالة", width: 18, align: "center", type: "text" },
      { key: "updatedAt", label: "التاريخ", width: 16, align: "center", type: "date" },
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
