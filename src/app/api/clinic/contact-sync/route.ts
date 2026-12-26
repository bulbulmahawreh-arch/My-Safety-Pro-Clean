import { NextRequest, NextResponse } from 'next/server';

interface ContactSyncBody {
  entryId?: string;
  patientName?: string;
  patientPhone?: string;
  queueNumber?: string;
  lastWhatsAppType?: string;
  lastWhatsAppAt?: string;
}

export async function POST(req: NextRequest) {
  let body: ContactSyncBody;
  try {
    body = (await req.json()) as ContactSyncBody;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON payload' }, { status: 400 });
  }

  if (!body?.entryId || typeof body.entryId !== 'string') {
    return NextResponse.json({ ok: false, error: 'entryId is required' }, { status: 400 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json({
      ok: true,
      synced: false,
      mode: 'local-only',
      entryId: body.entryId,
    });
  }

  try {
    const endpoint = `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/clinic_logs?id=eq.${encodeURIComponent(body.entryId)}`;
    const patchPayload = {
      patient_name: body.patientName ?? null,
      patient_phone: body.patientPhone ?? null,
      queue_number: body.queueNumber ?? null,
      last_whatsapp_type: body.lastWhatsAppType ?? null,
      last_whatsapp_at: body.lastWhatsAppAt ?? null,
    };

    const response = await fetch(endpoint, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(patchPayload),
    });

    if (!response.ok) {
      const details = await response.text();
      return NextResponse.json(
        { ok: false, synced: false, error: 'Supabase update failed', details },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      synced: true,
      mode: 'supabase',
      entryId: body.entryId,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        synced: false,
        error: error instanceof Error ? error.message : 'Unexpected sync error',
      },
      { status: 500 }
    );
  }
}
