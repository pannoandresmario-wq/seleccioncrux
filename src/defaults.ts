import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  CompanySettings,
  CompanyStageDefault,
  DEMO_PHONE_DISPLAY,
  DEMO_PHONE_PARTS,
  DEMO_USER_EMAIL,
  makeId,
  normalizeCompanyKey,
  normalizeEmail,
  slugifyStage,
  VacancyStage,
} from './types';

export const DEFAULT_STAGE_NAMES: CompanyStageDefault[] = [
  { id: 'stage_1ra_entrevista', name: '1ra entrevista', requiresSchedule: true },
  { id: 'stage_2da_entrevista', name: '2da entrevista', requiresSchedule: true },
  { id: 'stage_3ra_entrevista', name: '3ra entrevista', requiresSchedule: true },
  { id: 'stage_4ta_entrevista', name: '4ta entrevista', requiresSchedule: true },
  { id: 'stage_psicotecnico', name: 'Psicotécnico', requiresSchedule: true },
  { id: 'stage_preocupacional', name: 'Preocupacional', requiresSchedule: true },
  { id: 'stage_prueba_de_uniforme', name: 'Prueba de uniforme', requiresSchedule: true },
  { id: 'stage_ingreso', name: 'Ingreso', requiresSchedule: true },
];

export const DEFAULT_COMPANY_LOCATIONS = [
  'Hotel Central · Lobby Principal',
  'Oficina Central · Av. del Libertador 1240 (CABA)',
  'Clínica Laboral Palermo · Av. Santa Fe 3450',
  'Virtual · Google Meet',
];

export const DEFAULT_TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
  '17:30',
  '18:00',
];

export function buildDefaultCompanySettings(ownerId: string, ownerEmail: string, displayName: string): Omit<CompanySettings, 'updatedAt'> {
  return {
    ownerId,
    locations: [...DEFAULT_COMPANY_LOCATIONS],
    timeSlots: [...DEFAULT_TIME_SLOTS],
    defaultStages: DEFAULT_STAGE_NAMES.map((s) => ({ ...s })),
    interviewers: [
      {
        id: 'int_rrhh',
        name: displayName || 'Reclutamiento RRHH',
        role: 'Reclutador',
        email: normalizeEmail(ownerEmail),
      },
      {
        id: 'int_recepcion',
        name: 'Carla Gómez',
        role: 'Jefa de Recepción',
        email: normalizeEmail(ownerEmail),
      },
      {
        id: 'int_operaciones',
        name: 'Diego Morales',
        role: 'Gerente de Operaciones',
        email: normalizeEmail(ownerEmail),
      },
    ],
  };
}

export function buildDefaultStages(customDefaults?: CompanyStageDefault[]): VacancyStage[] {
  const source = customDefaults && customDefaults.length > 0 ? customDefaults : DEFAULT_STAGE_NAMES;
  return source.map((item, idx) => ({
    id: item.id || `stage_${slugifyStage(item.name)}`,
    name: item.name,
    order: idx,
    requiresSchedule: item.requiresSchedule,
    responsibleRoleId: '',
    responsibleName: '',
    responsibleEmail: '',
  }));
}

export interface DefaultTemplateBlueprint {
  name: string;
  stageKey: string;
  channelDefault: 'ambos' | 'whatsapp' | 'gmail';
  subject: string;
  body: string;
  teamBriefingBody: string;
  formFields: string[];
}

