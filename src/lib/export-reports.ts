import { SafetyRecord, ClinicEmergencyEntry } from '../types/safety';

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  if (str.includes(',') || str.includes('"') || str.includes(';')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsvFile(filename: string, headers: string[], rows: unknown[][]): void {
  if (typeof window === 'undefined') return;
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const bom = '\uFEFF';
  const blob = new Blob([bom + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportSafetyRecordsToCsv(records: SafetyRecord[]): void {
  const headers = [
      'رمز المرجع',
      'تاريخ الرصد',
      'تاريخ الاستحقاق',
      'المنطقة / القسم',
      'الخطر المرصود',
      'درجة الخطورة',
      'الحالة',
      'الإجراء التصحيحي',
    ];
  const rows = records.map((r) => [
    r.referenceCode,
    r.createdAt,
    r.dueDate || '-',
    r.zoneName,
    r.hazardTitle,
    r.severity,
    r.status,
    r.correctiveAction || '-',
  ]);
  downloadCsvFile(`my-safety-records-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
}

export function exportClinicLogsToCsv(logs: ClinicEmergencyEntry[]): void {
  const headers = [
      'رمز الحالة',
      'التاريخ',
      'النوع',
      'الموقع',
      'المصاب',
      'مقدم الإسعاف',
      'موعد المتابعة',
      'الحالة',

    ];
  const rows = logs.map((l) => [
    l.caseCode,
    l.createdAt,
    l.incidentType,
    l.locationZone,
    l.summary,
    l.firstAidGiven || '-',
    l.followUpDate || '-',
    l.status,
  ]);
  downloadCsvFile(`my-safety-clinic-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
}

export function exportPrintablePdfReport(
  title: string,
  subtitle: string,
  headers: string[],
  rows: string[][]
): void {
  if (typeof window === 'undefined') return;
  const win = window.open('', '_blank', 'width=1024,height=768');
  if (!win) return;

  const thHtml = headers
    .map(
      (h) =>
        `<th style="border:1px solid #cbd5e1;padding:8px 10px;background:#0f172a;color:#fff;font-size:12px;text-align:right;">${h}</th>`
    )
    .join('');

  const trHtml =
    rows.length === 0
      ? `<tr><td colspan="${headers.length}" style="border:1px solid #cbd5e1;padding:14px;text-align:center;color:#64748b;">لا توجد بيانات للطباعة</td></tr>`
      : rows
          .map(
            (row, idx) =>
              `<tr style="background:${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">${row
                .map(
                  (cell) =>
                    `<td style="border:1px solid #cbd5e1;padding:7px 9px;font-size:11.5px;color:#1e293b;vertical-align:top;">${cell}</td>`
                )
                .join('')}</tr>`
          )
          .join('');

  win.document.write(`<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>${title} - My Safety Pro</title>
  <style>
    body { font-family: Tahoma, Arial, sans-serif; direction: rtl; padding: 24px; color: #0f172a; }
    .header { border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; }
    .brand { font-size: 18px; font-weight: 800; color: #0f172a; }
    .sub { font-size: 12px; color: #475569; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    @media print { body { padding: 8px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">My Safety Pro | ${title}</div>
      <div class="sub">${subtitle}</div>
    </div>
    <div style="font-size:11px;color:#475569;">تاريخ الطباعة: ${new Date().toISOString().slice(0, 10)}</div>
  </div>
  <table>
    <thead><tr>${thHtml}</tr></thead>
    <tbody>${trHtml}</tbody>
  </table>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`);
  win.document.close();
}






