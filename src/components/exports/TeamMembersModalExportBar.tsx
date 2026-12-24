"use client";

import React, { useMemo } from "react";
import { ExportMenu } from "@/components/ExportMenu";
import { exportDocumentToXlsx } from "@/lib/exporters/xlsx";
import type { ExportDocument } from "@/types/export";

export interface TeamMembersModalExportProps {
  rows: Array<Record<string, string | number | null | undefined>>;
  reviewedAt?: string;
}

export function buildTeamMembersModalExportDocument(
  rows: Array<Record<string, string | number | null | undefined>>,
  reviewedAt?: string
): ExportDocument {
  return {
    meta: {
      title: "سجل أعضاء فريق السلامة",
      code: "TEAM-REG",
      organization: "الشركة التجارية للمواد الأساسية - مجموعة شعبان",
      location: "القسطل",
      reviewedAt: reviewedAt ?? new Date().toISOString().slice(0, 10),
      direction: "rtl",
      sheetName: "TeamMembers",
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

export function TeamMembersModalExportBar({ rows, reviewedAt }: TeamMembersModalExportProps) {
  const exportDoc = useMemo(
    () => buildTeamMembersModalExportDocument(rows, reviewedAt),
    [rows, reviewedAt]
  );

  return (
    <ExportMenu
      document={exportDoc}
      baseName="team-members"
      formats={["csv", "json", "html", "txt"]}
      onExportXlsx={(doc, name) => exportDocumentToXlsx(doc, name)}
    />
  );
}
