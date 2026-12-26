import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface DispenseItem {
  itemName?: string;
  qty?: number;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const items: DispenseItem[] = Array.isArray(body?.items) ? body.items : [];

    if (items.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'items array is required' },
        { status: 400 }
      );
    }

    const visitId =
      typeof body?.visitId === 'string' && UUID_REGEX.test(body.visitId.trim())
        ? body.visitId.trim()
        : null;
    const queueId =
      typeof body?.queueId === 'string' && UUID_REGEX.test(body.queueId.trim())
        ? body.queueId.trim()
        : null;
    const patientId =
      typeof body?.patientId === 'string' && UUID_REGEX.test(body.patientId.trim())
        ? body.patientId.trim()
        : null;

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!url || !key) {
      return NextResponse.json(
        { ok: false, error: 'Supabase server credentials missing' },
        { status: 500 }
      );
    }

    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const results = [];
    for (const item of items) {
      const itemName = typeof item.itemName === 'string' ? item.itemName.trim() : '';
      const qty = Number(item.qty);

      if (!itemName || !Number.isInteger(qty) || qty <= 0) {
        return NextResponse.json(
          { ok: false, error: 'Each item requires itemName and positive integer qty' },
          { status: 400 }
        );
      }

      const { data, error } = await supabase.rpc('consume_supply_fefo', {
        p_item_name: itemName,
        p_qty: qty,
        p_visit_id: visitId,
        p_queue_id: queueId,
        p_patient_id: patientId,
      });

      if (error) {
        return NextResponse.json(
          { ok: false, itemName, error: error.message, details: error },
          { status: 409 }
        );
      }

      results.push(data);
    }

    return NextResponse.json({ ok: true, dispensed: results });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Unexpected dispense error' },
      { status: 500 }
    );
  }
}
