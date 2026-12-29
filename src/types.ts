import type { Timestamp } from 'firebase/firestore';

export const DEMO_USER_EMAIL = 'pannoandresmario@gmail.com';
export const DEMO_PHONE_DISPLAY = '+54 11 70633710';
export const DEMO_PHONE_PARTS = {
  phoneCountry: '+54',
  phoneArea: '11',
  phoneNumber: '70633710',
};

export type CandidateStatus =
  | 'nuevo'
  | 'contactado'
  | 'agendado'
  | 'en_evaluacion'
  | 'contratado'
  | 'rechazado';

export type ManagedUserRole = 'admin' | 'reclutador' | 'entrevistador' | 'lector';

export type ManagedUserStatus = 'activo' | 'suspendido';

export interface ManagedUser {
  id: string;
  displayName: string;
  email: string;
  role: ManagedUserRole;
  status: ManagedUserStatus;
  notes?: string;
  createdByEmail: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export const MANAGED_USER_ROLES: Array<{
  id: ManagedUserRole;
  label: string;
  badgeClass: string;
}> = [
  { id: 'admin', label: 'Administrador', badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  { id: 'reclutador', label: 'Reclutador', badgeClass: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
  { id: 'entrevistador', label: 'Entrevistador', badgeClass: 'bg-blue-50 text-blue-800 border-blue-200' },
  { id: 'lector', label: 'Solo lectura', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' },
];

/** Bijection matching roleDocId() in firestore.rules */
export function emailToUserRoleId(email: string): string {
  return (
    'u_' +
    email
      .trim()
      .toLowerCase()
      .replace(/_/g, '_u_')
      .replace(/-/g, '_h_')
      .replace(/\./g, '_d_')
      .replace(/@/g, '_at_')
      .replace(/\+/g, '_p_')
  ).slice(0, 120);
}

export function getRolePermissions(role: ManagedUserRole) {
  return {
    canManageUsers: role === 'admin',
    canEditWorkspaces: role === 'admin' || role === 'reclutador',
    canSubmitFeedback: role === 'admin' || role === 'reclutador' || role === 'entrevistador',
    isReadOnly: role === 'lector',
  };
}

export type VacancyStatus = 'activa' | 'suspendida' | 'cerrada' | 'pausada';

export type WhatsAppMode = 'wa_me' | 'cloud_api';

export type TemplateScope = 'general' | 'vacancy';

export type TemplateChannelDefault = 'ambos' | 'whatsapp' | 'gmail';

export type CommunicationChannel =
  | 'whatsapp_link'
  | 'whatsapp_api'
  | 'gmail_candidate'
  | 'gmail_team'
  | 'calendar';

export type RecommendationType = 'avanzar' | 'en_duda' | 'rechazar';

export type ReferenceRecipientMode = 'empresa' | 'candidato' | 'ambos';

export interface CompanyInterviewer {
  id: string;
  name: string;
  role: string;
  email: string;
}

export interface CompanyStageDefault {
  id: string;
  name: string;
  requiresSchedule: boolean;
}

export interface CompanySettings {
  ownerId: string;
  locations: string[];
  interviewers: CompanyInterviewer[];
  timeSlots: string[];
  defaultStages: CompanyStageDefault[];
  updatedAt: Timestamp | null;
}

export interface VacancyStakeholder {
  id: string;
  name: string;
  role: string;
  email: string;
  notifyAll: boolean;
  stageIds: string[];
}

export interface VacancyStage {
  id: string;
  name: string;
  order: number;
  requiresSchedule: boolean;
  responsibleRoleId: string;
  responsibleName: string;
  responsibleEmail: string;
}

export interface Vacancy {
  id: string;
  ownerId: string;
  ownerEmail: string;
  title: string;
  department?: string;
  location?: string;
  locations?: string[];
  description?: string;
  requirements?: string;
  status: VacancyStatus;
  whatsappMode: WhatsAppMode;
  memberEmails: string[];
  stakeholders: VacancyStakeholder[];
  stages: VacancyStage[];
  isDemo?: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface PublicVacancy {
  id: string;
  ownerId: string;
  title: string;
  department?: string;
  location?: string;
  description?: string;
  requirements?: string;
  status: VacancyStatus;
  updatedAt: Timestamp | null;
}

export interface PublicApplication {
  id: string;
  vacancyId: string;
  vacancyTitle: string;
  targetOwnerId: string;
  firstName: string;
  lastName: string;
  cuil?: string;
  phoneCountry?: string;
  phoneArea?: string;
  phoneNumber?: string;
  email: string;
  cvUrl?: string;
  cvFileName?: string;
  cvFileType?: string;
  cvFileData?: string;
  cvNotes?: string;
  status: 'pendiente' | 'incorporado' | 'descartado';
  createdAt: Timestamp | null;
}

export interface ReferenceContact {
  id: string;
  name: string;
  sector?: string;
  email?: string;
  phone?: string;
  source?: 'manual' | 'cv' | 'web';
  notes?: string;
}

export interface ReferenceCompany {
  id: string;
  ownerId: string;
  memberEmails: string[];
  name: string;
  normalizedKey: string;
  aliases?: string[];
  contacts: ReferenceContact[];
  isDemo?: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CandidateReference {
  id: string;
  companyName: string;
  period: string;
  contacts: ReferenceContact[];
  webSummary?: string;
  webSources?: Array<{ url: string; title?: string }>;
  feedbackRequestedAt?: string;
  contactRequestedAt?: string;
  notes?: string;
}

export interface StageHistoryEntry {
  stageId: string;
  stageName: string;
  status: CandidateStatus;
  at: string;
}

export interface Candidate {
  id: string;
  vacancyId: string;
  vacancyTitle: string;
  ownerId: string;
  memberEmails: string[];
  firstName?: string;
  lastName?: string;
  fullName: string;
  cuil?: string;
  email?: string;
  phoneCountry?: string;
  phoneArea?: string;
  phoneNumber?: string;
  phone?: string;
  cvUrl?: string;
  cvFileName?: string;
  cvFileType?: string;
  cvFileData?: string;
  cvNotes?: string;
  notes?: string;
  stageId: string;
  stageName: string;
  status: CandidateStatus;
  scheduledDate?: string;
  scheduledTime?: string;
  scheduledDurationMin?: number;
  scheduledLocation?: string;
  scheduledResponsible?: string;
  calendarEventId?: string;
  calendarEventLink?: string;
  fitScore?: number;
  fitSummary?: string;
  fitStrengths?: string[];
  fitGaps?: string[];
  ratingAvg?: number;
  ratingCount?: number;
  strengthsSummary?: string;
  lastRejectionCategory?: string;
  lastRejectionReason?: string;
  references?: CandidateReference[];
  stageHistory?: StageHistoryEntry[];
  lastMovementAt: Timestamp | null;
  hiredAtIso?: string;
  isDemo?: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CommunicationLog {
  id: string;
  ownerId: string;
  vacancyId: string;
  stageId?: string;
  stageName?: string;
  channel: CommunicationChannel;
  recipients: string[];
  subject?: string;
  body: string;
  deliveryStatus: 'enviado' | 'enlace_abierto' | 'agendado' | 'error';
  responsibleName?: string;
  authorName?: string;
  authorEmail?: string;
  createdAt: Timestamp | null;
}

export interface CandidateFeedback {
  id: string;
  ownerId: string;
  vacancyId: string;
  stageId?: string;
  stageName?: string;
  interviewerName: string;
  interviewerEmail?: string;
  rating: number;
  strengths?: string;
  notes?: string;
  recommendation: RecommendationType;
  rejectionCategory?: string;
  rejectionReason?: string;
  createdAt: Timestamp | null;
}

export interface MessageTemplate {
  id: string;
  ownerId: string;
  memberEmails: string[];
  scope: TemplateScope;
  vacancyId?: string;
  baseTemplateId?: string;
  name: string;
  stageKey: string;
  channelDefault: TemplateChannelDefault;
  subject?: string;
  body: string;
  teamBriefingBody?: string;
  formFields?: string[];
  isDemo?: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export const PIPELINE_STATUSES: Array<{
  id: CandidateStatus;
  label: string;
  shortLabel: string;
  color: string;
  bgSoft: string;
  borderSoft: string;
  textClass: string;
  dotColor: string;
}> = [
  {
    id: 'nuevo',
    label: 'Nuevo',
    shortLabel: 'Nuevo',
    color: '#4F46E5',
    bgSoft: '#EEF2FF',
    borderSoft: '#C7D2FE',
    textClass: 'text-[#4338CA]',
    dotColor: '#6366F1',
  },
  {
    id: 'contactado',
    label: 'Contactado',
    shortLabel: 'Contactado',
    color: '#0891B2',
    bgSoft: '#ECFEFF',
    borderSoft: '#A5F3FC',
    textClass: 'text-[#0E7490]',
    dotColor: '#06B6D4',
  },
  {
    id: 'agendado',
    label: 'Agendado',
    shortLabel: 'Agendado',
    color: '#2563EB',
    bgSoft: '#EFF6FF',
    borderSoft: '#BFDBFE',
    textClass: 'text-[#1D4ED8]',
    dotColor: '#3B82F6',
  },
  {
    id: 'en_evaluacion',
    label: 'En evaluación',
    shortLabel: 'Evaluación',
    color: '#D97706',
    bgSoft: '#FFFBEB',
    borderSoft: '#FDE68A',
    textClass: 'text-[#B45309]',
    dotColor: '#F59E0B',
  },
  {
    id: 'contratado',
    label: 'Contratado',
    shortLabel: 'Contratado',
    color: '#16A34A',
    bgSoft: '#F0FDF4',
    borderSoft: '#BBF7D0',
    textClass: 'text-[#15803D]',
    dotColor: '#22C55E',
  },
  {
    id: 'rechazado',
    label: 'Rechazado',
    shortLabel: 'Rechazado',
    color: '#DC2626',
    bgSoft: '#FEF2F2',
    borderSoft: '#FECACA',
    textClass: 'text-[#B91C1C]',
    dotColor: '#EF4444',
  },
];

export const VACANCY_STATUS_META: Record<
  VacancyStatus,
  { label: string; badgeClass: string; dotColor: string; barColor: string }
> = {
  activa: {
    label: 'Activa',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotColor: '#10B981',
    barColor: '#10B981',
  },
  suspendida: {
    label: 'Suspendida',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotColor: '#F59E0B',
    barColor: '#F59E0B',
  },
  pausada: {
    label: 'Suspendida',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotColor: '#F59E0B',
    barColor: '#F59E0B',
  },
  cerrada: {
    label: 'Cerrada',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    dotColor: '#E11D48',
    barColor: '#E11D48',
  },
};

export function normalizeVacancyStatus(status: VacancyStatus): 'activa' | 'suspendida' | 'cerrada' {
  if (status === 'pausada') return 'suspendida';
  return status;
}

export const REJECTION_CATEGORIES = [
  'Experiencia insuficiente',
  'Disponibilidad horaria',
  'Expectativa salarial',
  'No se presentó / Sin respuesta',
  'Aptitud en psicotécnico',
  'No apto en preocupacional',
  'Ajuste cultural / Actitud',
  'Vacante cubierta',
  'Otro motivo',
] as const;

export const TEMPLATE_VARIABLES: Array<{ key: string; label: string; example: string }> = [
  { key: '{{nombre}}', label: 'Nombre candidato', example: 'Juan Pérez' },
  { key: '{{vacante}}', label: 'Vacante', example: 'Bellboy' },
  { key: '{{etapa}}', label: 'Etapa actual', example: '1ra entrevista' },
  { key: '{{fecha}}', label: 'Fecha (DD/MM/AAAA)', example: '28/12/2026' },
  { key: '{{hora}}', label: 'Hora (24hs)', example: '14:30' },
  { key: '{{lugar}}', label: 'Lugar o enlace', example: 'Av. Libertador 1240, Lobby' },
  { key: '{{entrevistador}}', label: 'Entrevistador', example: 'Carla Gómez' },
  { key: '{{responsable_etapa}}', label: 'Responsable de etapa', example: 'Jefe de Recepción' },
  { key: '{{empresa_referencia}}', label: 'Empresa de referencia', example: 'Mc Donald' },
  { key: '{{periodo_referencia}}', label: 'Período trabajado', example: '03/2022 - 11/2024' },
  { key: '{{indicaciones}}', label: 'Indicaciones', example: 'Traer DNI y CV impreso' },
  { key: '{{link_cv}}', label: 'Enlace al CV', example: 'https://...' },
  { key: '{{canal}}', label: 'Canal utilizado', example: 'WhatsApp y Gmail' },
];

export const FORM_FIELD_CATALOG: Record<string, { label: string; placeholder: string; type?: string }> = {
  fecha: { label: 'Fecha (DD/MM/AAAA)', placeholder: 'Selecciona una fecha' },
  hora: { label: 'Horario (24 hs)', placeholder: 'Selecciona un horario' },
  lugar: { label: 'Ubicación / enlace', placeholder: 'Selecciona una ubicación' },
  entrevistador: { label: 'Entrevistador / Contacto', placeholder: 'Selecciona un entrevistador' },
  empresa_referencia: { label: 'Empresa de referencia', placeholder: 'Ej: Mc Donald' },
  periodo_referencia: { label: 'Período trabajado', placeholder: 'Ej: 03/2022 - 11/2024' },
  indicaciones: { label: 'Indicaciones adicionales', placeholder: 'Ej: Traer DNI, ayuno de 8hs, o ropa cómoda' },
};

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeCompanyKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function slugifyStage(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

export function makeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`;
}

export function composeFullPhone(parts: {
  phoneCountry?: string;
  phoneArea?: string;
  phoneNumber?: string;
  fallback?: string;
}): string {
  const cc = (parts.phoneCountry || '').replace(/[^\d+]/g, '');
  const area = (parts.phoneArea || '').replace(/\D/g, '');
  const num = (parts.phoneNumber || '').replace(/\D/g, '');
  if (!num && !area) return parts.fallback || '';
  const ccFormatted = cc ? (cc.startsWith('+') ? cc : `+${cc}`) : '+54';
  return [ccFormatted, area, num].filter(Boolean).join(' ');
}

export function splitPhoneString(phone?: string): {
  phoneCountry: string;
  phoneArea: string;
  phoneNumber: string;
} {
  const clean = (phone || '').trim();
  if (!clean) return { phoneCountry: '+54', phoneArea: '11', phoneNumber: '' };
  const parts = clean.split(/\s+/);
  if (parts.length >= 3) {
    return {
      phoneCountry: parts[0].startsWith('+') ? parts[0] : `+${parts[0].replace(/\D/g, '')}`,
      phoneArea: parts[1].replace(/\D/g, ''),
      phoneNumber: parts.slice(2).join('').replace(/\D/g, ''),
    };
  }
  const digits = clean.replace(/\D/g, '');
  if (digits.startsWith('549') && digits.length >= 11) {
    return { phoneCountry: '+54', phoneArea: digits.slice(3, 5), phoneNumber: digits.slice(5) };
  }
  if (digits.startsWith('54') && digits.length >= 10) {
    return { phoneCountry: '+54', phoneArea: digits.slice(2, 4), phoneNumber: digits.slice(4) };
  }
  return { phoneCountry: '+54', phoneArea: '', phoneNumber: digits };
}

export function cleanPhoneForWhatsApp(phone?: string): string {
  if (!phone) return '';
  return phone.replace(/\D/g, '');
}

export function buildWaMeUrl(phone: string | undefined, body: string): string {
  const digits = cleanPhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(body);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function renderTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, rawKey) => {
    const token = `{{${rawKey}}}`;
    const v = values[token] ?? values[rawKey];
    return v !== undefined && v !== '' ? v : '';
  });
}

export function timestampToDate(ts: Timestamp | { seconds: number } | string | null | undefined): Date | null {
  if (!ts) return null;
  if (typeof ts === 'string') {
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ts.trim());
    if (isoMatch) {
      return new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]), 12, 0, 0);
    }
    const parsed = new Date(ts);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (typeof (ts as Timestamp).toDate === 'function') {
    return (ts as Timestamp).toDate();
  }
  if (typeof (ts as { seconds: number }).seconds === 'number') {
    return new Date((ts as { seconds: number }).seconds * 1000);
  }
  return null;
}

/** Strict Argentina date format: DD/MM/AAAA */
export function formatDateAR(ts: Timestamp | { seconds: number } | string | null | undefined): string {
  const d = timestampToDate(ts);
  if (!d) return 'Sin fecha';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

/** Alias kept for compatibility across views — uses strict DD/MM/AAAA */
export function formatDateShort(ts: Timestamp | { seconds: number } | string | null | undefined): string {
  return formatDateAR(ts);
}

/** Strict Argentina date + 24h time: DD/MM/AAAA HH:mm */
export function formatDateTimeAR(ts: Timestamp | { seconds: number } | string | null | undefined): string {
  const d = timestampToDate(ts);
  if (!d) return 'Reciente';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

export function formatDateTime(ts: Timestamp | { seconds: number } | string | null | undefined): string {
  return formatDateTimeAR(ts);
}

export function getUpcomingDatesAR(daysAhead = 14): Array<{ iso: string; ar: string; label: string }> {
  const result: Array<{ iso: string; ar: string; label: string }> = [];
  const weekdayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const base = new Date();
  base.setHours(12, 0, 0, 0);
  for (let i = 0; i <= daysAhead; i += 1) {
    const d = new Date(base.getTime() + i * 86_400_000);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const iso = `${yyyy}-${mm}-${dd}`;
    const ar = `${dd}/${mm}/${yyyy}`;
    const wd = weekdayNames[d.getDay()];
    const suffix = i === 0 ? ' (Hoy)' : i === 1 ? ' (Mañana)' : '';
    result.push({ iso, ar, label: `${wd} ${ar}${suffix}` });
  }
  return result;
}

/** Continuous red -> amber -> green color styling for Fit Score 1–10 */
export function getFitScoreStyle(score: number | undefined | null): {
  bg: string;
  text: string;
  border: string;
} {
  if (!score || score < 1) {
    return { bg: '#F1F5F9', text: '#64748B', border: '#CBD5E1' };
  }
  const clamped = Math.max(1, Math.min(10, score));
  // Hue 0 (red) at 1 -> 42 (amber) at ~5 -> 142 (green) at 10
  const hue = Math.round(((clamped - 1) / 9) * 138);
  return {
    bg: `hsl(${hue}, 82%, 93%)`,
    text: `hsl(${hue}, 78%, 27%)`,
    border: `hsl(${hue}, 62%, 74%)`,
  };
}

export function getStatusMeta(status: CandidateStatus) {
  return PIPELINE_STATUSES.find((s) => s.id === status) ?? PIPELINE_STATUSES[0];
}

export const MAX_CV_FILE_DATA_CHARS = 500_000;

export async function readCvFileForStorage(file: File): Promise<{
  cvFileName: string;
  cvFileType: string;
  cvFileData: string;
  extractedText?: string;
}> {
  if (file.size > 360 * 1024) {
    throw new Error('El archivo supera el límite de 350 KB para guardado directo. Sube uno más liviano o pega un enlace al CV.');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
  if (dataUrl.length > MAX_CV_FILE_DATA_CHARS) {
    throw new Error('El archivo codificado supera el límite permitido. Usa un PDF/imagen más liviano o pega un enlace.');
  }
  let extractedText: string | undefined;
  if (file.type === 'text/plain' || file.name.toLowerCase().endsWith('.txt')) {
    try {
      extractedText = await file.text();
    } catch {
      extractedText = undefined;
    }
  }
  return {
    cvFileName: file.name,
    cvFileType: file.type || 'application/octet-stream',
    cvFileData: dataUrl,
    extractedText,
  };
}