export const DEFAULT_GENERAL_TEMPLATES: DefaultTemplateBlueprint[] = [
  {
    name: 'Coordinación 1ra Entrevista',
    stageKey: '1ra_entrevista',
    channelDefault: 'ambos',
    subject: 'Coordinación de 1ra entrevista — {{vacante}}',
    body: 'Hola {{nombre}}, te contactamos por tu postulación a la vacante de {{vacante}}. Nos gustaría coordinar la {{etapa}} contigo.\n\nFecha propuesta: {{fecha}}\nHorario: {{hora}} hs\nLugar / modalidad: {{lugar}}\nContacto: {{entrevistador}}\n{{indicaciones}}\n\nPor favor respondemos con "CONFIRMO" o indícanos una alternativa.',
    teamBriefingBody:
      'Aviso interno de SeleccionCrux:\nYa se envió a {{nombre}} la información para agendar la {{etapa}} correspondiente a la vacante {{vacante}}.\n\nCanal utilizado: {{canal}}\nFecha / hora propuesta: {{fecha}} a las {{hora}} hs\nUbicación / modalidad: {{lugar}}\nResponsable de esta etapa: {{responsable_etapa}}\nIndicaciones: {{indicaciones}}\nCV registrado: {{link_cv}}\n\nEl estado del candidato pasó automáticamente a Contactado.',
    formFields: ['fecha', 'hora', 'lugar', 'entrevistador', 'indicaciones'],
  },
  {
    name: 'Coordinación 2da Entrevista',
    stageKey: '2da_entrevista',
    channelDefault: 'ambos',
    subject: 'Coordinación de 2da entrevista — {{vacante}}',
    body: 'Hola {{nombre}}, ¡gracias por avanzar en el proceso para {{vacante}}! Queremos coordinar tu {{etapa}}.\n\nFecha propuesta: {{fecha}}\nHorario: {{hora}} hs\nLugar / enlace: {{lugar}}\nEntrevistador/a: {{entrevistador}}\n{{indicaciones}}\n\nAguardamos tu confirmación para enviarte la invitación formal.',
    teamBriefingBody:
      'Aviso interno de SeleccionCrux:\nYa se envió a {{nombre}} la convocatoria para coordinar la {{etapa}} de la vacante {{vacante}}.\n\nCanal: {{canal}}\nPropuesta: {{fecha}} {{hora}} hs\nUbicación / enlace: {{lugar}}\nResponsable de etapa: {{responsable_etapa}}',
    formFields: ['fecha', 'hora', 'lugar', 'entrevistador', 'indicaciones'],
  },
  {
    name: 'Coordinación 3ra y 4ta Entrevista',
    stageKey: '3ra_entrevista',
    channelDefault: 'ambos',
    subject: 'Coordinación de {{etapa}} — {{vacante}}',
    body: 'Hola {{nombre}}, avanzamos con tu perfil para {{vacante}}. Te convocamos a tu {{etapa}}.\n\nFecha: {{fecha}}\nHorario: {{hora}} hs\nLugar / enlace: {{lugar}}\nEntrevistador/a: {{entrevistador}}\n{{indicaciones}}\n\nConfírmanos por favor tu disponibilidad.',
    teamBriefingBody:
      'Aviso interno de SeleccionCrux:\nSe envió a {{nombre}} la información para agendar la {{etapa}} de {{vacante}}.\n\nFecha / hora: {{fecha}} {{hora}} hs\nLugar: {{lugar}}\nResponsable: {{responsable_etapa}}',
    formFields: ['fecha', 'hora', 'lugar', 'entrevistador', 'indicaciones'],
  },
  {
    name: 'Turno Psicotécnico',
    stageKey: 'psicotecnico',
    channelDefault: 'ambos',
    subject: 'Evaluación psicotécnica — {{vacante}}',
    body: 'Hola {{nombre}}, avanzamos a la instancia de {{etapa}} para la vacante {{vacante}}.\n\nFecha: {{fecha}}\nHorario: {{hora}} hs\nLugar / modalidad: {{lugar}}\nResponsable: {{entrevistador}}\nIndicaciones importantes: {{indicaciones}}\n\nPor favor confírmanos tu recepción.',
    teamBriefingBody:
      'Aviso interno de SeleccionCrux:\nSe notificó a {{nombre}} para coordinar el examen {{etapa}} de la vacante {{vacante}}.\n\nCanal: {{canal}}\nFecha y hora: {{fecha}} {{hora}} hs\nUbicación: {{lugar}}\nResponsable de etapa: {{responsable_etapa}}\nIndicaciones: {{indicaciones}}',
    formFields: ['fecha', 'hora', 'lugar', 'entrevistador', 'indicaciones'],
  },
  {
    name: 'Turno Preocupacional',
    stageKey: 'preocupacional',
    channelDefault: 'ambos',
    subject: 'Turno examen preocupacional — {{vacante}}',
    body: 'Hola {{nombre}}, te enviamos los datos para realizar el examen {{etapa}} de la vacante {{vacante}}.\n\nFecha: {{fecha}}\nHorario: {{hora}} hs\nCentro médico: {{lugar}}\nIndicaciones: {{indicaciones}}\n\nPor favor confírmanos asistencia o avísanos si necesitas reprogramar.',
    teamBriefingBody:
      'Aviso interno de SeleccionCrux:\nYa se envió a {{nombre}} la información para su {{etapa}} (vacante {{vacante}}).\n\nCanal: {{canal}}\nFecha y hora: {{fecha}} {{hora}} hs\nClínica: {{lugar}}\nResponsable de etapa: {{responsable_etapa}}\nIndicaciones: {{indicaciones}}',
    formFields: ['fecha', 'hora', 'lugar', 'indicaciones'],
  },
  {
    name: 'Día de Prueba de Uniforme',
    stageKey: 'prueba_de_uniforme',
    channelDefault: 'ambos',
    subject: 'Coordinación prueba de uniforme — {{vacante}}',
    body: 'Hola {{nombre}}, ¡estamos muy cerca del ingreso para {{vacante}}! Te invitamos a la {{etapa}}.\n\nFecha: {{fecha}}\nHorario: {{hora}} hs\nLugar: {{lugar}}\nContacto: {{entrevistador}}\nIndicaciones: {{indicaciones}}\n\nPor favor confírmanos si puedes acercarte en ese horario.',
    teamBriefingBody:
      'Aviso interno de SeleccionCrux:\nYa se notificó a {{nombre}} sobre su {{etapa}} para la vacante {{vacante}}.\n\nCanal: {{canal}}\nFecha y hora: {{fecha}} {{hora}} hs\nUbicación: {{lugar}}\nResponsable de etapa: {{responsable_etapa}}',
    formFields: ['fecha', 'hora', 'lugar', 'entrevistador', 'indicaciones'],
  },
  {
    name: 'Confirmación de Ingreso',
    stageKey: 'ingreso',
    channelDefault: 'ambos',
    subject: '¡Bienvenido/a! Detalles de ingreso — {{vacante}}',
    body: 'Hola {{nombre}}, ¡bienvenido/a al equipo! Te compartimos la información de tu día de {{etapa}} para el puesto de {{vacante}}.\n\nFecha de inicio: {{fecha}}\nHorario: {{hora}} hs\nLugar de presentación: {{lugar}}\nTe recibirá: {{entrevistador}}\nDocumentación e indicaciones: {{indicaciones}}\n\nCualquier consulta estamos a disposición.',
    teamBriefingBody:
      'Aviso interno de SeleccionCrux:\nSe envió a {{nombre}} la información oficial de {{etapa}} para la vacante {{vacante}}.\n\nCanal: {{canal}}\nFecha de ingreso: {{fecha}} {{hora}} hs\nUbicación: {{lugar}}\nResponsable de etapa: {{responsable_etapa}}\nIndicaciones: {{indicaciones}}',
    formFields: ['fecha', 'hora', 'lugar', 'entrevistador', 'indicaciones'],
  },
  {
    name: 'Solicitud de referencias laborales',
    stageKey: 'referencias_laborales',
    channelDefault: 'gmail',
    subject: 'Solicitud de referencias laborales — {{nombre}} ({{vacante}})',
    body: 'Hola, nos comunicamos del equipo de selección en relación con la postulación de {{nombre}} para la vacante {{vacante}}.\n\nSegún su perfil, trabajó en {{empresa_referencia}} durante el período {{periodo_referencia}}.\n¿Podrían compartirnos brevemente su desempeño general, puntualidad, trabajo en equipo y si volverían a contratarlo/a?\n{{indicaciones}}\n\n¡Muchas gracias por su tiempo!',
    teamBriefingBody:
      'Aviso interno de SeleccionCrux:\nSe solicitó feedback de referencias laborales para {{nombre}} ({{vacante}}) a {{empresa_referencia}} ({{periodo_referencia}}).\nCanal: {{canal}}.',
    formFields: ['empresa_referencia', 'periodo_referencia', 'indicaciones'],
  },
  {
    name: 'Solicitud de contacto de referencias',
    stageKey: 'contacto_referencias',
    channelDefault: 'ambos',
    subject: 'Solicitud de contacto de referencias — {{nombre}} ({{vacante}})',
    body: 'Hola, estamos avanzando en la selección de {{nombre}} para la vacante {{vacante}} y necesitamos validar su experiencia en {{empresa_referencia}} ({{periodo_referencia}}).\n\n¿Podrían facilitarnos el teléfono o correo electrónico directo de RRHH o del supervisor/a de referencia?\n{{indicaciones}}\n\nMuchas gracias por la colaboración.',
    teamBriefingBody:
      'Aviso interno de SeleccionCrux:\nSe envió solicitud de contacto directo de referencia para {{nombre}} ({{vacante}}) vinculada a {{empresa_referencia}}.\nCanal: {{canal}}.',
    formFields: ['empresa_referencia', 'periodo_referencia', 'indicaciones'],
  },
  {
    name: 'Recordatorio de Cita Confirmada',
    stageKey: 'todas',
    channelDefault: 'whatsapp',
    subject: 'Confirmación de {{etapa}} — {{vacante}}',
    body: 'Hola {{nombre}}, te confirmamos tu {{etapa}} para la vacante {{vacante}}.\n\nDía: {{fecha}}\nHora: {{hora}} hs\nLugar / enlace: {{lugar}}\nTe recibirá: {{entrevistador}}\n{{indicaciones}}\n\n¡Te esperamos!',
    teamBriefingBody:
      'Aviso interno de SeleccionCrux:\nQuedó confirmada y agendada la {{etapa}} de {{nombre}} para {{vacante}}.\n\nFecha: {{fecha}}\nHora: {{hora}} hs\nUbicación: {{lugar}}\nResponsable de esta etapa: {{responsable_etapa}}',
    formFields: ['fecha', 'hora', 'lugar', 'entrevistador', 'indicaciones'],
  },
];

