import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface NotifyPayload {
  queue_id: string;
  event_type?: "near_turn" | "called";
  channel?: "sms" | "whatsapp";
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const providerUrl = Deno.env.get("SMS_PROVIDER_URL") ?? "";
    const providerToken = Deno.env.get("SMS_PROVIDER_TOKEN") ?? "";

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const body = (await req.json()) as NotifyPayload;

    if (!body.queue_id) {
      return new Response(JSON.stringify({ error: "queue_id is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const eventType = body.event_type ?? "called";
    const channel = body.channel ?? "whatsapp";

    const { data: queueRow, error: queueError } = await supabase
      .from("clinic_queue")
      .select("id, queue_number, status, patient_id")
      .eq("id", body.queue_id)
      .single();

    if (queueError || !queueRow) {
      return new Response(JSON.stringify({ error: "Queue record not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: patient } = await supabase
      .from("patients")
      .select("full_name, phone")
      .eq("id", queueRow.patient_id)
      .maybeSingle();

    const messageText =
      eventType === "near_turn"
        ? `مرحباً ${patient?.full_name ?? ""}، دورك في العيادة قريب (الرقم ${queueRow.queue_number}).`
        : `مرحباً ${patient?.full_name ?? ""}، تم النداء على دورك في العيادة الآن (الرقم ${queueRow.queue_number}).`;

    let providerStatus = "skipped_no_provider";
    let providerResponse: unknown = null;

    if (providerUrl && patient?.phone) {
      const res = await fetch(providerUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(providerToken ? { Authorization: `Bearer ${providerToken}` } : {}),
        },
        body: JSON.stringify({
          to: patient.phone,
          channel,
          message: messageText,
        }),
      });
      providerStatus = res.ok ? "sent" : "failed";
      providerResponse = await res.text();
    }

    await supabase.from("notification_logs").insert({
      queue_id: queueRow.id,
      patient_id: queueRow.patient_id,
      channel,
      event_type: eventType,
      status: providerStatus,
      message: messageText,
    });

    return new Response(
      JSON.stringify({
        ok: true,
        status: providerStatus,
        queue_number: queueRow.queue_number,
        providerResponse,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
