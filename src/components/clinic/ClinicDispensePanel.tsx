'use client';

import React, { useEffect, useState } from 'react';
import type { DispenseResult } from '@/types/clinic';

const normalizeDigits = (val: string) => val.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));

interface ClinicDispensePanelProps {
  defaultVisitId?: string;
  onDispensed?: (result: DispenseResult) => void;
}

export function ClinicDispensePanel({
  defaultVisitId = '',
  onDispensed,
}: ClinicDispensePanelProps) {
  const [visitId, setVisitId] = useState(defaultVisitId);
  const [itemName, setItemName] = useState('');
  const [qty, setQty] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setVisitId(defaultVisitId);
  }, [defaultVisitId]);

  async function handleDispense(e: React.FormEvent) {
    e.preventDefault();
    const cleanVisitId = visitId.trim();
    const cleanItemName = itemName.trim();
    const cleanQty = Number(normalizeDigits(String(qty)).trim());

    if (!cleanVisitId || !cleanItemName || !Number.isFinite(cleanQty) || cleanQty <= 0) {
      setFeedback({
        type: 'error',
        text: '\u0623\u062f\u062e\u0644 \u0631\u0642\u0645 \u0627\u0644\u0632\u064a\u0627\u0631\u0629 \u0648\u0627\u0633\u0645 \u0627\u0644\u0635\u0646\u0641 \u0648\u0643\u0645\u064a\u0629 \u0635\u062d\u064a\u062d\u0629 \u0623\u0643\u0628\u0631 \u0645\u0646 \u0635\u0641\u0631.',
      });
      return;
    }

    setLoading(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/clinic/visits/dispense', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitId: cleanVisitId,
          items: [{ itemName: cleanItemName, qty: cleanQty }],
        }),
      });

      const rawText = await res.text();
      let data: DispenseResult = { ok: false };
      try {
        data = rawText ? (JSON.parse(rawText) as DispenseResult) : { ok: false };
      } catch {
        data = {
          ok: false,
          error: rawText.slice(0, 180) || `\u0627\u0633\u062a\u062c\u0627\u0628\u0629 \u063a\u064a\u0631 \u0645\u062a\u0648\u0642\u0639\u0629 (${res.status}).`,
        };
      }

      if (res.ok && data.ok) {
        setFeedback({
          type: 'success',
          text: `\u062a\u0645 \u0635\u0631\u0641 ${cleanQty} \u0645\u0646 ${cleanItemName} \u0648\u0641\u0642 FEFO \u0628\u0646\u062c\u0627\u062d.`,
        });
        onDispensed?.(data);
      } else if (res.status === 409 && data.details?.code === 'P0001') {
        setFeedback({
          type: 'error',
          text: `\u0646\u0642\u0635 \u0641\u064a \u0627\u0644\u0645\u062e\u0632\u0648\u0646 \u0627\u0644\u0635\u0627\u0644\u062d \u0644\u0640 ${data.itemName ?? cleanItemName}: ${data.error ?? '\u0644\u0627 \u064a\u0648\u062c\u062f \u0631\u0635\u064a\u062f \u0643\u0627\u0641\u064d'}.`,
        });
      } else {
        setFeedback({
          type: 'error',
          text: data.error ?? `\u062a\u0639\u0630\u0651\u0631 \u0625\u062a\u0645\u0627\u0645 \u0627\u0644\u0635\u0631\u0641 (\u0631\u0645\u0632 ${res.status}).`,
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        text: '\u062a\u0639\u0630\u0651\u0631 \u0627\u0644\u0627\u062a\u0635\u0627\u0644 \u0628\u062e\u062f\u0645\u0629 \u0627\u0644\u0635\u0631\u0641.',
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleDispense} className="space-y-4 rounded-xl border p-4" dir="rtl">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{'\u0635\u0631\u0641 \u0645\u0633\u062a\u0644\u0632\u0645\u0627\u062a \u0648\u0641\u0642 FEFO'}</h3>
        <span className="text-xs text-muted-foreground">{'\u0627\u0644\u0623\u0642\u0631\u0628 \u0627\u0646\u062a\u0647\u0627\u0621\u064b \u0623\u0648\u0644\u0627\u064b'}</span>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <input
          type="text"
          aria-label="معرّف الزيارة"
          placeholder="UUID"
          value={visitId}
          onChange={(e) => setVisitId(e.target.value)}
          className="rounded-lg border px-3 py-2 text-sm"
        />
        <input
          type="text"
          aria-label="اسم الصنف"
          placeholder="Test-Gauze"
          value={itemName}
          onChange={(e) => setItemName(e.target.value)}
          className="rounded-lg border px-3 py-2 text-sm"
        />
        <input
          type="number"
          aria-label="الكمية"
          min={1}
          step={1}
          value={qty}
          onChange={(e) => { const n = Number(normalizeDigits(e.target.value).trim()); setQty(Number.isFinite(n) ? n : 0); }}
          className="rounded-lg border px-3 py-2 text-sm"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {loading ? '\u062c\u0627\u0631\u064a \u0627\u0644\u0635\u0631\u0641...' : '\u062a\u0623\u0643\u064a\u062f \u0627\u0644\u0635\u0631\u0641 (FEFO)'}
      </button>

      {feedback && (
        <div
          role="status"
          className={`rounded-lg border px-3 py-2 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          {feedback.text}
        </div>
      )}
    </form>
  );
}