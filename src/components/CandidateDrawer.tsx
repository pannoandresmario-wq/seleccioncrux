import {
  Bot,
  Building2,
  Calendar,
  Download,
  ExternalLink,
  FileUp,
  Globe,
  Link2,
  Mail,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  BookingReplyResult,
  extractReferencesFromCv,
  parseBookingReply,
} from '../aiApi';
import {
  Candidate,
  CandidateFeedback,
  CandidateReference,
  CandidateStatus,
  CommunicationLog,
  CompanySettings,
  composeFullPhone,
  formatDateAR,
  formatDateTimeAR,
  getFitScoreStyle,
  getStatusMeta,
  getUpcomingDatesAR,
  makeId,
  MessageTemplate,
  normalizeCompanyKey,
  PIPELINE_STATUSES,
  readCvFileForStorage,
  RecommendationType,
  ReferenceCompany,
  ReferenceContact,
  ReferenceRecipientMode,
  REJECTION_CATEGORIES,
  renderTemplate,
  slugifyStage,
  splitPhoneString,
  Vacancy,
} from '../types';

interface CandidateDrawerProps {
  candidate: Candidate | null;
  vacancy: Vacancy | null;
  templates: MessageTemplate[];
  companySettings: CompanySettings | null;
  referenceCompanies: ReferenceCompany[];
  communications: CommunicationLog[];
  feedbackList: CandidateFeedback[];
  whatsappCloudConfigured: boolean;
  canEdit: boolean;
  canSubmitFeedback: boolean;
  onClose: () => void;
  onMoveStageOrStatus: (stageId: string, stageName: string, status: CandidateStatus) => Promise<void>;
  onSendMessage: (params: {
    templateName: string;
    subject: string;
    body: string;
    teamBriefing: string;
    sendWhatsApp: boolean;
    sendGmailCandidate: boolean;
    notifyTeam: boolean;
    customRecipientEmails?: string[];
    customWhatsAppPhone?: string;
    recipientLabel?: string;
  }) => Promise<void>;
  onScheduleInterview: (params: {
    date: string;
    time: string;
    durationMin: number;
    location: string;
    responsible: string;
    extraNotes: string;
    notifyWhatsApp: boolean;
  }) => Promise<void>;
  onAddFeedback: (params: {
    interviewerName: string;
    rating: number;
    strengths: string;
    notes: string;
    recommendation: RecommendationType;
    rejectionCategory: string;
    rejectionReason: string;
    updateCandidateStatus: boolean;
  }) => Promise<void>;
  onUpdateProfile: (params: {
    firstName: string;
    lastName: string;
    fullName: string;
    cuil: string;
    email: string;
    phoneCountry: string;
    phoneArea: string;
    phoneNumber: string;
    phone: string;
    cvUrl: string;
    cvFileName: string;
    cvFileType: string;
    cvFileData: string;
    cvNotes: string;
    notes: string;
  }) => Promise<void>;
  onSaveReferences: (
    references: CandidateReference[],
    syncCompanies: Array<{ companyName: string; contacts: ReferenceContact[] }>
  ) => Promise<void>;
  onEvaluateFit: () => Promise<void>;
  onSendRawWhatsApp: (phone: string, body: string) => void;
  onDeleteCandidate: () => void;
}

