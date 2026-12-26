export type WhatsAppMessageType = 'called' | 'near_turn' | 'follow_up' | 'custom';

export interface WhatsAppNotificationOptions {
  phone: string;
  fullName?: string;
  queueNumber?: number | string;
  type?: WhatsAppMessageType;
  clinicName?: string;
  customMessage?: string;
  defaultCountryCode?: string;
}

export function normalizePhoneForWhatsApp(
  rawPhone: string,
  defaultCountryCode = '962'
): string | null {
  if (!rawPhone) return null;

  let digits = rawPhone.replace(/\D/g, '');
  if (!digits) return null;

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  if (digits.startsWith('0')) {
    digits = `${defaultCountryCode}${digits.slice(1)}`;
  } else if (
    digits.length === 9 &&
    (digits.startsWith('77') || digits.startsWith('78') || digits.startsWith('79'))
  ) {
    digits = `${defaultCountryCode}${digits}`;
  }

  if (digits.length < 10 || digits.length > 15) {
    return null;
  }

  return digits;
}

export function buildWhatsAppMessage(options: WhatsAppNotificationOptions): string {
  const {
    fullName = 'المراجع الكريم',
    queueNumber,
    type = 'called',
    clinicName = 'عيادة السلامة والصحة المهنية',
    customMessage,
  } = options;

  if (type === 'custom' && customMessage?.trim()) {
    return customMessage.trim();
  }

  const queuePart =
    queueNumber !== undefined && queueNumber !== ''
      ? ` (رقم الدور: ${queueNumber})`
      : '';

  switch (type) {
    case 'near_turn':
      return `مرحباً ${fullName}، نود إعلامك بأن دورك في ${clinicName} اقترب${queuePart}. يُرجى الاستعداد والتوجه نحو العيادة.`;
    case 'follow_up':
      return `مرحباً ${fullName}، تذكير من ${clinicName} بخصوص متابعة حالتك الصحية${queuePart}. يُرجى التواصل أو مراجعة العيادة عند التفرغ.`;
    case 'called':
    default:
      return `مرحباً ${fullName}، حان دورك الآن في ${clinicName}${queuePart}. يُرجى التفضل بالدخول.`;
  }
}

export function getWhatsAppNotificationUrl(
  options: WhatsAppNotificationOptions
): string | null {
  const normalizedPhone = normalizePhoneForWhatsApp(
    options.phone,
    options.defaultCountryCode ?? '962'
  );
  if (!normalizedPhone) return null;

  const message = buildWhatsAppMessage(options);
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}

export function openWhatsAppNotification(
  phone: string,
  fullName?: string,
  queueNumber?: number | string,
  type: WhatsAppMessageType = 'called',
  customMessage?: string
): boolean {
  const url = getWhatsAppNotificationUrl({
    phone,
    fullName,
    queueNumber,
    type,
    customMessage,
  });

  if (!url) {
    console.warn('رقم الهاتف غير صالح لفتح واتساب:', phone);
    return false;
  }

  window.open(url, '_blank', 'noopener,noreferrer');
  return true;
}

export async function copyWhatsAppMessage(
  options: WhatsAppNotificationOptions
): Promise<boolean> {
  const message = buildWhatsAppMessage(options);
  try {
    await navigator.clipboard.writeText(message);
    return true;
  } catch {
    return false;
  }
}
