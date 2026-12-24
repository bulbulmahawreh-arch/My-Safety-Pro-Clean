import type { ExportDocument } from "@/types/export";
import { validateExportDocument } from "./validate";

export function renderJsonContent(doc: ExportDocument): string {
  const validation = validateExportDocument(doc);
  if (!validation.ok) {
    throw new Error(`فشل التحقق من المستند قبل التصدير: ${validation.errors.join(" | ")}`);
  }

  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      encoding: "UTF-8",
      schemaVersion: "1.0",
      ...doc,
    },
    null,
    2
  );
}