export function CandidateDrawer({
  candidate,
  vacancy,
  templates,
  companySettings,
  referenceCompanies,
  communications,
  feedbackList,
  whatsappCloudConfigured,
  canEdit,
  canSubmitFeedback,
  onClose,
  onMoveStageOrStatus,
  onSendMessage,
  onScheduleInterview,
  onAddFeedback,
  onUpdateProfile,
  onSaveReferences,
  onEvaluateFit,
  onSendRawWhatsApp,
  onDeleteCandidate,
}: CandidateDrawerProps) {
  const defaultTab = canEdit ? 'enviar' : canSubmitFeedback ? 'feedback' : 'perfil';
  const [activeTab, setActiveTab] = useState<'enviar' | 'agendar' | 'referencias' | 'feedback' | 'perfil'>(defaultTab);

  // Controlled options from vacancy + company settings
  const upcomingDates = useMemo(() => getUpcomingDatesAR(21), []);
  const timeOptions = useMemo(
    () =>
      companySettings?.timeSlots?.length
        ? companySettings.timeSlots
        : ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '14:00', '15:00', '16:00', '17:00'],
    [companySettings]
  );
  const locationOptions = useMemo(() => {
    const list = [
      ...(vacancy?.locations || []),
      ...(vacancy?.location ? [vacancy.location] : []),
      ...(companySettings?.locations || []),
    ];
    return Array.from(new Set(list.filter(Boolean)));
  }, [vacancy, companySettings]);
  const interviewerOptions = useMemo(() => {
    const fromVac = (vacancy?.stakeholders || []).map((s) => `${s.name} (${s.role})`);
    const fromSet = (companySettings?.interviewers || []).map((s) => `${s.name} (${s.role})`);
    return Array.from(new Set([...fromVac, ...fromSet].filter(Boolean)));
  }, [vacancy, companySettings]);

  // Fit evaluation state
  const [evaluatingFit, setEvaluatingFit] = useState(false);

  // Send message state
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [msgDateIso, setMsgDateIso] = useState(upcomingDates[1]?.iso || upcomingDates[0]?.iso || '');
  const [msgTime, setMsgTime] = useState(timeOptions[0] || '10:00');
  const [msgLocation, setMsgLocation] = useState('');
  const [msgInterviewer, setMsgInterviewer] = useState('');
  const [msgIndicaciones, setMsgIndicaciones] = useState('');
  const [msgSubject, setMsgSubject] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [manualBodyEdited, setManualBodyEdited] = useState(false);
  const [sendWA, setSendWA] = useState(true);
  const [sendGmailCand, setSendGmailCand] = useState(true);
  const [notifyTeam, setNotifyTeam] = useState(true);
  const [sendingMsg, setSendingMsg] = useState(false);

  // Schedule + Chatbot state
  const [schedDateIso, setSchedDateIso] = useState(upcomingDates[1]?.iso || '');
  const [schedTime, setSchedTime] = useState(timeOptions[0] || '10:00');
  const [schedDuration, setSchedDuration] = useState(30);
  const [schedLocation, setSchedLocation] = useState('');
  const [schedResponsible, setSchedResponsible] = useState('');
  const [schedExtra, setSchedExtra] = useState('');
  const [schedNotifyWA, setSchedNotifyWA] = useState(true);
  const [scheduling, setScheduling] = useState(false);
  const [botReplyInput, setBotReplyInput] = useState('');
  const [botLoading, setBotLoading] = useState(false);
  const [botResult, setBotResult] = useState<BookingReplyResult | null>(null);
  const [botError, setBotError] = useState<string | null>(null);

  // References state
  const [refs, setRefs] = useState<CandidateReference[]>([]);
  const [newRefCompany, setNewRefCompany] = useState('');
  const [newRefPeriod, setNewRefPeriod] = useState('');
  const [newRefContacts, setNewRefContacts] = useState<ReferenceContact[]>([
    { id: makeId('cnt'), name: '', sector: '', email: '', phone: '', source: 'manual' },
  ]);
  const [extractingRefs, setExtractingRefs] = useState(false);
  const [refNotice, setRefNotice] = useState<string | null>(null);
  const [refRecipientMode, setRefRecipientMode] = useState<ReferenceRecipientMode>('empresa');
  const [sendingRefId, setSendingRefId] = useState<string | null>(null);

  // Feedback state
  const [fbInterviewer, setFbInterviewer] = useState('');
  const [fbRating, setFbRating] = useState(4);
  const [fbStrengths, setFbStrengths] = useState('');
  const [fbNotes, setFbNotes] = useState('');
  const [fbRec, setFbRec] = useState<RecommendationType>('avanzar');
  const [fbRejCat, setFbRejCat] = useState<string>(REJECTION_CATEGORIES[0]);
  const [fbRejReason, setFbRejReason] = useState('');
  const [fbUpdateStatus, setFbUpdateStatus] = useState(true);
  const [savingFb, setSavingFb] = useState(false);

  // Perfil state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [cuil, setCuil] = useState('');
  const [email, setEmail] = useState('');
  const [phoneCountry, setPhoneCountry] = useState('+54');
  const [phoneArea, setPhoneArea] = useState('11');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [cvUrl, setCvUrl] = useState('');
  const [cvFileName, setCvFileName] = useState('');
  const [cvFileType, setCvFileType] = useState('');
  const [cvFileData, setCvFileData] = useState('');
  const [cvNotes, setCvNotes] = useState('');
  const [notes, setNotes] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const stageTemplates = useMemo(() => {
    if (!candidate || !vacancy) return templates;
    const slug = slugifyStage(candidate.stageName);
    const vacSpecific = templates.filter(
      (t) => t.scope === 'vacancy' && t.vacancyId === vacancy.id
    );
    const general = templates.filter((t) => t.scope === 'general');
    const merged = [...vacSpecific, ...general];
    const matching = merged.filter((t) => t.stageKey === slug || t.stageKey === 'todas');
    return matching.length > 0 ? merged : merged;
  }, [templates, candidate, vacancy]);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) || stageTemplates[0] || null,
    [templates, selectedTemplateId, stageTemplates]
  );

  // Hydrate when switching candidate
  useEffect(() => {
    if (!candidate) return;
    setFirstName(candidate.firstName || candidate.fullName.split(' ')[0] || '');
    setLastName(candidate.lastName || candidate.fullName.split(' ').slice(1).join(' ') || '');
    setCuil(candidate.cuil || '');
    setEmail(candidate.email || '');
    const split = splitPhoneString(candidate.phone);
    setPhoneCountry(candidate.phoneCountry || split.phoneCountry);
    setPhoneArea(candidate.phoneArea || split.phoneArea);
    setPhoneNumber(candidate.phoneNumber || split.phoneNumber);
    setCvUrl(candidate.cvUrl || '');
    setCvFileName(candidate.cvFileName || '');
    setCvFileType(candidate.cvFileType || '');
    setCvFileData(candidate.cvFileData || '');
    setCvNotes(candidate.cvNotes || '');
    setNotes(candidate.notes || '');
    setRefs(candidate.references || []);
    setProfileError(null);
    setBotResult(null);
    setBotError(null);
    setRefNotice(null);

    const defLoc = candidate.scheduledLocation || locationOptions[0] || '';
    const defInt = candidate.scheduledResponsible || interviewerOptions[0] || '';
    setMsgLocation(defLoc);
    setMsgInterviewer(defInt);
    setSchedLocation(defLoc);
    setSchedResponsible(defInt);
    setSchedDateIso(candidate.scheduledDate || upcomingDates[1]?.iso || upcomingDates[0]?.iso || '');
    setSchedTime(candidate.scheduledTime || timeOptions[0] || '10:00');
    setSchedDuration(candidate.scheduledDurationMin || 30);
    setFbInterviewer(defInt.split(' (')[0] || '');

    // Pick best matching template for current stage
    const slug = slugifyStage(candidate.stageName);
    const best =
      templates.find((t) => t.scope === 'vacancy' && t.vacancyId === candidate.vacancyId && t.stageKey === slug) ||
      templates.find((t) => t.scope === 'general' && t.stageKey === slug) ||
      templates[0];
    setSelectedTemplateId(best?.id || '');
    setManualBodyEdited(false);
    setActiveTab(canEdit ? 'enviar' : canSubmitFeedback ? 'feedback' : 'perfil');
  }, [candidate?.id, canEdit, canSubmitFeedback]);

  // Auto-render preview when template or controlled dropdowns change
  useEffect(() => {
    if (!candidate || !vacancy || !activeTemplate || manualBodyEdited) return;
    const dateAr = formatDateAR(msgDateIso);
    const stageObj = vacancy.stages.find((s) => s.id === candidate.stageId);
    const values: Record<string, string> = {
      '{{nombre}}': candidate.fullName,
      '{{vacante}}': vacancy.title,
      '{{etapa}}': candidate.stageName,
      '{{fecha}}': dateAr,
      '{{hora}}': msgTime,
      '{{lugar}}': msgLocation,
      '{{entrevistador}}': msgInterviewer,
      '{{responsable_etapa}}': stageObj?.responsibleName || msgInterviewer,
      '{{indicaciones}}': msgIndicaciones,
      '{{link_cv}}': candidate.cvUrl || (candidate.cvFileName ? `Archivo: ${candidate.cvFileName}` : 'Sin CV'),
      '{{canal}}': [sendWA ? 'WhatsApp' : '', sendGmailCand ? 'Gmail' : ''].filter(Boolean).join(' y ') || 'Manual',
    };
    setMsgSubject(renderTemplate(activeTemplate.subject || '', values));
    setMsgBody(renderTemplate(activeTemplate.body, values));
  }, [candidate, vacancy, activeTemplate, msgDateIso, msgTime, msgLocation, msgInterviewer, msgIndicaciones, sendWA, sendGmailCand, manualBodyEdited]);

  if (!candidate || !vacancy) return null;

  const fitStyle = getFitScoreStyle(candidate.fitScore);
  const statusMeta = getStatusMeta(candidate.status);
  const stageObj = vacancy.stages.find((s) => s.id === candidate.stageId);

  const handleCvUpload = async (file: File | null) => {
    if (!file) return;
    setProfileError(null);
    try {
      const loaded = await readCvFileForStorage(file);
      setCvFileName(loaded.cvFileName);
      setCvFileType(loaded.cvFileType);
      setCvFileData(loaded.cvFileData);
      if (loaded.extractedText && !cvNotes.trim()) {
        setCvNotes(loaded.extractedText.slice(0, 4500));
      }
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'No se pudo cargar el archivo.');
    }
  };

  const handleSendSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeTemplate) return;
    const dateAr = formatDateAR(msgDateIso);
    const values: Record<string, string> = {
      '{{nombre}}': candidate.fullName,
      '{{vacante}}': vacancy.title,
      '{{etapa}}': candidate.stageName,
      '{{fecha}}': dateAr,
      '{{hora}}': msgTime,
      '{{lugar}}': msgLocation,
      '{{entrevistador}}': msgInterviewer,
      '{{responsable_etapa}}': stageObj?.responsibleName || msgInterviewer,
      '{{indicaciones}}': msgIndicaciones,
      '{{link_cv}}': candidate.cvUrl || (candidate.cvFileName ? `Archivo: ${candidate.cvFileName}` : 'Sin CV'),
      '{{canal}}': [sendWA ? 'WhatsApp' : '', sendGmailCand ? 'Gmail' : ''].filter(Boolean).join(' y ') || 'Registro',
    };
    const teamBriefing = renderTemplate(
      activeTemplate.teamBriefingBody ||
        'Aviso interno de SeleccionCrux:\nYa se envió a {{nombre}} la información de {{etapa}} ({{vacante}}) para el {{fecha}} a las {{hora}} hs.',
      values
    );
    setSendingMsg(true);
    try {
      await onSendMessage({
        templateName: activeTemplate.name,
        subject: msgSubject,
        body: msgBody,
        teamBriefing,
        sendWhatsApp: sendWA,
        sendGmailCandidate: sendGmailCand,
        notifyTeam,
      });
    } finally {
      setSendingMsg(false);
    }
  };

  const handleParseBotReply = async () => {
    if (!botReplyInput.trim()) return;
    setBotLoading(true);
    setBotError(null);
    setBotResult(null);
    const res = await parseBookingReply({
      candidateName: candidate.fullName,
      stageName: candidate.stageName,
      replyText: botReplyInput.trim(),
      availableDates: upcomingDates.map((d) => `${d.iso} (${d.ar})`),
      availableTimes: timeOptions,
      locations: locationOptions,
      interviewers: interviewerOptions,
    });
    setBotLoading(false);
    if (!res.ok || !res.result) {
      setBotError(res.error || 'No se pudo interpretar el mensaje.');
      return;
    }
    setBotResult(res.result);
    if (res.result.dateIso && /^\d{4}-\d{2}-\d{2}$/.test(res.result.dateIso)) {
      setSchedDateIso(res.result.dateIso);
    }
    if (res.result.time && /^\d{2}:\d{2}$/.test(res.result.time)) {
      setSchedTime(res.result.time);
    }
    if (res.result.location && locationOptions.includes(res.result.location)) {
      setSchedLocation(res.result.location);
    }
  };

  const handleScheduleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setScheduling(true);
    try {
      await onScheduleInterview({
        date: schedDateIso,
        time: schedTime,
        durationMin: schedDuration,
        location: schedLocation,
        responsible: schedResponsible,
        extraNotes: schedExtra,
        notifyWhatsApp: schedNotifyWA,
      });
    } finally {
      setScheduling(false);
    }
  };

  // Company autocomplete match
  const matchedDirectoryCompany = useMemo(() => {
    const key = normalizeCompanyKey(newRefCompany);
    if (!key) return null;
    return (
      referenceCompanies.find(
        (c) =>
          c.normalizedKey === key ||
          (c.aliases || []).some((a) => normalizeCompanyKey(a) === key)
      ) || null
    );
  }, [newRefCompany, referenceCompanies]);

  const applyAutocompleteCompany = (co: ReferenceCompany) => {
    setNewRefCompany(co.name);
    if (co.contacts.length > 0) {
      setNewRefContacts(co.contacts.map((c) => ({ ...c })));
    }
  };

  const handleAddReference = async () => {
    if (!newRefCompany.trim()) return;
    const validContacts = newRefContacts.filter(
      (c) => c.name.trim() || (c.email || '').trim() || (c.phone || '').trim()
    );
    const newRef: CandidateReference = {
      id: makeId('ref'),
      companyName: newRefCompany.trim(),
      period: newRefPeriod.trim(),
      contacts: validContacts,
    };
    const nextRefs = [...refs, newRef];
    setRefs(nextRefs);
    await onSaveReferences(nextRefs, [
      { companyName: newRef.companyName, contacts: validContacts },
    ]);
    setNewRefCompany('');
    setNewRefPeriod('');
    setNewRefContacts([{ id: makeId('cnt'), name: '', sector: '', email: '', phone: '', source: 'manual' }]);
    setRefNotice('Referencia guardada y sincronizada en el Directorio de Empresas.');
  };

  const handleExtractRefsWithAi = async () => {
    setExtractingRefs(true);
    setRefNotice(null);
    const res = await extractReferencesFromCv({
      cvText: candidate.cvNotes || cvNotes || '',
      cvFileBase64: cvFileData || undefined,
      cvFileMimeType: cvFileType || undefined,
    });
    setExtractingRefs(false);
    if (!res.ok) {
      setRefNotice(res.error || 'No se pudieron extraer referencias del CV.');
      return;
    }
    const items = res.references || [];
    if (items.length === 0) {
      setRefNotice('No se encontraron experiencias laborales claras en el CV. Agrega texto o sube el PDF.');
      return;
    }
    const mapped: CandidateReference[] = items.map((item) => ({
      id: makeId('ref'),
      companyName: item.companyName,
      period: item.period || '',
      contacts:
        item.contactName || item.email || item.phone
          ? [
              {
                id: makeId('cnt'),
                name: item.contactName || 'Contacto',
                email: item.email || '',
                phone: item.phone || '',
                source: item.source === 'web' ? 'web' : 'cv',
              },
            ]
          : [],
      webSummary: item.webSummary || '',
      webSources: item.sources || [],
    }));
    const nextRefs = [...refs, ...mapped];
    setRefs(nextRefs);
    await onSaveReferences(
      nextRefs,
      mapped.map((m) => ({ companyName: m.companyName, contacts: m.contacts }))
    );
    setRefNotice(`Se extrajeron ${mapped.length} referencia(s) del CV (con búsqueda web para contactos faltantes).`);
  };

  const handleSendRefTemplate = async (
    refItem: CandidateReference,
    kind: 'feedback' | 'contact'
  ) => {
    const targetStageKey = kind === 'feedback' ? 'referencias_laborales' : 'contacto_referencias';
    const tpl =
      templates.find((t) => t.stageKey === targetStageKey) ||
      templates.find((t) => t.name.toLowerCase().includes('referencia'));

    const values: Record<string, string> = {
      '{{nombre}}': candidate.fullName,
      '{{vacante}}': vacancy.title,
      '{{empresa_referencia}}': refItem.companyName,
      '{{periodo_referencia}}': refItem.period || 'no especificado',
      '{{indicaciones}}': '',
      '{{etapa}}': kind === 'feedback' ? 'Solicitud de referencias laborales' : 'Solicitud de contacto de referencias',
    };

    const subject = renderTemplate(
      tpl?.subject ||
        (kind === 'feedback'
          ? 'Solicitud de referencias laborales — {{nombre}} ({{vacante}})'
          : 'Solicitud de contacto de referencias — {{nombre}} ({{vacante}})'),
      values
    );
    const body = renderTemplate(
      tpl?.body ||
        (kind === 'feedback'
          ? 'Hola, solicitamos referencias laborales de {{nombre}} ({{vacante}}) por su paso en {{empresa_referencia}} ({{periodo_referencia}}).'
          : 'Hola, ¿nos podrían facilitar el contacto directo de RRHH o supervisor de {{empresa_referencia}} ({{periodo_referencia}}) para avanzar con {{nombre}}?'),
      values
    );

    const companyEmails = refItem.contacts.map((c) => c.email || '').filter(Boolean);
    const companyPhone = refItem.contacts.find((c) => c.phone)?.phone || '';
    const mode: ReferenceRecipientMode = kind === 'feedback' ? 'empresa' : refRecipientMode;

    const recipients: string[] = [];
    if ((mode === 'empresa' || mode === 'ambos') && companyEmails.length > 0) {
      recipients.push(...companyEmails);
    }
    if ((mode === 'candidato' || mode === 'ambos') && candidate.email) {
      recipients.push(candidate.email);
    }

    const waPhone = mode === 'candidato' ? candidate.phone : companyPhone || candidate.phone;

    setSendingRefId(`${refItem.id}_${kind}`);
    try {
      await onSendMessage({
        templateName: kind === 'feedback' ? 'Solicitud de referencias laborales' : 'Solicitud de contacto de referencias',
        subject,
        body,
        teamBriefing: `Aviso interno SeleccionCrux:\nSe envió "${kind === 'feedback' ? 'Solicitud de referencias laborales' : 'Solicitud de contacto de referencias'}" de ${candidate.fullName} (${refItem.companyName}) a: ${mode}.`,
        sendWhatsApp: Boolean(waPhone),
        sendGmailCandidate: recipients.length > 0,
        notifyTeam: true,
        customRecipientEmails: recipients,
        customWhatsAppPhone: waPhone,
        recipientLabel: mode === 'ambos' ? 'Empresa y Candidato' : mode === 'candidato' ? 'Candidato' : 'Contacto de empresa',
      });
    } finally {
      setSendingRefId(null);
    }
  };

  const handleFeedbackSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSavingFb(true);
    try {
      await onAddFeedback({
        interviewerName: fbInterviewer.trim() || 'Entrevistador',
        rating: fbRating,
        strengths: fbStrengths.trim(),
        notes: fbNotes.trim(),
        recommendation: fbRec,
        rejectionCategory: fbRec === 'rechazar' ? fbRejCat : '',
        rejectionReason: fbRec === 'rechazar' ? fbRejReason.trim() : '',
        updateCandidateStatus: fbUpdateStatus,
      });
      setFbStrengths('');
      setFbNotes('');
      setFbRejReason('');
    } finally {
      setSavingFb(false);
    }
  };

  const handleProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileError(null);
    try {
      const fullName = `${firstName.trim()} ${lastName.trim()}`.trim() || candidate.fullName;
      await onUpdateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        fullName,
        cuil: cuil.trim(),
        email: email.trim(),
        phoneCountry: phoneCountry.trim() || '+54',
        phoneArea: phoneArea.trim(),
        phoneNumber: phoneNumber.trim(),
        phone: composeFullPhone({ phoneCountry, phoneArea, phoneNumber }),
        cvUrl: cvUrl.trim(),
        cvFileName,
        cvFileType,
        cvFileData,
        cvNotes: cvNotes.trim(),
        notes: notes.trim(),
      });
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'No se pudo actualizar el Perfil.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex justify-end">
      <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col border-l border-[#E2E8F0]">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#0B3A47] to-[#0F4C5C] text-white space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="font-display text-lg font-bold truncate">{candidate.fullName}</h3>
                {typeof candidate.fitScore === 'number' && candidate.fitScore >= 1 && (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-extrabold border tabular-nums"
                    style={{ backgroundColor: fitStyle.bg, color: fitStyle.text, borderColor: fitStyle.border }}
                    title="Fit Score calculado por IA (1–10)"
                  >
                    Fit {candidate.fitScore}/10
                  </span>
                )}
              </div>
              <p className="text-xs text-cyan-100 mt-0.5">
                {vacancy.title} · {candidate.email || 'Sin correo'} · {candidate.phone || 'Sin teléfono'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {canEdit && (
                <button
                  type="button"
                  disabled={evaluatingFit}
                  onClick={async () => {
                    setEvaluatingFit(true);
                    await onEvaluateFit();
                    setEvaluatingFit(false);
                  }}
                  className="h-8 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {evaluatingFit ? 'Evaluando...' : 'Fit IA'}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-white/80 hover:bg-white/15 cursor-pointer"
                aria-label="Cerrar Perfil"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {candidate.fitSummary && (
            <div className="text-[11px] bg-white/10 rounded-lg px-3 py-2 text-cyan-50">
              <strong>Evaluación IA:</strong> {candidate.fitSummary}
            </div>
          )}

          {/* Stage & Status Selectors */}
          <div className="flex items-center gap-2 flex-wrap">
            {canEdit ? (
              <>
                <select
                  value={candidate.stageId}
                  onChange={(e) => {
                    const st = vacancy.stages.find((s) => s.id === e.target.value);
                    if (st) void onMoveStageOrStatus(st.id, st.name, candidate.status);
                  }}
                  className="h-8 px-2.5 rounded-lg bg-white/15 border border-white/25 text-white text-xs font-semibold [&>option]:text-[#0F172A]"
                >
                  {vacancy.stages.map((st) => (
                    <option key={st.id} value={st.id}>
                      Etapa: {st.name}
                    </option>
                  ))}
                </select>
                <select
                  value={candidate.status}
                  onChange={(e) =>
                    void onMoveStageOrStatus(candidate.stageId, candidate.stageName, e.target.value as CandidateStatus)
                  }
                  className="h-8 px-2.5 rounded-lg text-xs font-bold border [&>option]:text-[#0F172A]"
                  style={{
                    backgroundColor: statusMeta.bgSoft,
                    color: statusMeta.color,
                    borderColor: statusMeta.borderSoft,
                  }}
                >
                  {PIPELINE_STATUSES.map((s) => (
                    <option key={s.id} value={s.id}>
                      Estado: {s.label}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <>
                <span className="h-7 px-2.5 rounded-lg bg-white/15 border border-white/25 text-white text-xs font-semibold inline-flex items-center">
                  Etapa: {candidate.stageName}
                </span>
                <span
                  className="h-7 px-2.5 rounded-lg text-xs font-bold border inline-flex items-center"
                  style={{
                    backgroundColor: statusMeta.bgSoft,
                    color: statusMeta.color,
                    borderColor: statusMeta.borderSoft,
                  }}
                >
                  Estado: {statusMeta.label}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 overflow-x-auto">
          {([
            ...(canEdit
              ? ([
                  { id: 'enviar', label: 'Enviar' },
                  { id: 'agendar', label: 'Agendar' },
                ] as const)
              : ([] as const)),
            { id: 'referencias', label: `Referencias (${refs.length})` },
            { id: 'feedback', label: 'Feedback' },
            { id: 'perfil', label: 'Perfil' },
          ] as const).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-3 text-xs font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-[#0F4C5C] text-[#0F4C5C]'
                    : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* TAB 1: ENVIAR (Controlled Dropdowns) */}
          {canEdit && activeTab === 'enviar' && (
            <form onSubmit={handleSendSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Plantilla de mensaje</label>
                <select
                  value={activeTemplate?.id || ''}
                  onChange={(e) => {
                    setSelectedTemplateId(e.target.value);
                    setManualBodyEdited(false);
                  }}
                  className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm"
                >
                  {stageTemplates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name} {tpl.scope === 'vacancy' ? '(Vacante)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-cyan-50/50 border border-cyan-200">
                <div>
                  <label className="block text-[11px] font-semibold text-cyan-950 mb-1">Fecha (DD/MM/AAAA)</label>
                  <select
                    value={msgDateIso}
                    onChange={(e) => {
                      setMsgDateIso(e.target.value);
                      setManualBodyEdited(false);
                    }}
                    className="w-full h-9 px-2.5 rounded-lg border border-cyan-300 bg-white text-xs font-medium"
                  >
                    {upcomingDates.map((d) => (
                      <option key={d.iso} value={d.iso}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-cyan-950 mb-1">Horario (24 hs)</label>
                  <select
                    value={msgTime}
                    onChange={(e) => {
                      setMsgTime(e.target.value);
                      setManualBodyEdited(false);
                    }}
                    className="w-full h-9 px-2.5 rounded-lg border border-cyan-300 bg-white text-xs font-mono"
                  >
                    {timeOptions.map((t) => (
                      <option key={t} value={t}>
                        {t} hs
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-cyan-950 mb-1">Ubicación</label>
                  <select
                    value={msgLocation}
                    onChange={(e) => {
                      setMsgLocation(e.target.value);
                      setManualBodyEdited(false);
                    }}
                    className="w-full h-9 px-2.5 rounded-lg border border-cyan-300 bg-white text-xs"
                  >
                    {locationOptions.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-cyan-950 mb-1">Entrevistador</label>
                  <select
                    value={msgInterviewer}
                    onChange={(e) => {
                      setMsgInterviewer(e.target.value);
                      setManualBodyEdited(false);
                    }}
                    className="w-full h-9 px-2.5 rounded-lg border border-cyan-300 bg-white text-xs"
                  >
                    {interviewerOptions.map((intv) => (
                      <option key={intv} value={intv}>
                        {intv}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-cyan-950 mb-1">Indicaciones adicionales</label>
                  <input
                    type="text"
                    value={msgIndicaciones}
                    onChange={(e) => {
                      setMsgIndicaciones(e.target.value);
                      setManualBodyEdited(false);
                    }}
                    placeholder="Ej: Traer DNI, ayuno de 8hs, ropa cómoda..."
                    className="w-full h-9 px-3 rounded-lg border border-cyan-300 bg-white text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Asunto (Gmail)</label>
                <input
                  type="text"
                  value={msgSubject}
                  onChange={(e) => setMsgSubject(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[#334155]">Mensaje al candidato (editable antes de enviar)</label>
                  {manualBodyEdited && (
                    <button
                      type="button"
                      onClick={() => setManualBodyEdited(false)}
                      className="text-[11px] font-semibold text-[#0F4C5C] hover:underline cursor-pointer"
                    >
                      Volver a sincronizar con plantilla
                    </button>
                  )}
                </div>
                <textarea
                  rows={7}
                  value={msgBody}
                  onChange={(e) => {
                    setMsgBody(e.target.value);
                    setManualBodyEdited(true);
                  }}
                  className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1] text-sm leading-relaxed"
                />
              </div>

              <div className="flex flex-wrap gap-4 text-xs font-medium text-[#334155]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={sendWA} onChange={(e) => setSendWA(e.target.checked)} />
                  WhatsApp ({vacancy.whatsappMode === 'cloud_api' && whatsappCloudConfigured ? 'API auto' : 'enlace directo'})
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={sendGmailCand} onChange={(e) => setSendGmailCand(e.target.checked)} />
                  Gmail candidato
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={notifyTeam} onChange={(e) => setNotifyTeam(e.target.checked)} />
                  Avisar por mail al equipo
                </label>
              </div>

              <button
                type="submit"
                disabled={sendingMsg || !msgBody.trim()}
                className="w-full h-10 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                {sendingMsg ? 'Enviando...' : 'Enviar y pasar a Contactado'}
              </button>
            </form>
          )}

          {/* TAB 2: AGENDAR + CHATBOT ASISTENTE DE TURNOS */}
          {canEdit && activeTab === 'agendar' && (
            <div className="space-y-5">
              {/* Swiss Medical style Turn Chatbot */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-50 to-blue-50 border border-indigo-200 space-y-3">
                <div className="flex items-center gap-2 text-indigo-900">
                  <Bot className="w-4 h-4 text-indigo-600" />
                  <h4 className="text-xs font-bold uppercase tracking-wide">
                    Asistente de turnos (chatbot IA)
                  </h4>
                </div>
                <p className="text-xs text-indigo-900/80">
                  Pega la respuesta que te mandó el candidato por WhatsApp o mail. La IA interpreta fecha/hora y completa el turno listo para agendar en Google Calendar.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={botReplyInput}
                    onChange={(e) => setBotReplyInput(e.target.value)}
                    placeholder='Ej: "Dale, confirmo para mañana a las 11:00!"'
                    className="flex-1 h-9 px-3 rounded-lg border border-indigo-200 bg-white text-xs"
                  />
                  <button
                    type="button"
                    disabled={botLoading || !botReplyInput.trim()}
                    onClick={() => void handleParseBotReply()}
                    className="h-9 px-3.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer disabled:opacity-50"
                  >
                    {botLoading ? 'Leyendo...' : 'Interpretar'}
                  </button>
                </div>
                {botError && <p className="text-xs text-rose-700">{botError}</p>}
                {botResult && (
                  <div className="bg-white rounded-xl border border-indigo-100 p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-bold text-indigo-900">
                        Intención: {botResult.intent.toUpperCase()}
                      </span>
                      {botResult.readyToBook && botResult.dateAr && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                          Turno detectado: {botResult.dateAr} {botResult.time || ''} hs
                        </span>
                      )}
                    </div>
                    <p className="text-[#334155]"><strong>Respuesta sugerida:</strong> {botResult.replyMessage}</p>
                    <button
                      type="button"
                      onClick={() => onSendRawWhatsApp(candidate.phone || '', botResult.replyMessage)}
                      className="h-7 px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-emerald-700 cursor-pointer"
                    >
                      <MessageSquare className="w-3 h-3" />
                      Responder por WhatsApp
                    </button>
                  </div>
                )}
              </div>

              {/* Controlled Schedule Form */}
              <form onSubmit={handleScheduleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Fecha (DD/MM/AAAA)</label>
                    <select
                      value={schedDateIso}
                      onChange={(e) => setSchedDateIso(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm"
                    >
                      {upcomingDates.map((d) => (
                        <option key={d.iso} value={d.iso}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Horario (24 hs)</label>
                    <select
                      value={schedTime}
                      onChange={(e) => setSchedTime(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm font-mono"
                    >
                      {timeOptions.map((t) => (
                        <option key={t} value={t}>
                          {t} hs
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Ubicación</label>
                    <select
                      value={schedLocation}
                      onChange={(e) => setSchedLocation(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm"
                    >
                      {locationOptions.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Responsable / Entrevistador</label>
                    <select
                      value={schedResponsible}
                      onChange={(e) => setSchedResponsible(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm"
                    >
                      {interviewerOptions.map((intv) => (
                        <option key={intv} value={intv}>
                          {intv}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Duración</label>
                    <select
                      value={schedDuration}
                      onChange={(e) => setSchedDuration(Number(e.target.value))}
                      className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm"
                    >
                      <option value={30}>30 minutos</option>
                      <option value={45}>45 minutos</option>
                      <option value={60}>60 minutos</option>
                      <option value={90}>90 minutos</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Notas para la invitación</label>
                    <input
                      type="text"
                      value={schedExtra}
                      onChange={(e) => setSchedExtra(e.target.value)}
                      placeholder="Ej: Anunciarse en recepción con DNI"
                      className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#334155] cursor-pointer">
                  <input type="checkbox" checked={schedNotifyWA} onChange={(e) => setSchedNotifyWA(e.target.checked)} />
                  Preparar confirmación por WhatsApp al agendar
                </label>

                <button
                  type="submit"
                  disabled={scheduling}
                  className="w-full h-10 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Calendar className="w-4 h-4" />
                  {scheduling ? 'Agendando...' : 'Agendar en Google Calendar y pasar a Agendado'}
                </button>
              </form>
            </div>
          )}

          {/* TAB 3: REFERENCIAS LABORALES */}
          {activeTab === 'referencias' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="font-display text-sm font-bold text-[#0F172A]">Referencias Laborales</h4>
                  <p className="text-xs text-[#64748B]">Autocompleta contactos desde tu Directorio y permite extraer datos del CV con IA.</p>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    disabled={extractingRefs}
                    onClick={() => void handleExtractRefsWithAi()}
                    className="h-8 px-3 rounded-lg bg-indigo-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-indigo-700 cursor-pointer disabled:opacity-60 shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {extractingRefs ? 'Analizando CV...' : 'Extraer del CV + web'}
                  </button>
                )}
              </div>

              {refNotice && (
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900">
                  {refNotice}
                </div>
              )}

              {/* Recipient selector for contact request */}
              {canEdit && (
                <div className="flex items-center gap-2 flex-wrap text-xs bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 rounded-xl">
                  <span className="font-semibold text-[#334155]">Destinatario al solicitar contacto:</span>
                  {(['empresa', 'candidato', 'ambos'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setRefRecipientMode(m)}
                      className={`px-2.5 py-1 rounded-full font-semibold capitalize cursor-pointer ${
                        refRecipientMode === m
                          ? 'bg-[#0F4C5C] text-white'
                          : 'bg-white text-[#475569] border border-[#CBD5E1]'
                      }`}
                    >
                      {m === 'empresa' ? 'Contacto de empresa' : m === 'candidato' ? 'Candidato' : 'Ambos'}
                    </button>
                  ))}
                </div>
              )}

              {/* Existing references list */}
              {refs.length > 0 && (
                <div className="space-y-3">
                  {refs.map((r) => (
                    <div key={r.id} className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2.5 shadow-2xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-[#0F4C5C]" />
                            <span className="font-bold text-sm text-[#0F172A]">{r.companyName}</span>
                          </div>
                          {r.period && <p className="text-xs text-[#64748B] mt-0.5">Período: {r.period}</p>}
                        </div>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={async () => {
                              const next = refs.filter((item) => item.id !== r.id);
                              setRefs(next);
                              await onSaveReferences(next, []);
                            }}
                            className="text-[#94A3B8] hover:text-rose-600 cursor-pointer p-1"
                            aria-label="Eliminar referencia"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {r.contacts.length > 0 ? (
                        <div className="space-y-1.5">
                          {r.contacts.map((c) => (
                            <div key={c.id} className="text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2">
                              <span className="font-semibold text-[#0F172A]">{c.name || 'Contacto'}</span>
                              {c.sector && <span className="text-[#64748B]"> · {c.sector}</span>}
                              <div className="text-[#475569] mt-0.5">
                                {[c.email, c.phone].filter(Boolean).join(' · ') || 'Sin mail/teléfono'}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg">
                          Sin contacto directo cargado aún.
                        </p>
                      )}

                      {r.webSummary && (
                        <div className="text-xs bg-indigo-50/60 border border-indigo-100 rounded-lg p-2.5 space-y-1">
                          <div className="flex items-center gap-1 font-semibold text-indigo-800">
                            <Globe className="w-3 h-3" /> Búsqueda web IA:
                          </div>
                          <p className="text-[#334155] whitespace-pre-line">{r.webSummary}</p>
                          {r.webSources && r.webSources.length > 0 && (
                            <div className="flex flex-wrap gap-2 pt-1">
                              {r.webSources.slice(0, 3).map((src) => (
                                <a
                                  key={src.url}
                                  href={src.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:underline"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  {src.title || 'Fuente'}
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {canEdit && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            disabled={sendingRefId === `${r.id}_feedback`}
                            onClick={() => void handleSendRefTemplate(r, 'feedback')}
                            className="h-8 px-3 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#0B3A47] cursor-pointer disabled:opacity-50"
                          >
                            <Mail className="w-3.5 h-3.5" />
                            Solicitud de referencias laborales
                          </button>
                          <button
                            type="button"
                            disabled={sendingRefId === `${r.id}_contact`}
                            onClick={() => void handleSendRefTemplate(r, 'contact')}
                            className="h-8 px-3 rounded-lg bg-amber-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-amber-700 cursor-pointer disabled:opacity-50"
                          >
                            <Send className="w-3.5 h-3.5" />
                            Solicitud de contacto de referencias
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {refs.length === 0 && !canEdit && (
                <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center text-xs text-[#64748B]">
                  Sin referencias laborales registradas.
                </div>
              )}

              {/* Add Reference Form with Company Autocomplete + Multiple Contacts */}
              {canEdit && (
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                <p className="text-xs font-bold text-[#0F172A]">Agregar nueva referencia laboral</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <input
                      list="ref-company-suggestions"
                      type="text"
                      value={newRefCompany}
                      onChange={(e) => setNewRefCompany(e.target.value)}
                      placeholder="Empresa (ej: Mc Donald)"
                      className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                    />
                    <datalist id="ref-company-suggestions">
                      {referenceCompanies.map((c) => (
                        <option key={c.id} value={c.name} />
                      ))}
                    </datalist>
                  </div>
                  <input
                    type="text"
                    value={newRefPeriod}
                    onChange={(e) => setNewRefPeriod(e.target.value)}
                    placeholder="Período (ej: 03/2023 - 10/2026)"
                    className="h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                  />
                </div>

                {matchedDirectoryCompany && (
                  <div className="flex items-center justify-between gap-2 bg-cyan-50 border border-cyan-200 px-3 py-2 rounded-lg text-xs text-cyan-950">
                    <span>
                      Coincide con <strong>{matchedDirectoryCompany.name}</strong> ({matchedDirectoryCompany.contacts.length} contacto/s en directorio).
                    </span>
                    <button
                      type="button"
                      onClick={() => applyAutocompleteCompany(matchedDirectoryCompany)}
                      className="font-bold text-[#0F4C5C] hover:underline cursor-pointer shrink-0"
                    >
                      Autocompletar contactos
                    </button>
                  </div>
                )}

                <div className="space-y-2">
                  {newRefContacts.map((cnt, idx) => (
                    <div key={cnt.id} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <input
                        type="text"
                        placeholder="Nombre contacto"
                        value={cnt.name}
                        onChange={(e) =>
                          setNewRefContacts((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                          )
                        }
                        className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Sector"
                        value={cnt.sector || ''}
                        onChange={(e) =>
                          setNewRefContacts((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, sector: e.target.value } : item))
                          )
                        }
                        className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                      />
                      <input
                        type="email"
                        placeholder="Mail"
                        value={cnt.email || ''}
                        onChange={(e) =>
                          setNewRefContacts((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, email: e.target.value } : item))
                          )
                        }
                        className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Teléfono"
                        value={cnt.phone || ''}
                        onChange={(e) =>
                          setNewRefContacts((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, phone: e.target.value } : item))
                          )
                        }
                        className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-mono"
                      />
                    </div>
                  ))}
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setNewRefContacts((prev) => [
                          ...prev,
                          { id: makeId('cnt'), name: '', sector: '', email: '', phone: '', source: 'manual' },
                        ])
                      }
                      className="text-xs font-semibold text-[#0F4C5C] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Otro contacto
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAddReference()}
                      disabled={!newRefCompany.trim()}
                      className="h-8 px-4 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#0B3A47] cursor-pointer disabled:opacity-50"
                    >
                      Guardar referencia
                    </button>
                  </div>
                </div>
              </div>
              )}
            </div>
          )}

          {/* TAB 4: FEEDBACK & HISTORIAL */}
          {activeTab === 'feedback' && (
            <div className="space-y-6">
              {canSubmitFeedback && (
              <form onSubmit={handleFeedbackSubmit} className="space-y-3 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <h4 className="font-display text-sm font-bold text-[#0F172A]">Registrar devolución de entrevista</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={fbInterviewer}
                    onChange={(e) => setFbInterviewer(e.target.value)}
                    placeholder="Entrevistador"
                    className="h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                  />
                  <select
                    value={fbRating}
                    onChange={(e) => setFbRating(Number(e.target.value))}
                    className="h-9 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        Puntaje: {n}/5
                      </option>
                    ))}
                  </select>
                  <select
                    value={fbRec}
                    onChange={(e) => setFbRec(e.target.value as RecommendationType)}
                    className="h-9 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold"
                  >
                    <option value="avanzar">Avanzar</option>
                    <option value="en_duda">En evaluación / duda</option>
                    <option value="rechazar">Rechazar</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={fbStrengths}
                  onChange={(e) => setFbStrengths(e.target.value)}
                  placeholder="Fortalezas detectadas"
                  className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                />
                <textarea
                  rows={2}
                  value={fbNotes}
                  onChange={(e) => setFbNotes(e.target.value)}
                  placeholder="Notas de la entrevista..."
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                />
                {fbRec === 'rechazar' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <select
                      value={fbRejCat}
                      onChange={(e) => setFbRejCat(e.target.value)}
                      className="h-9 px-2.5 rounded-lg border border-rose-300 bg-rose-50 text-xs"
                    >
                      {REJECTION_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={fbRejReason}
                      onChange={(e) => setFbRejReason(e.target.value)}
                      placeholder="Detalle del motivo de rechazo"
                      className="h-9 px-3 rounded-lg border border-rose-300 bg-white text-xs"
                    />
                  </div>
                )}
                <div className="flex items-center justify-between pt-1">
                  {canEdit ? (
                    <label className="inline-flex items-center gap-1.5 text-xs text-[#475569] cursor-pointer">
                      <input type="checkbox" checked={fbUpdateStatus} onChange={(e) => setFbUpdateStatus(e.target.checked)} />
                      Actualizar estado del candidato
                    </label>
                  ) : (
                    <span className="text-[11px] text-[#64748B]">
                      Se registrará tu devolución y promedio del candidato.
                    </span>
                  )}
                  <button
                    type="submit"
                    disabled={savingFb}
                    className="h-8 px-4 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {savingFb ? 'Guardando...' : 'Guardar feedback'}
                  </button>
                </div>
              </form>
              )}

              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#475569]">
                  Feedback registrado ({feedbackList.length})
                </h4>
                {feedbackList.map((f) => (
                  <div key={f.id} className="rounded-xl border border-[#E2E8F0] p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#0F172A]">{f.interviewerName} · {f.rating}/5</span>
                      <span className="text-[#64748B] tabular-nums">{formatDateTimeAR(f.createdAt)}</span>
                    </div>
                    {f.strengths && <p className="text-emerald-700">Fortalezas: {f.strengths}</p>}
                    {f.notes && <p className="text-[#334155]">{f.notes}</p>}
                    {f.rejectionCategory && <p className="text-rose-700">Rechazo: {f.rejectionCategory} {f.rejectionReason}</p>}
                  </div>
                ))}
              </div>

              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#475569]">
                  Comunicaciones enviadas ({communications.length})
                </h4>
                {communications.map((cm) => (
                  <div key={cm.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#0F4C5C]">{cm.channel}</span>
                      <span className="text-[#64748B] tabular-nums">{formatDateTimeAR(cm.createdAt)}</span>
                    </div>
                    {cm.subject && <p className="font-semibold text-[#0F172A]">{cm.subject}</p>}
                    <p className="text-[#475569] line-clamp-3 whitespace-pre-line">{cm.body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: PERFIL */}
          {activeTab === 'perfil' && (
            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Nombre</label>
                  <input
                    type="text"
                    value={firstName}
                    disabled={!canEdit}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm disabled:bg-slate-50 disabled:text-slate-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Apellido</label>
                  <input
                    type="text"
                    value={lastName}
                    disabled={!canEdit}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm disabled:bg-slate-50 disabled:text-slate-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">CUIL</label>
                  <input
                    type="text"
                    value={cuil}
                    disabled={!canEdit}
                    onChange={(e) => setCuil(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm font-mono disabled:bg-slate-50 disabled:text-slate-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Correo electrónico</label>
                  <input
                    type="email"
                    value={email}
                    disabled={!canEdit}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm disabled:bg-slate-50 disabled:text-slate-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Teléfono (país · área · número)
                </label>
                <div className="grid grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={phoneCountry}
                    disabled={!canEdit}
                    onChange={(e) => setPhoneCountry(e.target.value)}
                    className="col-span-3 h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm font-mono disabled:bg-slate-50 disabled:text-slate-600"
                  />
                  <input
                    type="text"
                    value={phoneArea}
                    disabled={!canEdit}
                    onChange={(e) => setPhoneArea(e.target.value)}
                    className="col-span-3 h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm font-mono disabled:bg-slate-50 disabled:text-slate-600"
                  />
                  <input
                    type="text"
                    value={phoneNumber}
                    disabled={!canEdit}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="col-span-6 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm font-mono disabled:bg-slate-50 disabled:text-slate-600"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
                <p className="text-xs font-semibold text-[#334155]">CV (archivo adjunto o enlace)</p>
                <div className="flex flex-wrap items-center gap-2">
                  {canEdit ? (
                    <label className="flex-1 inline-flex items-center justify-center gap-2 h-9 px-3 rounded-lg border border-dashed border-cyan-500 bg-white text-cyan-800 text-xs font-semibold hover:bg-cyan-50 cursor-pointer">
                      <FileUp className="w-3.5 h-3.5" />
                      <span className="truncate">{cvFileName || 'Subir archivo (PDF, imagen o TXT máx. 350 KB)'}</span>
                      <input
                        type="file"
                        accept=".pdf,.txt,image/*"
                        onChange={(e) => void handleCvUpload(e.target.files?.[0] || null)}
                        className="hidden"
                      />
                    </label>
                  ) : (
                    <span className="flex-1 text-xs text-[#475569] truncate">
                      {cvFileName || 'Sin archivo adjunto'}
                    </span>
                  )}
                  {cvFileData && (
                    <a
                      href={cvFileData}
                      download={cvFileName || 'CV'}
                      className="h-9 px-3 rounded-lg bg-cyan-600 text-white text-xs font-semibold inline-flex items-center gap-1 hover:bg-cyan-700"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Descargar
                    </a>
                  )}
                </div>
                <div className="relative">
                  <Link2 className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    value={cvUrl}
                    disabled={!canEdit}
                    onChange={(e) => setCvUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="w-full h-9 pl-8 pr-3 rounded-lg border border-[#CBD5E1] bg-white text-sm disabled:bg-slate-50 disabled:text-slate-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Resumen / texto del CV</label>
                <textarea
                  rows={3}
                  value={cvNotes}
                  disabled={!canEdit}
                  onChange={(e) => setCvNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm disabled:bg-slate-50 disabled:text-slate-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Notas internas</label>
                <textarea
                  rows={2}
                  value={notes}
                  disabled={!canEdit}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm disabled:bg-slate-50 disabled:text-slate-600"
                />
              </div>

              {candidate.stageHistory && candidate.stageHistory.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[#E2E8F0]">
                  <p className="text-xs font-bold text-[#475569] uppercase tracking-wide">Historial de movimientos</p>
                  {candidate.stageHistory.map((h, i) => (
                    <div key={`${h.at}_${i}`} className="text-xs text-[#475569] flex items-center justify-between">
                      <span>{h.stageName} · <strong>{h.status}</strong></span>
                      <span className="font-mono text-[#64748B] tabular-nums">{formatDateTimeAR(h.at)}</span>
                    </div>
                  ))}
                </div>
              )}

              {profileError && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg">
                  {profileError}
                </p>
              )}

              {canEdit && (
                <div className="flex items-center justify-between pt-3 border-t border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={onDeleteCandidate}
                    className="h-9 px-3 rounded-lg text-rose-600 hover:bg-rose-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Eliminar candidato
                  </button>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="h-9 px-5 rounded-lg bg-[#0F4C5C] text-white text-sm font-semibold hover:bg-[#0B3A47] cursor-pointer disabled:opacity-60"
                  >
                    {savingProfile ? 'Guardando...' : 'Guardar Perfil'}
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
