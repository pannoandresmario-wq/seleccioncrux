export interface FitEvaluationResult {
  ok: boolean;
  fitScore?: number;
  summary?: string;
  strengths?: string[];
  gaps?: string[];
  error?: string;
}

export interface ExtractedReferenceItem {
  companyName: string;
  period: string;
  contactName: string;
  email: string;
  phone: string;
  source: 'cv' | 'web' | 'cv_sin_contacto';
  webSummary: string;
  sources: Array<{ url: string; title?: string }>;
}

export interface BookingReplyResult {
  intent: 'confirmar' | 'reprogramar' | 'rechazar' | 'consulta';
  readyToBook: boolean;
  dateIso?: string;
  dateAr?: string;
  time?: string;
  location?: string;
  replyMessage: string;
}

export interface PoolSuggestion {
  id: string;
  fitScore: number;
  reason: string;
}

export async function evaluateCandidateFit(params: {
  vacancyTitle: string;
  requirements: string;
  candidateName: string;
  cvText?: string;
  notes?: string;
  cvFileBase64?: string;
  cvFileMimeType?: string;
}): Promise<FitEvaluationResult> {
  try {
    const res = await fetch('/api/ai/evaluate-fit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as FitEvaluationResult;
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || 'No se pudo evaluar el ajuste con IA.' };
    }
    return data;
  } catch {
    return { ok: false, error: 'Error de conexión con el servidor de IA.' };
  }
}

export async function extractReferencesFromCv(params: {
  cvText?: string;
  cvFileBase64?: string;
  cvFileMimeType?: string;
}): Promise<{ ok: boolean; references?: ExtractedReferenceItem[]; error?: string }> {
  try {
    const res = await fetch('/api/ai/extract-references', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      references?: ExtractedReferenceItem[];
      error?: string;
    };
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || 'No se pudieron extraer las referencias.' };
    }
    return { ok: true, references: data.references || [] };
  } catch {
    return { ok: false, error: 'Error de conexión al analizar el CV.' };
  }
}

export async function searchCompanyContactOnline(companyName: string): Promise<{
  ok: boolean;
  webSummary?: string;
  sources?: Array<{ url: string; title?: string }>;
  error?: string;
}> {
  try {
    const res = await fetch('/api/ai/extract-references', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyName }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      webSummary?: string;
      sources?: Array<{ url: string; title?: string }>;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || 'No se pudo buscar información de la empresa.' };
    }
    return { ok: true, webSummary: data.webSummary || '', sources: data.sources || [] };
  } catch {
    return { ok: false, error: 'Error de conexión al buscar contacto web.' };
  }
}

export async function parseBookingReply(params: {
  candidateName: string;
  stageName: string;
  replyText: string;
  availableDates: string[];
  availableTimes: string[];
  locations: string[];
  interviewers: string[];
}): Promise<{ ok: boolean; result?: BookingReplyResult; error?: string }> {
  try {
    const res = await fetch('/api/ai/parse-booking-reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      result?: BookingReplyResult;
      error?: string;
    };
    if (!res.ok || !data.ok || !data.result) {
      return { ok: false, error: data.error || 'No se pudo interpretar la respuesta.' };
    }
    return { ok: true, result: data.result };
  } catch {
    return { ok: false, error: 'Error de conexión con el asistente de turnos.' };
  }
}

export async function suggestPoolCandidates(params: {
  vacancyTitle: string;
  requirements: string;
  pool: Array<{ id: string; fullName: string; summary: string }>;
}): Promise<{ ok: boolean; suggestions?: PoolSuggestion[]; error?: string }> {
  try {
    const res = await fetch('/api/ai/suggest-candidates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      suggestions?: PoolSuggestion[];
      error?: string;
    };
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || 'No se pudieron generar sugerencias.' };
    }
    return { ok: true, suggestions: data.suggestions || [] };
  } catch {
    return { ok: false, error: 'Error de conexión al sugerir candidatos.' };
  }
}
