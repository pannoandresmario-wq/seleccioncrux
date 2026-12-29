const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function utf8ToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeMimeHeader(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}

export class WorkspaceAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WorkspaceAuthError';
  }
}

export async function sendGmailMessage(params: {
  accessToken: string;
  to: string[];
  subject: string;
  body: string;
}): Promise<{ id: string | null; recipients: string[] }> {
  const recipients = Array.from(
    new Set(params.to.map((e) => e.trim().toLowerCase()).filter(isValidEmail))
  );
  if (recipients.length === 0) {
    throw new Error('Falta un correo electrónico válido para enviar.');
  }

  const lines = [
    `To: ${recipients.join(', ')}`,
    `Subject: ${encodeMimeHeader(params.subject || 'Notificación de SeleccionCrux')}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    params.body,
  ];
  const raw = utf8ToBase64Url(lines.join('\r\n'));

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw }),
  });

  if (res.status === 401 || res.status === 403) {
    throw new WorkspaceAuthError('Reconecta Google para habilitar Gmail.');
  }

  const data = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
  if (!res.ok) {
    throw new Error(data?.error?.message || 'Error al enviar correo por Gmail.');
  }
  return { id: data.id || null, recipients };
}

export async function createCalendarEvent(params: {
  accessToken: string;
  summary: string;
  description: string;
  location?: string;
  startDate: string;
  startTime: string;
  durationMin: number;
  attendees: string[];
}): Promise<{ id: string; htmlLink: string; attendees: string[] }> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Argentina/Buenos_Aires';
  const [year, month, day] = params.startDate.split('-').map(Number);
  const [hour, minute] = params.startTime.split(':').map(Number);

  const startLocal = new Date(year, (month || 1) - 1, day || 1, hour || 9, minute || 0, 0);
  const endLocal = new Date(startLocal.getTime() + Math.max(15, params.durationMin || 30) * 60_000);

  const fmt = (d: Date) => {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
  };

  const validEmails = Array.from(
    new Set(params.attendees.map((e) => e.trim().toLowerCase()).filter(isValidEmail))
  );

  const res = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        summary: params.summary,
        description: params.description,
        location: params.location || undefined,
        start: { dateTime: fmt(startLocal), timeZone },
        end: { dateTime: fmt(endLocal), timeZone },
        attendees: validEmails.length > 0 ? validEmails.map((email) => ({ email })) : undefined,
        reminders: { useDefault: true },
      }),
    }
  );

  if (res.status === 401 || res.status === 403) {
    throw new WorkspaceAuthError('Reconecta Google para habilitar Google Calendar.');
  }

  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    htmlLink?: string;
    error?: { message?: string };
  };
  if (!res.ok || !data.id) {
    throw new Error(data?.error?.message || 'Error al crear el evento en Google Calendar.');
  }

  return { id: data.id, htmlLink: data.htmlLink || '', attendees: validEmails };
}

export async function getWhatsAppStatus(): Promise<{ configured: boolean; apiVersion: string }> {
  try {
    const res = await fetch('/api/whatsapp/status');
    if (!res.ok) return { configured: false, apiVersion: 'v27.0' };
    return (await res.json()) as { configured: boolean; apiVersion: string };
  } catch {
    return { configured: false, apiVersion: 'v27.0' };
  }
}

export async function sendWhatsAppCloud(params: {
  to: string;
  body: string;
}): Promise<{ ok: boolean; messageId?: string | null; code?: string; error?: string }> {
  try {
    const res = await fetch('/api/whatsapp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      messageId?: string | null;
      code?: string;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        code: data.code || 'SEND_FAILED',
        error: data.error || 'No se pudo enviar por WhatsApp Cloud API.',
      };
    }
    return { ok: true, messageId: data.messageId || null };
  } catch {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      error: 'Error de conexión al enviar por WhatsApp Cloud API.',
    };
  }
}
