export type AuditAction =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "EXPORT_CSV"
  | "EXPORT_PDF"
  | "SWA_ESCALATE";

export interface AuditEntry {
  id: string;
  timestamp: string;
  workspaceId: string;
  workspaceName: string;
  actor: string;
  role: string;
  action: AuditAction;
  targetType: string;
  targetId?: string;
  summary?: string;
}

const AUDIT_STORAGE_KEY = "safety_pro_audit_log_v1";

export function readAuditLog(): AuditEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(AUDIT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendAuditLog(entry: Omit<AuditEntry, "id" | "timestamp">): AuditEntry {
  const record: AuditEntry = {
    ...entry,
    id: "aud_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
    timestamp: new Date().toISOString(),
  };

  if (typeof window !== "undefined") {
    try {
      const current = readAuditLog();
      const next = [record, ...current].slice(0, 500);
      window.localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors in restricted browsers
    }
  }

  return record;
}

export function buildExportHeaderLines(meta: {
  workspaceName: string;
  actor: string;
  role: string;
  reportTitle: string;
}): string[] {
  return [
    `# Report: ${meta.reportTitle}`,
    `# Workspace: ${meta.workspaceName}`,
    `# Actor: ${meta.actor || "unknown"} (${meta.role || "Member"})`,
    `# GeneratedAt: ${new Date().toISOString()}`,
  ];
}
