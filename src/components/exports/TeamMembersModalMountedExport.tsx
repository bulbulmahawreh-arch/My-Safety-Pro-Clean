"use client";

import { useMemo } from "react";
import { TeamMembersModalExportBar } from "@/components/exports/TeamMembersModalExportBar";
export type ExportRow = Record<string, string | number | null | undefined>;

export type GenericRecord = Record<string, unknown>;

export function mapToTeamMembersModalExportRows(items: ReadonlyArray<GenericRecord>): ExportRow[] {
  return items.map((item, idx) => {
    const id =
      (item.id as string | number | undefined) ??
      (item.code as string | number | undefined) ??
      idx + 1;
    const name =
      (item.name as string | undefined) ??
      (item.title as string | undefined) ??
      (item.label as string | undefined) ??
      (item.location as string | undefined) ??
      "";
    const status =
      (item.status as string | undefined) ??
      (item.state as string | undefined) ??
      "";
    const updatedAt =
      (item.updatedAt as string | undefined) ??
      (item.inspectedAt as string | undefined) ??
      (item.date as string | undefined) ??
      (item.createdAt as string | undefined) ??
      "";

    return {
      id: String(id),
      name: String(name),
      status: String(status),
      updatedAt: String(updatedAt),
    };
  });
}

export function TeamMembersModalMountedExport({
  items,
  reviewedAt,
}: {
  items: ReadonlyArray<GenericRecord>;
  reviewedAt?: string;
}) {
  const rows = useMemo(() => mapToTeamMembersModalExportRows(items), [items]);
  return <TeamMembersModalExportBar rows={rows} reviewedAt={reviewedAt} />;
}
