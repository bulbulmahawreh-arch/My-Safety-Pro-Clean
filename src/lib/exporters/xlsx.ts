$file = ".\src\lib\exporters\xlsx.ts"
$raw  = Get-Content $file -Raw -Encoding UTF8

$oldBlock = @'
const isRtl = (doc.meta.direction ?? "rtl") === "rtl";
ws["!views"] = [{ RTL: isRtl }];

const colCount = Math.max(doc.columns.length, 1);
const computedWidths = doc.columns.map((c, colIdx) => {
  const headerLen = String(headers[colIdx] ?? "").length;
  const maxCellLen = dataRows.reduce(
    (max, r) => Math.max(max, String(r[colIdx] ?? "").length),
    0
  );
  const baseWidth = c.width ?? 22;
  const autoWidth = Math.min(Math.max(headerLen + 6, maxCellLen + 6, baseWidth), 64);
  return { wch: autoWidth };
});
ws["!cols"] = computedWidths;

if (colCount > 1) {
  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } },
    ...(metaRows.length === 3
      ? [{ s: { r: 1, c: 0 }, e: { r: 1, c: colCount - 1 } }]
      : []),
  ];
}

const calcLines = (text: string, width: number) =>
  Math.max(1, Math.ceil(String(text ?? "").length / Math.max(width - 3, 10)));

const titleLines = calcLines(String(metaRows[0]?.[0] ?? ""), colCount * 18);
const metaRowHeights =
  metaRows.length === 3
    ? [{ hpt: Math.max(36, titleLines * 24 + 10) }, { hpt: 26 }, { hpt: 14 }]
    : [{ hpt: Math.max(36, titleLines * 24 + 10) }, { hpt: 14 }];

const headerHeight = Math.max(
  30,
  ...headers.map((h, i) => calcLines(String(h), computedWidths[i]?.wch ?? 22) * 20 + 10)
);

const bodyRowHeights = dataRows.map((row) => {
  const maxLines = Math.max(
    1,
    ...row.map((cell, i) => calcLines(String(cell ?? ""), computedWidths[i]?.wch ?? 22))
  );
  return { hpt: Math.max(32, maxLines * 22 + 12) };
});

ws["!rows"] = [...metaRowHeights, { hpt: headerHeight }, ...bodyRowHeights];
'@

$newBlock = @'
const isRtl = (doc.meta.direction ?? "rtl") === "rtl";
ws["!views"] = [{ RTL: isRtl }];

const colCount = Math.max(doc.columns.length, 1);
const computedWidths = doc.columns.map((c, colIdx) => {
  const headerLen = String(headers[colIdx] ?? "").length;
  const maxCellLen = dataRows.reduce(
    (max, r) => Math.max(max, String(r[colIdx] ?? "").length),
    0
  );
  const baseWidth = c.width ?? 22;
  const autoWidth = Math.min(Math.max(headerLen + 6, maxCellLen + 6, baseWidth), 64);
  return { wch: autoWidth };
});
ws["!cols"] = computedWidths;

if (colCount > 1) {
  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } },
    ...(metaRows.length === 3
      ? [{ s: { r: 1, c: 0 }, e: { r: 1, c: colCount - 1 } }]
      : []),
  ];
}

const calcLines = (text: string, width: number) =>
  Math.max(1, Math.ceil(String(text ?? "").length / Math.max(width - 3, 10)));

const titleLines = calcLines(String(metaRows[0]?.[0] ?? ""), colCount * 18);
const metaRowHeights =
  metaRows.length === 3
    ? [{ hpt: Math.max(36, titleLines * 24 + 10) }, { hpt: 26 }, { hpt: 14 }]
    : [{ hpt: Math.max(36, titleLines * 24 + 10) }, { hpt: 14 }];

const headerHeight = Math.max(
  30,
  ...headers.map((h, i) => calcLines(String(h), computedWidths[i]?.wch ?? 22) * 20 + 10)
);

const bodyRowHeights = dataRows.map((row) => {
  const maxLines = Math.max(
    1,
    ...row.map((cell, i) => calcLines(String(cell ?? ""), computedWidths[i]?.wch ?? 22))
  );
  return { hpt: Math.max(32, maxLines * 22 + 12) };
});

ws["!rows"] = [...metaRowHeights, { hpt: headerHeight }, ...bodyRowHeights];
'@

if ($raw.Contains($oldBlock)) {
  $updated = $raw.Replace($oldBlock, $newBlock)
  Set-Content -Path $file -Value $updated -Encoding UTF8
  Write-Host "Updated xlsx.ts successfully"
} else {
  Write-Host "Block not matched - inspect formatting/line endings in xlsx.ts"
}
