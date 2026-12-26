import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body.entryId !== 'string') {
      return NextResponse.json(
        { ok: false, synced: false, error: 'entryId is required' },
        { status: 400 }
      );
    }

    const entryId = body.entryId.trim();
    if (!UUID_REGEX.test(entryId)) {
      return NextResponse.json(
        { ok: false, synced: false, error: 'Invalid UUID format for entryId' },
        { status: 400 }
      );
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!url || !key) {
      return NextResponse.json(
        { ok: false, synced: false, error: 'Supabase server credentials missing' },
        { status: 500 }
      );
    }

    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const patch: Record<string, unknown> = {
      patient_name: body.patientName ?? null,
      patient_phone: body.patientPhone ?? null,
      queue_number: body.queueNumber ?? null,
      last_whatsapp_type: body.lastWhatsAppType ?? null,
      last_whatsapp_at: body.lastWhatsAppAt ?? new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('clinic_logs')
      .update(patch)
      .eq('id', entryId)
      .select('id')
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { ok: false, synced: false, error: 'Supabase update failed', details: error },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { ok: false, synced: false, error: 'Clinic log entry not found', entryId },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      synced: true,
      mode: 'supabase',
      entryId: data.id,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        synced: false,
        error: err instanceof Error ? err.message : 'Unexpected sync error',
      },
      { status: 500 }
    );
  }
}