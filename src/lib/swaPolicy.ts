import { appendAuditLog } from "./auditLog";

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | "SWA";

export function isStopWorkAuthorityRequired(severity?: string | null): boolean {
  const normalized = String(severity || "").trim().toUpperCase();
  return normalized === "SWA" || normalized === "CRITICAL" || normalized === "STOP_WORK";
}

export function canCloseSafetyRecord(params: {
  severity?: string | null;
  canEdit: boolean;
  role?: string | null;
  hasSafetyApproval?: boolean;
}): { allowed: boolean; reason?: string } {
  if (!params.canEdit) {
    return { allowed: false, reason: "READ_ONLY_ROLE" };
  }
  if (isStopWorkAuthorityRequired(params.severity) && !params.hasSafetyApproval) {
    return { allowed: false, reason: "SWA_APPROVAL_REQUIRED" };
  }
  return { allowed: true };
}

export function escalateToStopWork(params: {
  workspaceId: string;
  workspaceName: string;
  actor: string;
  role: string;
  recordId: string;
  summary?: string;
}) {
  return appendAuditLog({
    workspaceId: params.workspaceId,
    workspaceName: params.workspaceName,
    actor: params.actor,
    role: params.role,
    action: "SWA_ESCALATE",
    targetType: "safety_record",
    targetId: params.recordId,
    summary: params.summary || "Escalated to Stop Work Authority",
  });
}
