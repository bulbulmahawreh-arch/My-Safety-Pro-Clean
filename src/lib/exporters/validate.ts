import type { ExportDocument, ExportFormat, ExportValidationResult } from "@/types/export";

const MOJIBAKE_RE = /(?:Ã.|Ø.|Ù.|ï»¿|�)/;

export function sanitizeText(value: unknown, fallback = "—"): string {
  if (value === null || value === undefined) return fallback;
  const normalized = String(value)
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\uFFFD/g, "")
    .trim();
  return normalized.length > 0 ? normalized : fallback;
}

export function hasMojibake(value: string): boolean {
  return MOJIBAKE_RE.test(value);
}

export function validateExportDocument(doc: ExportDocument): ExportValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!doc.meta?.title || !doc.meta.title.trim()) {
    errors.push("عنوان التقرير مطلوب (meta.title).");
  }
  if (!Array.isArray(doc.columns) || doc.columns.length === 0) {
    errors.push("يجب تحديد عمود واحد على الأقل (columns).");
  }
  if (!Array.isArray(doc.rows)) {
    errors.push("يجب أن تكون الصفوف مصفوفة (rows).");
  }

  const keys = new Set<string>();
  for (const col of doc.columns ?? []) {
    if (!col.key || !col.label) {
      errors.push(`عمود غير مكتمل: ${col.key || "بدون مفتاح"}.`);
    }
    if (keys.has(col.key)) {
      warnings.push(`تكرار مفتاح العمود: ${col.key}.`);
    }
    keys.add(col.key);
    if (hasMojibake(col.label)) {
      errors.push(`اكتشاف ترميز تالف في عنوان العمود: ${col.key}.`);
    }
  }

  if (hasMojibake(doc.meta?.title ?? "")) {
    errors.push("اكتشاف ترميز تالف في عنوان المستند.");
  }

  (doc.rows ?? []).forEach((row, idx) => {
    for (const col of doc.columns ?? []) {
      const val = sanitizeText(row[col.key], "");
      if (hasMojibake(val)) {
        errors.push(`ترميز تالف في الصف ${idx + 1}، العمود ${col.key}.`);
      }
    }
  });

  return { ok: errors.length === 0, errors, warnings };
}

export function buildSafeFileName(baseName: string, ext: ExportFormat | string): string {
  const clean = baseName
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return `${clean || "export-document"}.${ext}`;
}
