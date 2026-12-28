export type WalletEntryType = "allocation" | "commitment" | "release" | "expense" | "refund";

export interface WalletLedgerEntry {
  id: string;
  facility_code: string;
  entry_type: WalletEntryType;
  amount: number;
  reference_type?: string | null;
  reference_id?: string | null;
  note?: string | null;
  override_reason?: string | null;
  created_by?: string | null;
  created_at: string;
}

export interface WalletRequisitionInput {
  id: string;
  status: string;
  suggestedQty?: number;
  unit?: string;
  unitCost?: number;
}

export interface WalletSnapshot {
  facility_code: string;
  currency: string;
  budget: number;
  committed: number;
  spent: number;
  available: number;
}

export function estimateUnitCost(unit?: string, explicitCost?: number): number {
  if (typeof explicitCost === "number" && Number.isFinite(explicitCost) && explicitCost > 0) {
    return explicitCost;
  }
  if (unit && (unit.includes("\u0644\u062a\u0631") || unit.toLowerCase().includes("liter"))) {
    return 18;
  }
  return 6;
}

export function calculateWalletSnapshot(params: {
  facility_code: string;
  currency?: string;
  baseBudget: number;
  entries: WalletLedgerEntry[];
  requisitions?: WalletRequisitionInput[];
}): WalletSnapshot {
  const { facility_code, currency = "JOD", baseBudget, entries, requisitions = [] } = params;

  let budget = Math.max(0, Number(baseBudget) || 0);
  let manualSpent = 0;
  let ledgerCommitted = 0;

  for (const e of entries) {
    const amt = Math.max(0, Number(e.amount) || 0);
    if (e.entry_type === "allocation") budget += amt;
    else if (e.entry_type === "expense") manualSpent += amt;
    else if (e.entry_type === "refund") manualSpent = Math.max(0, manualSpent - amt);
    else if (e.entry_type === "commitment") ledgerCommitted += amt;
    else if (e.entry_type === "release") ledgerCommitted = Math.max(0, ledgerCommitted - amt);
  }

  const reqCommitted = requisitions.reduce((sum, r) => {
    if (r.status === "\u0645\u0639\u062a\u0645\u062f" || r.status === "\u062a\u0645 \u0627\u0644\u0635\u0631\u0641") {
      const qty = Math.max(0, Number(r.suggestedQty) || 0);
      const cost = estimateUnitCost(r.unit, r.unitCost);
      return sum + qty * cost;
    }
    return sum;
  }, 0);

  const committed = Math.max(reqCommitted, ledgerCommitted);
  const spent = manualSpent;
  const available = budget - committed - spent;

  return {
    facility_code,
    currency,
    budget,
    committed,
    spent,
    available,
  };
}

export function canApproveRequisition(
  snapshot: WalletSnapshot,
  requisitionCost: number,
  overrideReason?: string
): { allowed: boolean; reason?: string } {
  const cost = Math.max(0, Number(requisitionCost) || 0);
  if (cost <= snapshot.available) {
    return { allowed: true };
  }
  if (overrideReason && overrideReason.trim().length >= 5) {
    return { allowed: true };
  }
  return {
    allowed: false,
    reason:
      "\u0627\u0644\u0631\u0635\u064a\u062f \u0627\u0644\u0645\u062a\u0627\u062d (" +
      snapshot.available.toFixed(2) +
      " " +
      snapshot.currency +
      ") \u0644\u0627 \u064a\u0643\u0641\u064a \u0644\u0627\u0639\u062a\u0645\u0627\u062f \u0627\u0644\u0637\u0644\u0628 (" +
      cost.toFixed(2) +
      " " +
      snapshot.currency +
      "). \u0623\u062f\u062e\u0644 \u0633\u0628\u0628 \u062a\u062c\u0627\u0648\u0632 \u0627\u0644\u0645\u0648\u0627\u0632\u0646\u0629 \u0644\u0644\u062a\u062f\u0642\u064a\u0642.",
  };
}
