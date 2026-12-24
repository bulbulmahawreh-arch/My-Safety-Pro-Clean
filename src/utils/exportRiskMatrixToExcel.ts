import * as XLSX from 'xlsx';

export interface RiskMatrixRow {
  activity: string;
  hazard: string;
  likelihood: number;
  severity: number;
  controls: string;
  residualLikelihood: number;
  residualSeverity: number;
  owner: string;
}

export function exportRiskMatrixToExcel(
  rows: RiskMatrixRow[],
  fileName = 'risk-assessment-matrix.xlsx'
): void {
  const formattedRows = rows.map((row, index) => {
    const initialScore = row.likelihood * row.severity;
    const residualScore = row.residualLikelihood * row.residualSeverity;

    return {
      '\u0645': index + 1,
      '\u0627\u0644\u0646\u0634\u0627\u0637 / \u0627\u0644\u0639\u0645\u0644\u064a\u0629': row.activity,
      '\u0627\u0644\u062e\u0637\u0631 \u0627\u0644\u0645\u062d\u062a\u0645\u0644': row.hazard,
      '\u0627\u0644\u0627\u062d\u062a\u0645\u0627\u0644\u064a\u0629': row.likelihood,
      '\u0627\u0644\u0634\u062f\u0629': row.severity,
      '\u062f\u0631\u062c\u0629 \u0627\u0644\u062e\u0637\u0648\u0631\u0629 \u0627\u0644\u0623\u0648\u0644\u064a\u0629': initialScore,
      '\u0627\u0644\u0645\u0633\u062a\u0648\u0649 \u0627\u0644\u0623\u0648\u0644\u064a': getRiskLevelAr(initialScore),
      '\u0625\u062c\u0631\u0627\u0621\u0627\u062a \u0627\u0644\u062a\u062d\u0643\u0645': row.controls,
      '\u0627\u0644\u0627\u062d\u062a\u0645\u0627\u0644\u064a\u0629 \u0627\u0644\u0645\u062a\u0628\u0642\u064a\u0629': row.residualLikelihood,
      '\u0627\u0644\u0634\u062f\u0629 \u0627\u0644\u0645\u062a\u0628\u0642\u064a\u0629': row.residualSeverity,
      '\u0627\u0644\u062f\u0631\u062c\u0629 \u0627\u0644\u0645\u062a\u0628\u0642\u064a\u0629': residualScore,
      '\u0627\u0644\u0645\u0633\u062a\u0648\u0649 \u0627\u0644\u0645\u062a\u0628\u0642\u064a': getRiskLevelAr(residualScore),
      '\u0627\u0644\u0645\u0633\u0624\u0648\u0644 \u0639\u0646 \u0627\u0644\u0625\u063a\u0644\u0627\u0642': row.owner,
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(formattedRows);
  worksheet['!views'] = [{ RTL: true }];
  worksheet['!cols'] = [
    { wch: 6 }, { wch: 28 }, { wch: 28 }, { wch: 12 }, { wch: 10 },
    { wch: 18 }, { wch: 14 }, { wch: 36 }, { wch: 16 }, { wch: 14 },
    { wch: 15 }, { wch: 14 }, { wch: 22 },
  ];

  const workbook = XLSX.utils.book_new();
  workbook.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(workbook, worksheet, '\u0645\u0635\u0641\u0648\u0641\u0629 \u0627\u0644\u0645\u062e\u0627\u0637\u0631');
  XLSX.writeFile(workbook, fileName);
}

function getRiskLevelAr(score: number): string {
  if (score >= 15) return '\u062d\u0631\u062c';
  if (score >= 10) return '\u0645\u0631\u062a\u0641\u0639';
  if (score >= 5) return '\u0645\u062a\u0648\u0633\u0637';
  return '\u0645\u0646\u062e\u0641\u0636';
}