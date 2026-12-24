"use client";

import React, { useMemo } from "react";
import { ExportMenu } from "@/components/ExportMenu";
import { exportDocumentToXlsx } from "@/lib/exporters/xlsx";
import type { ExportDocument } from "@/types/export";

export interface WaterAndHandheldFireModuleExportProps {
  rows: Array<Record<string, string | number | null | undefined>>;
  reviewedAt?: string;
}

export function buildWaterAndHandheldFireModuleExportDocument(
  rows: Array<Record<string, string | number | null | undefined>>,
  reviewedAt?: string
): ExportDocument {
  return {
    meta: {
      title: "سجل شبكة المياه والطفايات اليدوية",
      code: "FIRE-NET",
      organization: "الشركة التجارية للمواد الأساسية - مجموعة شعبان",
      location: "القسطل",
      reviewedAt: reviewedAt ?? new Date().toISOString().slice(0, 10),
      direction: "rtl",
      sheetName: "WaterFire",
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

export function WaterAndHandheldFireModuleExportBar({ rows, reviewedAt }: WaterAndHandheldFireModuleExportProps) {
  const exportDoc = useMemo(
    () => buildWaterAndHandheldFireModuleExportDocument(rows, reviewedAt),
    [rows, reviewedAt]
  );

  return (
    <ExportMenu
      document={exportDoc}
      baseName="water-handheld-fire"
      formats={["csv", "json", "html", "txt"]}
      onExportXlsx={(doc, name) => exportDocumentToXlsx(doc, name)}
    />
  );
}
