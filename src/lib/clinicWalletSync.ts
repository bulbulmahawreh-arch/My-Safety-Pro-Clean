import type { WalletEntryType, WalletLedgerEntry } from "./clinicWallet";

const STORAGE_PREFIX = "msp_wallet_ledger_v1_";

export function loadLocalLedger(facilityCode: string): WalletLedgerEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + facilityCode);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalLedger(facilityCode: string, entries: WalletLedgerEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_PREFIX + facilityCode, JSON.stringify(entries));
  } catch {
    // ignore storage quota errors
  }
}

export async function appendWalletLedgerEntry(params: {
  facilityCode: string;
  entryType: WalletEntryType;
  amount: number;
  note?: string;
  referenceType?: string;
  referenceId?: string;
  overrideReason?: string;
  createdBy?: string;
  supabaseClient?: {
    from: (table: string) => {
      select: (cols: string) => any;
      insert: (row: Record<string, unknown>) => any;
    };
  } | null;
}): Promise<{ entry: WalletLedgerEntry; syncedToDb: boolean }> {
  const entry: WalletLedgerEntry = {
    id: "wl-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
    facility_code: params.facilityCode,
    entry_type: params.entryType,
    amount: Number(params.amount),
    reference_type: params.referenceType ?? null,
    reference_id: params.referenceId ?? null,
    note: params.note ?? null,
    override_reason: params.overrideReason ?? null,
    created_by: params.createdBy ?? null,
    created_at: new Date().toISOString(),
  };

  const current = loadLocalLedger(params.facilityCode);
  const next = [entry, ...current];
  saveLocalLedger(params.facilityCode, next);

  if (!params.supabaseClient) {
    return { entry, syncedToDb: false };
  }

  try {
    const { data: wallets, error: wErr } = await params.supabaseClient
      .from("clinic_wallets")
      .select("id")
      .eq("facility_code", params.facilityCode)
      .limit(1);

    if (wErr || !wallets || wallets.length === 0) {
      return { entry, syncedToDb: false };
    }

    const { error: iErr } = await params.supabaseClient
      .from("clinic_wallet_ledger")
      .insert({
        wallet_id: wallets[0].id,
        entry_type: entry.entry_type,
        amount: entry.amount,
        reference_type: entry.reference_type,
        reference_id: entry.reference_id,
        note: entry.note,
        override_reason: entry.override_reason,
        created_by: entry.created_by,
      });

    return { entry, syncedToDb: !iErr };
  } catch {
    return { entry, syncedToDb: false };
  }
}
