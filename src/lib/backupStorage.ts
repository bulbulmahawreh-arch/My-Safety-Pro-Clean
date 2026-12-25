export interface BackupPayload {
  app: "my-safety-pro";
  version: 1;
  exportedAt: string;
  origin: string;
  keys: Record<string, string>;
}

const PREFIX_HINTS = ["safety", "my-safety", "msp_", "permit", "fire", "vehicle", "risk", "clinic"];

function isAppStorageKey(key: string): boolean {
  const lower = key.toLowerCase();
  return PREFIX_HINTS.some((p) => lower.includes(p));
}

export function collectLocalStorageBackup(includeAllKeys = false): BackupPayload {
  const keys: Record<string, string> = {};
  if (typeof window === "undefined") {
    return {
      app: "my-safety-pro",
      version: 1,
      exportedAt: new Date().toISOString(),
      origin: "",
      keys,
    };
  }

  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i);
    if (!key) continue;
    if (includeAllKeys || isAppStorageKey(key) || window.localStorage.length <= 40) {
      const val = window.localStorage.getItem(key);
      if (val !== null) keys[key] = val;
    }
  }

  return {
    app: "my-safety-pro",
    version: 1,
    exportedAt: new Date().toISOString(),
    origin: window.location.origin,
    keys,
  };
}

export function downloadJsonBackup(includeAllKeys = false): { count: number; filename: string } {
  const payload = collectLocalStorageBackup(includeAllKeys);
  const count = Object.keys(payload.keys).length;
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `my-safety-pro-backup-${stamp}.json`;

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { count, filename };
}

export function parseAndValidateBackup(rawText: string): {
  ok: boolean;
  error?: string;
  payload?: BackupPayload;
} {
  try {
    const parsed = JSON.parse(rawText) as Partial<BackupPayload>;
    if (!parsed || typeof parsed !== "object") {
      return { ok: false, error: "??? JSON ??? ????." };
    }
    if (!parsed.keys || typeof parsed.keys !== "object" || Array.isArray(parsed.keys)) {
      return { ok: false, error: "????? ?? ????? ??? ??? keys ???????." };
    }

    const cleanKeys: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed.keys)) {
      if (typeof k === "string" && typeof v === "string") {
        cleanKeys[k] = v;
      }
    }

    return {
      ok: true,
      payload: {
        app: "my-safety-pro",
        version: 1,
        exportedAt: typeof parsed.exportedAt === "string" ? parsed.exportedAt : new Date().toISOString(),
        origin: typeof parsed.origin === "string" ? parsed.origin : "",
        keys: cleanKeys,
      },
    };
  } catch {
    return { ok: false, error: "\u062a\u0639\u0630\u0651\u0631 \u0642\u0631\u0627\u0621\u0629 \u0645\u0644\u0641 JSON. \u062a\u0623\u0643\u062f \u0645\u0646 \u0633\u0644\u0627\u0645\u0629 \u0627\u0644\u0645\u0644\u0641." }
    }
  }

export function restoreLocalStorageBackup(
  payload: BackupPayload,
  mode: "merge" | "replace" = "merge"
): { restoredCount: number } {
  if (typeof window === "undefined") return { restoredCount: 0 };

  if (mode === "replace") {
    window.localStorage.clear();
  }

  let restoredCount = 0;
  for (const [key, value] of Object.entries(payload.keys)) {
    window.localStorage.setItem(key, value);
    restoredCount += 1;
  }

  return { restoredCount };
}