export async function createGeneralDefaultTemplates(ownerId: string, ownerEmail: string, isDemo = false): Promise<void> {
  const email = normalizeEmail(ownerEmail);
  const batch = writeBatch(db);
  for (const tpl of DEFAULT_GENERAL_TEMPLATES) {
    const id = makeId('tpl');
    batch.set(doc(db, 'templates', id), {
      ownerId,
      memberEmails: [email],
      scope: 'general',
      vacancyId: '',
      baseTemplateId: '',
      name: tpl.name,
      stageKey: tpl.stageKey,
      channelDefault: tpl.channelDefault,
      subject: tpl.subject,
      body: tpl.body,
      teamBriefingBody: tpl.teamBriefingBody,
      formFields: tpl.formFields,
      isDemo,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'templates');
  }
}

export function isDemoAccount(email?: string | null): boolean {
  return normalizeEmail(email || '') === DEMO_USER_EMAIL;
}

/** Deletes all demo documents belonging strictly to the signed-in demo owner */
export async function deleteDemoDataForOwner(ownerId: string, ownerEmail: string): Promise<void> {
  if (!isDemoAccount(ownerEmail)) return;
  const email = normalizeEmail(ownerEmail);

  const deleteMatching = async (collName: string, extraField: 'ownerId' | 'targetOwnerId' = 'ownerId') => {
    const snap = await getDocs(query(collection(db, collName), where(extraField, '==', ownerId)));
    const docsToDelete = snap.docs.filter((d) => d.data().isDemo === true);
    if (docsToDelete.length === 0) return;
    const batch = writeBatch(db);
    docsToDelete.forEach((d) => batch.delete(d.ref));
    await batch.commit();

    // Also mirror-delete publicVacancies if deleting vacancies
    if (collName === 'vacancies') {
      const pubBatch = writeBatch(db);
      docsToDelete.forEach((d) => pubBatch.delete(doc(db, 'publicVacancies', d.id)));
      await pubBatch.commit();
    }
  };

  try {
    await deleteMatching('candidates');
    await deleteMatching('vacancies');
    await deleteMatching('referenceCompanies');
    await deleteMatching('templates');
    // Reset empty general templates if desired? We leave user non-demo templates intact.
    void email;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'demo_cleanup');
  }
}

