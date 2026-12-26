import { supabase } from '../lib/supabase';

export type QueueStatus = 'waiting' | 'called' | 'in_visit' | 'done' | 'cancelled';

export interface DispenseItemInput {
  item_id: string;
  quantity: number;
  unit?: string;
}

export interface BookQueueInput {
  patient_id: string;
  visit_type?: string;
  priority?: 'normal' | 'urgent';
  notes?: string;
}

export interface SaveVisitInput {
  queue_id?: string | null;
  patient_id: string;
  chief_complaint: string;
  diagnosis?: string;
  treatment_notes?: string;
  items?: DispenseItemInput[];
}

export async function bookClinicQueue(input: BookQueueInput) {
  const { data, error } = await supabase.rpc('book_clinic_queue', {
    p_patient_id: input.patient_id,
    p_visit_type: input.visit_type ?? 'general',
    p_priority: input.priority ?? 'normal',
    p_notes: input.notes ?? null,
  });

  if (error) throw error;
  return data;
}

export async function updateQueueStatus(queueId: string, status: QueueStatus) {
  const patch: Record<string, string> = { status };
  if (status === 'called') {
    patch.called_at = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from('clinic_queue')
    .update(patch)
    .eq('id', queueId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function triggerQueueNotification(
  queueId: string,
  eventType: 'near_turn' | 'called',
  channel: 'sms' | 'whatsapp' = 'whatsapp'
) {
  const { data, error } = await supabase.functions.invoke('notify-queue', {
    body: {
      queue_id: queueId,
      event_type: eventType,
      channel,
    },
  });

  if (error) throw error;
  return data;
}

export async function callPatientAndNotify(
  queueId: string,
  channel: 'sms' | 'whatsapp' = 'whatsapp'
) {
  const updated = await updateQueueStatus(queueId, 'called');
  let notification: unknown = null;
  let notificationWarning: string | null = null;

  try {
    notification = await triggerQueueNotification(queueId, 'called', channel);
  } catch (err) {
    notificationWarning =
      err instanceof Error ? err.message : 'تعذر إرسال الإشعار حالياً';
  }

  return { queue: updated, notification, notificationWarning };
}

export async function saveVisitWithDispense(input: SaveVisitInput) {
  const { data, error } = await supabase.rpc('save_visit_and_issue_stock', {
    p_queue_id: input.queue_id ?? null,
    p_patient_id: input.patient_id,
    p_chief_complaint: input.chief_complaint,
    p_diagnosis: input.diagnosis ?? null,
    p_treatment_notes: input.treatment_notes ?? null,
    p_items: input.items ?? [],
  });

  if (error) throw error;
  return data;
}

export async function fetchStockStatus() {
  const { data, error } = await supabase
    .from('v_stock_status')
    .select('*')
    .order('name', { ascending: true });

  if (error) throw error;
  return data ?? [];
}
export function openWhatsAppNotification(phone: string, fullName: string, queueNumber: number) {
  let cleanPhone = phone.replace(/\D/g, "");
  if (cleanPhone.startsWith("07")) {
    cleanPhone = "962" + cleanPhone.slice(1);
  }
  const message = `مرحباً ${fullName}، تم النداء على دورك في العيادة الآن (الرقم ${queueNumber}).`;
  const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
  window.open(url, "_blank");
}
