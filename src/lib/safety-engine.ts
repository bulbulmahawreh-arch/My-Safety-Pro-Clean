import { SeverityLevel } from '../types/safety';

export function calculateRiskScore(
  likelihood: number,
  consequence: number
): { score: number; rating: SeverityLevel } {
  const l = Math.min(5, Math.max(1, Math.round(likelihood || 1)));
  const c = Math.min(5, Math.max(1, Math.round(consequence || 1)));
  const score = l * c;

  let rating: SeverityLevel = 'Low';
  if (score >= 17) {
    rating = 'Critical';
  } else if (score >= 10) {
    rating = 'High';
  } else if (score >= 5) {
    rating = 'Medium';
  }

  return { score, rating };
}

export function generateReferenceCode(prefix: string): string {
  const cleanPrefix = (prefix || 'REC').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${cleanPrefix}-${y}${m}${d}-${rand}`;
}

export function sanitizeText(input: string): string {
  if (!input) return '';
  return input
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