/** Seeds comprehensive demo data EXCLUSIVELY for pannoandresmario@gmail.com */
export async function seedDemoDataForOwner(params: {
  ownerId: string;
  ownerEmail: string;
  displayName: string;
  resetExisting?: boolean;
}): Promise<string> {
  if (!isDemoAccount(params.ownerEmail)) {
    throw new Error('Los datos de demostración solo están habilitados para la cuenta de prueba autorizada.');
  }

  const email = normalizeEmail(params.ownerEmail);
  if (params.resetExisting) {
    await deleteDemoDataForOwner(params.ownerId, email);
  }

  const batch = writeBatch(db);
  const nowIso = new Date().toISOString();

  // 1) Company settings
  batch.set(
    doc(db, 'companySettings', params.ownerId),
    {
      ...buildDefaultCompanySettings(params.ownerId, email, params.displayName || 'Andrés Panno'),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  // 2) Reference companies (intentionally includes "Mc Donald" and "Mac Donals" to test company merging!)
  const refMcId = makeId('refco');
  const refMacId = makeId('refco');
  const refHotelId = makeId('refco');

  batch.set(doc(db, 'referenceCompanies', refMcId), {
    ownerId: params.ownerId,
    memberEmails: [email],
    name: 'Mc Donald',
    normalizedKey: normalizeCompanyKey('Mc Donald'),
    aliases: [],
    contacts: [
      {
        id: makeId('cnt'),
        name: 'Luciana Pereyra',
        sector: 'RRHH Sucursal Palermo',
        email: 'rrhh.palermo@ejemplo-ar.com',
        phone: DEMO_PHONE_DISPLAY,
        source: 'manual',
      },
    ],
    isDemo: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'referenceCompanies', refMacId), {
    ownerId: params.ownerId,
    memberEmails: [email],
    name: 'Mac Donals',
    normalizedKey: normalizeCompanyKey('Mac Donals'),
    aliases: [],
    contacts: [
      {
        id: makeId('cnt'),
        name: 'Federico Sosa',
        sector: 'Supervisor de Turno',
        email: 'supervision@ejemplo-ar.com',
        phone: DEMO_PHONE_DISPLAY,
        source: 'manual',
      },
    ],
    isDemo: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'referenceCompanies', refHotelId), {
    ownerId: params.ownerId,
    memberEmails: [email],
    name: 'Hotel Alvear Plaza',
    normalizedKey: normalizeCompanyKey('Hotel Alvear Plaza'),
    aliases: [],
    contacts: [
      {
        id: makeId('cnt'),
        name: 'Mariana Duarte',
        sector: 'Jefatura de Recepción',
        email: 'recepcion.rrhh@ejemplo-ar.com',
        phone: DEMO_PHONE_DISPLAY,
        source: 'manual',
      },
      {
        id: makeId('cnt'),
        name: 'Área de Personal',
        sector: 'Legajos y Referencias',
        email: 'personal@ejemplo-ar.com',
        phone: DEMO_PHONE_DISPLAY,
        source: 'web',
      },
    ],
    isDemo: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 3) Templates (general + reference templates)
  for (const tpl of DEFAULT_GENERAL_TEMPLATES) {
    batch.set(doc(db, 'templates', makeId('tpl')), {
      ownerId: params.ownerId,
      memberEmails: [email],
      scope: 'general',
      vacancyId: '',
      baseTemplateId: '',
      name: tpl.name,
      stageKey: tpl.stageKey,
      channelDefault: tpl.channelDefault,
      subject: tpl.subject,
      body: tpl.body,
      teamBriefingBody: tpl.teamBriefingBody,
      formFields: tpl.formFields,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 4) Vacancies (Activa, Suspendida, Cerrada) + mirror publicVacancies
  const vacBellboyId = makeId('vac');
  const vacRecepId = makeId('vac');
  const vacCajeroId = makeId('vac');
  const vacBaristaId = makeId('vac');

  const roleRecruiterId = makeId('role');
  const roleManagerId = makeId('role');

  const makeStakeholders = (managerName: string) => [
    {
      id: roleRecruiterId,
      name: params.displayName || 'Reclutamiento',
      role: 'Reclutador',
      email,
      notifyAll: true,
      stageIds: [],
    },
    {
      id: roleManagerId,
      name: managerName,
      role: 'Jefe de área',
      email,
      notifyAll: false,
      stageIds: ['stage_1ra_entrevista', 'stage_2da_entrevista', 'stage_prueba_de_uniforme', 'stage_ingreso'],
    },
  ];

  const makeStages = (managerName: string) =>
    buildDefaultStages().map((st) => ({
      ...st,
      responsibleRoleId: st.id === 'stage_1ra_entrevista' || st.id === 'stage_prueba_de_uniforme' ? roleManagerId : roleRecruiterId,
      responsibleName: st.id === 'stage_1ra_entrevista' || st.id === 'stage_prueba_de_uniforme' ? managerName : params.displayName || 'Reclutamiento',
      responsibleEmail: email,
    }));

  const demoVacancies = [
    {
      id: vacBellboyId,
      title: 'Bellboy',
      department: 'Hospitalidad y Recepción',
      location: 'Hotel Central · Lobby Principal',
      locations: ['Hotel Central · Lobby Principal', 'Virtual · Google Meet'],
      description: 'Bienvenida a huéspedes, asistencia con equipaje, coordinación con recepción y apoyo en traslados.',
      requirements: 'Experiencia mínima 1 año en hotelería o atención al cliente. Inglés intermedio/avanzado. Disponibilidad para turnos rotativos y fines de semana. Excelente trato cordial y presencia.',
      status: 'activa' as const,
      manager: 'Carla Gómez',
    },
    {
      id: vacRecepId,
      title: 'Recepcionista Bilingüe',
      department: 'Front Desk',
      location: 'Oficina Central · Av. del Libertador 1240 (CABA)',
      locations: ['Oficina Central · Av. del Libertador 1240 (CABA)', 'Hotel Central · Lobby Principal', 'Virtual · Google Meet'],
      description: 'Gestión de check-in/check-out, reservas corporativas y atención telefónica en español e inglés.',
      requirements: 'Inglés avanzado excluyente (escrito y oral). Manejo de sistemas PMS hoteleros u Opera. 2 años en recepción o atención corporativa. Orientación al detalle.',
      status: 'activa' as const,
      manager: 'Diego Morales',
    },
    {
      id: vacCajeroId,
      title: 'Cajero/a Polivalente',
      department: 'Operaciones Retail',
      location: 'Oficina Central · Av. del Libertador 1240 (CABA)',
      locations: ['Oficina Central · Av. del Libertador 1240 (CABA)'],
      description: 'Operación de caja, arqueo diario y asistencia en salón.',
      requirements: 'Secundario completo. Experiencia previa en manejo de caja y posnet. Disponibilidad horaria part-time.',
      status: 'suspendida' as const,
      manager: 'Diego Morales',
    },
    {
      id: vacBaristaId,
      title: 'Barista Senior',
      department: 'Alimentos y Bebidas',
      location: 'Hotel Central · Lobby Principal',
      locations: ['Hotel Central · Lobby Principal'],
      description: 'Preparación de café de especialidad y atención de barra.',
      requirements: 'Curso de barista profesional y 3 años de experiencia en cafetería de especialidad.',
      status: 'cerrada' as const,
      manager: 'Carla Gómez',
    },
  ];

  for (const v of demoVacancies) {
    batch.set(doc(db, 'vacancies', v.id), {
      ownerId: params.ownerId,
      ownerEmail: email,
      title: v.title,
      department: v.department,
      location: v.location,
      locations: v.locations,
      description: v.description,
      requirements: v.requirements,
      status: v.status,
      whatsappMode: 'wa_me',
      memberEmails: [email],
      stakeholders: makeStakeholders(v.manager),
      stages: makeStages(v.manager),
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'publicVacancies', v.id), {
      ownerId: params.ownerId,
      title: v.title,
      department: v.department,
      location: v.location,
      description: v.description,
      requirements: v.requirements,
      status: v.status,
      updatedAt: serverTimestamp(),
    });
  }

  // 5) Candidates (ALL phone numbers = +54 11 70633710, varied Fit Scores 1-10, references incl. Mc Donald & Mac Donals)
  const twoDaysAhead = new Date(Date.now() + 86_400_000 * 2).toISOString().slice(0, 10);
  const fourDaysAhead = new Date(Date.now() + 86_400_000 * 4).toISOString().slice(0, 10);

  const demoCandidates = [
    {
      vacancyId: vacBellboyId,
      vacancyTitle: 'Bellboy',
      firstName: 'Juan',
      lastName: 'Pérez',
      cuil: '20-38451290-4',
      email: 'juan.perez@ejemplo.com',
      cvUrl: 'https://drive.google.com',
      cvNotes: '3 años en Hotel Alvear Plaza como botones. Inglés intermedio-avanzado. Disponibilidad full-time y turnos rotativos.',
      notes: 'Muy interesado en el turno noche o rotativo.',
      stageId: 'stage_1ra_entrevista',
      stageName: '1ra entrevista',
      status: 'nuevo',
      fitScore: 9,
      fitSummary: 'Excelente ajuste: experiencia directa en hotelería 5 estrellas e inglés.',
      fitStrengths: ['Experiencia comprobable en hotelería', 'Inglés intermedio-avanzado', 'Disponibilidad rotativa'],
      fitGaps: ['Validar disponibilidad fines de semana largos'],
      strengthsSummary: 'Vocación de servicio, experiencia en recepción',
      ratingAvg: 4.5,
      ratingCount: 1,
      references: [
        {
          id: makeId('ref'),
          companyName: 'Hotel Alvear Plaza',
          period: '03/2023 - 10/2026',
          contacts: [
            {
              id: makeId('cnt'),
              name: 'Mariana Duarte',
              sector: 'Jefatura de Recepción',
              email: 'recepcion.rrhh@ejemplo-ar.com',
              phone: DEMO_PHONE_DISPLAY,
              source: 'manual',
            },
          ],
          notes: 'Pendiente validar desempeño en temporada alta.',
        },
      ],
    },
    {
      vacancyId: vacBellboyId,
      vacancyTitle: 'Bellboy',
      firstName: 'Lucía',
      lastName: 'Fernández',
      cuil: '27-40123987-1',
      email: 'lucia.fernandez@ejemplo.com',
      cvUrl: 'https://drive.google.com',
      cvNotes: 'Bilingüe español/inglés. 2 años de atención al cliente en Mc Donald Palermo.',
      notes: 'Confirmó disponibilidad para entrevista presencial.',
      stageId: 'stage_2da_entrevista',
      stageName: '2da entrevista',
      status: 'agendado',
      scheduledDate: twoDaysAhead,
      scheduledTime: '11:00',
      scheduledDurationMin: 30,
      scheduledLocation: 'Hotel Central · Lobby Principal',
      scheduledResponsible: 'Carla Gómez',
      fitScore: 8,
      fitSummary: 'Gran orientación al cliente e inglés fluido.',
      fitStrengths: ['Bilingüe', 'Trabajo bajo presión', 'Puntualidad'],
      fitGaps: ['Sin experiencia previa específica en valijería'],
      strengthsSummary: 'Trato cordial, inglés fluido, puntualidad',
      ratingAvg: 4.8,
      ratingCount: 1,
      references: [
        {
          id: makeId('ref'),
          companyName: 'Mc Donald',
          period: '01/2023 - 08/2026',
          contacts: [
            {
              id: makeId('cnt'),
              name: 'Luciana Pereyra',
              sector: 'RRHH Sucursal Palermo',
              email: 'rrhh.palermo@ejemplo-ar.com',
              phone: DEMO_PHONE_DISPLAY,
              source: 'manual',
            },
          ],
          notes: 'Referencia excelente sobre trato con clientes.',
        },
      ],
    },
    {
      vacancyId: vacBellboyId,
      vacancyTitle: 'Bellboy',
      firstName: 'Tomás',
      lastName: 'Ríos',
      cuil: '20-41998231-3',
      email: 'tomas.rios@ejemplo.com',
      cvUrl: '',
      cvNotes: 'Experiencia en gastronomía rápida en Mac Donals (atención en salón). Inglés básico.',
      notes: 'Se le envió propuesta de horario por WhatsApp.',
      stageId: 'stage_psicotecnico',
      stageName: 'Psicotécnico',
      status: 'contactado',
      fitScore: 6,
      fitSummary: 'Buena base en atención al público, inglés por debajo de lo ideal.',
      fitStrengths: ['Experiencia en atención rápida', 'Buena actitud'],
      fitGaps: ['Inglés básico'],
      strengthsSummary: 'Proactivo y amable',
      ratingAvg: 3.5,
      ratingCount: 1,
      references: [
        {
          id: makeId('ref'),
          companyName: 'Mac Donals',
          period: '06/2024 - 11/2026',
          contacts: [
            {
              id: makeId('cnt'),
              name: 'Federico Sosa',
              sector: 'Supervisor de Turno',
              email: 'supervision@ejemplo-ar.com',
              phone: DEMO_PHONE_DISPLAY,
              source: 'manual',
            },
          ],
        },
      ],
    },
    {
      vacancyId: vacBellboyId,
      vacancyTitle: 'Bellboy',
      firstName: 'Martín',
      lastName: 'Acosta',
      cuil: '20-35881204-8',
      email: 'martin.acosta@ejemplo.com',
      cvUrl: '',
      cvNotes: 'Experiencia administrativa en depósito. No maneja inglés.',
      notes: 'Solo puede trabajar turno mañana fijo.',
      stageId: 'stage_1ra_entrevista',
      stageName: '1ra entrevista',
      status: 'rechazado',
      fitScore: 2,
      fitSummary: 'Bajo ajuste: sin inglés ni disponibilidad para turnos rotativos.',
      fitStrengths: ['Estabilidad laboral previa'],
      fitGaps: ['Sin inglés', 'Sin experiencia en atención', 'Restricción horaria'],
      strengthsSummary: 'Buena presencia y puntualidad',
      lastRejectionCategory: 'Disponibilidad horaria',
      lastRejectionReason: 'No cuenta con disponibilidad para turnos rotativos ni fines de semana.',
      ratingAvg: 2,
      ratingCount: 1,
      references: [],
    },
    {
      vacancyId: vacRecepId,
      vacancyTitle: 'Recepcionista Bilingüe',
      firstName: 'Sofía',
      lastName: 'Méndez',
      cuil: '27-39224150-6',
      email: 'sofia.mendez@ejemplo.com',
      cvUrl: 'https://drive.google.com',
      cvNotes: 'Traductora de inglés. 3 años manejando Opera PMS en hotelería boutique.',
      notes: 'Excelente entrevista inicial.',
      stageId: 'stage_preocupacional',
      stageName: 'Preocupacional',
      status: 'en_evaluacion',
      scheduledDate: fourDaysAhead,
      scheduledTime: '09:30',
      scheduledDurationMin: 45,
      scheduledLocation: 'Clínica Laboral Palermo · Av. Santa Fe 3450',
      scheduledResponsible: 'Diego Morales',
      fitScore: 10,
      fitSummary: 'Perfil ideal: inglés avanzado y dominio comprobado de Opera PMS.',
      fitStrengths: ['Opera PMS', 'Inglés C1', '3 años en hotelería'],
      fitGaps: [],
      strengthsSummary: 'Perfil sobresaliente, comunicación impecable',
      ratingAvg: 5,
      ratingCount: 2,
      references: [
        {
          id: makeId('ref'),
          companyName: 'Hotel Alvear Plaza',
          period: '05/2023 - 11/2026',
          contacts: [
            {
              id: makeId('cnt'),
              name: 'Mariana Duarte',
              sector: 'Jefatura de Recepción',
              email: 'recepcion.rrhh@ejemplo-ar.com',
              phone: DEMO_PHONE_DISPLAY,
              source: 'manual',
            },
          ],
        },
      ],
    },
    {
      vacancyId: vacRecepId,
      vacancyTitle: 'Recepcionista Bilingüe',
      firstName: 'Nicolás',
      lastName: 'Vega',
      cuil: '20-40551982-9',
      email: 'nicolas.vega@ejemplo.com',
      cvUrl: '',
      cvNotes: 'Estudios en turismo, inglés intermedio, poca experiencia en recepción.',
      notes: 'En lista para coordinar 1ra entrevista.',
      stageId: 'stage_1ra_entrevista',
      stageName: '1ra entrevista',
      status: 'nuevo',
      fitScore: 5,
      fitSummary: 'Ajuste medio: buena formación académica pero falta dominio avanzado de inglés.',
      fitStrengths: ['Carrera en Turismo'],
      fitGaps: ['Experiencia breve', 'Inglés intermedio'],
      strengthsSummary: 'Interés genuino por la hotelería',
      ratingAvg: 0,
      ratingCount: 0,
      references: [],
    },
    {
      vacancyId: vacBaristaId,
      vacancyTitle: 'Barista Senior',
      firstName: 'Camila',
      lastName: 'Herrera',
      cuil: '27-37660124-2',
      email: 'camila.herrera@ejemplo.com',
      cvUrl: 'https://drive.google.com',
      cvNotes: 'Barista certificada SCA con 4 años en café de especialidad.',
      notes: 'Ingresó el mes pasado con excelente desempeño.',
      stageId: 'stage_ingreso',
      stageName: 'Ingreso',
      status: 'contratado',
      fitScore: 9,
      fitSummary: 'Ajuste excelente para la posición.',
      fitStrengths: ['Certificación SCA', '4 años experiencia'],
      fitGaps: [],
      strengthsSummary: 'Liderazgo en barra y arte latte',
      ratingAvg: 5,
      ratingCount: 1,
      hiredAtIso: nowIso,
      references: [],
    },
  ];

  for (const c of demoCandidates) {
    const cid = makeId('cand');
    batch.set(doc(db, 'candidates', cid), {
      vacancyId: c.vacancyId,
      vacancyTitle: c.vacancyTitle,
      ownerId: params.ownerId,
      memberEmails: [email],
      firstName: c.firstName,
      lastName: c.lastName,
      fullName: `${c.firstName} ${c.lastName}`,
      cuil: c.cuil,
      email: c.email,
      phoneCountry: DEMO_PHONE_PARTS.phoneCountry,
      phoneArea: DEMO_PHONE_PARTS.phoneArea,
      phoneNumber: DEMO_PHONE_PARTS.phoneNumber,
      phone: DEMO_PHONE_DISPLAY,
      cvUrl: c.cvUrl,
      cvFileName: '',
      cvFileType: '',
      cvFileData: '',
      cvNotes: c.cvNotes,
      notes: c.notes,
      stageId: c.stageId,
      stageName: c.stageName,
      status: c.status,
      scheduledDate: c.scheduledDate || '',
      scheduledTime: c.scheduledTime || '',
      scheduledDurationMin: c.scheduledDurationMin || 30,
      scheduledLocation: c.scheduledLocation || '',
      scheduledResponsible: c.scheduledResponsible || '',
      calendarEventId: '',
      calendarEventLink: '',
      fitScore: c.fitScore,
      fitSummary: c.fitSummary,
      fitStrengths: c.fitStrengths,
      fitGaps: c.fitGaps,
      ratingAvg: c.ratingAvg,
      ratingCount: c.ratingCount,
      strengthsSummary: c.strengthsSummary,
      lastRejectionCategory: c.lastRejectionCategory || '',
      lastRejectionReason: c.lastRejectionReason || '',
      references: c.references,
      stageHistory: [{ stageId: c.stageId, stageName: c.stageName, status: c.status, at: nowIso }],
      lastMovementAt: serverTimestamp(),
      hiredAtIso: c.hiredAtIso || '',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return vacBellboyId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'demo_seed');
  }
}
