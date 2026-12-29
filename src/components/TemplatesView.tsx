import React, { useMemo, useRef, useState } from 'react';
import { Copy, Edit3, Plus, Trash2, X } from 'lucide-react';
import {
  FORM_FIELD_CATALOG,
  MessageTemplate,
  renderTemplate,
  slugifyStage,
  TEMPLATE_VARIABLES,
  TemplateChannelDefault,
  TemplateScope,
  Vacancy,
} from '../types';
import { ConfirmModal } from './ConfirmModal';

interface TemplatesViewProps {
  templates: MessageTemplate[];
  vacancies: Vacancy[];
  canEdit: boolean;
  defaultVacancyId?: string;
  onSaveTemplate: (data: {
    id?: string;
    scope: TemplateScope;
    vacancyId: string;
    baseTemplateId: string;
    name: string;
    stageKey: string;
    channelDefault: TemplateChannelDefault;
    subject: string;
    body: string;
    teamBriefingBody: string;
    formFields: string[];
  }) => Promise<void>;
  onDeleteTemplate: (templateId: string) => Promise<void>;
  onLoadDefaultTemplates: () => Promise<void>;
}

const SAMPLE_VALUES: Record<string, string> = {
  '{{nombre}}': 'Juan Pérez',
  '{{vacante}}': 'Bellboy',
  '{{etapa}}': '1ra entrevista',
  '{{fecha}}': '28/12/2026',
  '{{hora}}': '14:30',
  '{{lugar}}': 'Hotel Central, Lobby Principal',
  '{{entrevistador}}': 'Carla Gómez',
  '{{responsable_etapa}}': 'Jefatura de Recepción',
  '{{empresa_referencia}}': 'Mc Donald',
  '{{periodo_referencia}}': '03/2023 - 10/2026',
  '{{indicaciones}}': 'Traer DNI y CV impreso.',
  '{{link_cv}}': 'https://drive.google.com/...',
  '{{canal}}': 'WhatsApp y Gmail',
};

export function TemplatesView({
  templates,
  vacancies,
  canEdit,
  defaultVacancyId,
  onSaveTemplate,
  onDeleteTemplate,
  onLoadDefaultTemplates,
}: TemplatesViewProps) {
  const [scopeTab, setScopeTab] = useState<TemplateScope>(defaultVacancyId ? 'vacancy' : 'general');
  const [selectedVacancyId, setSelectedVacancyId] = useState<string>(
    defaultVacancyId || vacancies[0]?.id || ''
  );

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [scope, setScope] = useState<TemplateScope>('general');
  const [vacancyId, setVacancyId] = useState('');
  const [baseTemplateId, setBaseTemplateId] = useState('');
  const [name, setName] = useState('');
  const [stageKey, setStageKey] = useState('todas');
  const [channelDefault, setChannelDefault] = useState<TemplateChannelDefault>('ambos');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [teamBriefingBody, setTeamBriefingBody] = useState('');
  const [formFields, setFormFields] = useState<string[]>(['fecha', 'hora', 'lugar', 'entrevistador', 'indicaciones']);
  const [activeField, setActiveField] = useState<'subject' | 'body' | 'team'>('body');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MessageTemplate | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [loadingDefaults, setLoadingDefaults] = useState(false);

  const subjectRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const teamRef = useRef<HTMLTextAreaElement>(null);

  const generalTemplates = useMemo(
    () => templates.filter((t) => t.scope === 'general'),
    [templates]
  );

  const vacancyTemplates = useMemo(
    () =>
      templates.filter(
        (t) => t.scope === 'vacancy' && (!selectedVacancyId || t.vacancyId === selectedVacancyId)
      ),
    [templates, selectedVacancyId]
  );

  const allStageOptions = useMemo(() => {
    const map = new Map<string, string>();
    map.set('todas', 'Todas las etapas');
    const defaults = [
      '1ra entrevista',
      '2da entrevista',
      '3ra entrevista',
      '4ta entrevista',
      'Psicotécnico',
      'Preocupacional',
      'Prueba de uniforme',
      'Ingreso',
    ];
    defaults.forEach((n) => map.set(slugifyStage(n), n));
    map.set('referencias_laborales', 'Solicitud de referencias laborales');
    map.set('contacto_referencias', 'Solicitud de contacto de referencias');
    vacancies.forEach((v) =>
      v.stages.forEach((s) => map.set(slugifyStage(s.name), s.name))
    );
    return Array.from(map.entries()).map(([key, label]) => ({ key, label }));
  }, [vacancies]);

  const openNew = (targetScope: TemplateScope) => {
    setEditingId(undefined);
    setScope(targetScope);
    setVacancyId(targetScope === 'vacancy' ? selectedVacancyId || vacancies[0]?.id || '' : '');
    setBaseTemplateId('');
    setName('');
    setStageKey('1ra_entrevista');
    setChannelDefault('ambos');
    setSubject('Coordinación de {{etapa}} — {{vacante}}');
    setBody(
      'Hola {{nombre}}, te contactamos por la vacante {{vacante}} para coordinar tu {{etapa}}.\n\nFecha: {{fecha}}\nHorario: {{hora}}\nLugar: {{lugar}}\n{{indicaciones}}'
    );
    setTeamBriefingBody(
      'Aviso interno de SeleccionCrux:\nYa se envió a {{nombre}} la información para {{etapa}} ({{vacante}}).\n\nCanal: {{canal}}\nFecha y hora: {{fecha}} {{hora}}\nUbicación: {{lugar}}\nResponsable de etapa: {{responsable_etapa}}'
    );
    setFormFields(['fecha', 'hora', 'lugar', 'entrevistador', 'indicaciones']);
    setError(null);
    setEditorOpen(true);
  };

  const openEdit = (t: MessageTemplate) => {
    setEditingId(t.id);
    setScope(t.scope);
    setVacancyId(t.vacancyId || '');
    setBaseTemplateId(t.baseTemplateId || '');
    setName(t.name);
    setStageKey(t.stageKey);
    setChannelDefault(t.channelDefault);
    setSubject(t.subject || '');
    setBody(t.body);
    setTeamBriefingBody(t.teamBriefingBody || '');
    setFormFields(t.formFields || ['fecha', 'hora', 'lugar', 'entrevistador', 'indicaciones']);
    setError(null);
    setEditorOpen(true);
  };

  const customizeForVacancy = (base: MessageTemplate) => {
    const targetVacId = selectedVacancyId || vacancies[0]?.id || '';
    if (!targetVacId) return;
    setEditingId(undefined);
    setScope('vacancy');
    setVacancyId(targetVacId);
    setBaseTemplateId(base.id);
    setName(base.name);
    setStageKey(base.stageKey);
    setChannelDefault(base.channelDefault);
    setSubject(base.subject || '');
    setBody(base.body);
    setTeamBriefingBody(base.teamBriefingBody || '');
    setFormFields(base.formFields || ['fecha', 'hora', 'lugar', 'entrevistador', 'indicaciones']);
    setError(null);
    setEditorOpen(true);
  };

  const insertVariable = (token: string) => {
    if (activeField === 'subject') {
      const el = subjectRef.current;
      const start = el?.selectionStart ?? subject.length;
      const end = el?.selectionEnd ?? subject.length;
      setSubject(subject.slice(0, start) + token + subject.slice(end));
    } else if (activeField === 'team') {
      const el = teamRef.current;
      const start = el?.selectionStart ?? teamBriefingBody.length;
      const end = el?.selectionEnd ?? teamBriefingBody.length;
      setTeamBriefingBody(teamBriefingBody.slice(0, start) + token + teamBriefingBody.slice(end));
    } else {
      const el = bodyRef.current;
      const start = el?.selectionStart ?? body.length;
      const end = el?.selectionEnd ?? body.length;
      setBody(body.slice(0, start) + token + body.slice(end));
    }
  };

  const toggleFormField = (key: string) => {
    setFormFields((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Ingresa un nombre para la plantilla.');
      return;
    }
    if (!body.trim()) {
      setError('El mensaje para el candidato no puede estar vacío.');
      return;
    }
    if (scope === 'vacancy' && !vacancyId) {
      setError('Selecciona a qué vacante aplica esta plantilla específica.');
      return;
    }
    setSaving(true);
    try {
      await onSaveTemplate({
        id: editingId,
        scope,
        vacancyId: scope === 'vacancy' ? vacancyId : '',
        baseTemplateId,
        name: name.trim(),
        stageKey,
        channelDefault,
        subject: subject.trim(),
        body: body.trim(),
        teamBriefingBody: teamBriefingBody.trim(),
        formFields,
      });
      setEditorOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la plantilla.');
    } finally {
      setSaving(false);
    }
  };

  const handleLoadDefaults = async () => {
    setLoadingDefaults(true);
    try {
      await onLoadDefaultTemplates();
    } finally {
      setLoadingDefaults(false);
    }
  };

  const previewVacancyTitle =
    scope === 'vacancy'
      ? vacancies.find((v) => v.id === vacancyId)?.title || 'Bellboy'
      : 'Bellboy';
  const previewValues = { ...SAMPLE_VALUES, '{{vacante}}': previewVacancyTitle };

  const visibleList = scopeTab === 'general' ? generalTemplates : vacancyTemplates;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#0F172A]">
            Plantillas dinámicas de comunicación
          </h2>
          <p className="text-xs text-[#475569] mt-0.5">
            Edita las plantillas generales con variables como {'{{vacante}}'} o {'{{nombre}}'}, y crea versiones específicas para cada búsqueda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-md">
            <button
              type="button"
              onClick={() => setScopeTab('general')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                scopeTab === 'general'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Generales ({generalTemplates.length})
            </button>
            <button
              type="button"
              onClick={() => setScopeTab('vacancy')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                scopeTab === 'vacancy'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Por vacante
            </button>
          </div>

          {scopeTab === 'vacancy' && vacancies.length > 0 && (
            <select
              value={selectedVacancyId}
              onChange={(e) => setSelectedVacancyId(e.target.value)}
              className="h-9 px-3 text-xs bg-white border border-[#CBD5E1] rounded-md outline-none focus:border-[#0F4C5C]"
            >
              {vacancies.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.title}
                </option>
              ))}
            </select>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={() => openNew(scopeTab)}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 text-xs font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Nueva plantilla
            </button>
          )}
        </div>
      </div>

      {visibleList.length === 0 ? (
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-12 text-center space-y-3">
          <p className="text-sm font-medium text-[#0F172A]">
            {scopeTab === 'general'
              ? 'No tienes plantillas generales todavía.'
              : 'Esta vacante aún no tiene plantillas personalizadas.'}
          </p>
          <p className="text-xs text-[#64748B] max-w-md mx-auto">
            {scopeTab === 'general'
              ? 'Puedes cargar el paquete sugerido para entrevistas, psicotécnico, preocupacional, prueba de uniforme e ingreso.'
              : 'Mientras no personalices una plantilla para esta vacante, se usarán automáticamente las plantillas generales.'}
          </p>
          {canEdit && (
            <div className="flex items-center justify-center gap-3 pt-2">
              {scopeTab === 'general' && (
                <button
                  type="button"
                  onClick={handleLoadDefaults}
                  disabled={loadingDefaults}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {loadingDefaults ? 'Cargando...' : 'Cargar plantillas base'}
                </button>
              )}
              <button
                type="button"
                onClick={() => openNew(scopeTab)}
                className="px-4 py-2 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F1F5F9] cursor-pointer whitespace-nowrap shrink-0"
              >
                Crear manualmente
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleList.map((tpl) => {
            const stageLabel =
              allStageOptions.find((s) => s.key === tpl.stageKey)?.label || tpl.stageKey;
            const vacTitle = tpl.vacancyId
              ? vacancies.find((v) => v.id === tpl.vacancyId)?.title || 'Vacante'
              : 'Todas las vacantes';

            return (
              <article
                key={tpl.id}
                className="bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#0F172A]">{tpl.name}</h3>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        {tpl.scope === 'general' ? 'General' : vacTitle}{' '}
                        <span aria-hidden="true">·</span> {stageLabel}{' '}
                        <span aria-hidden="true">·</span> Canal: {tpl.channelDefault}
                      </p>
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(tpl)}
                          className="p-1.5 text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded cursor-pointer"
                          title="Editar plantilla"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(tpl)}
                          className="p-1.5 text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] rounded cursor-pointer"
                          title="Eliminar plantilla"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  {tpl.subject && (
                    <p className="text-xs text-[#334155]">
                      <span className="font-medium text-[#0F172A]">Asunto:</span> {tpl.subject}
                    </p>
                  )}

                  <p className="text-xs text-[#475569] whitespace-pre-line line-clamp-4 bg-[#F8FAFC] border border-[#F1F5F9] rounded p-3">
                    {tpl.body}
                  </p>
                </div>

                {canEdit && tpl.scope === 'general' && vacancies.length > 0 && (
                  <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => customizeForVacancy(tpl)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F4C5C] hover:underline cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Personalizar para una vacante
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Template Editor Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-[60] bg-[#0F172A]/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E2E8F0] rounded-lg w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0]">
              <h2 className="text-base font-semibold text-[#0F172A]">
                {editingId ? 'Editar plantilla' : 'Nueva plantilla'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="text-[#64748B] hover:text-[#0F172A] p-1 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="overflow-y-auto px-6 py-5 space-y-5">
              {error && (
                <div className="p-3 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <label className="lg:col-span-2 block space-y-1">
                  <span className="text-xs font-medium text-[#334155]">Nombre de la plantilla *</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej: Coordinación 1ra Entrevista"
                    required
                    className="w-full h-9 px-3 text-sm bg-white border border-[#CBD5E1] rounded-md focus:border-[#0F4C5C] outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#334155]">Alcance</span>
                  <select
                    value={scope}
                    onChange={(e) => setScope(e.target.value as TemplateScope)}
                    className="w-full h-9 px-2.5 text-sm bg-white border border-[#CBD5E1] rounded-md focus:border-[#0F4C5C] outline-none"
                  >
                    <option value="general">General (todas)</option>
                    <option value="vacancy">Específica de vacante</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#334155]">Canal sugerido</span>
                  <select
                    value={channelDefault}
                    onChange={(e) =>
                      setChannelDefault(e.target.value as TemplateChannelDefault)
                    }
                    className="w-full h-9 px-2.5 text-sm bg-white border border-[#CBD5E1] rounded-md focus:border-[#0F4C5C] outline-none"
                  >
                    <option value="ambos">WhatsApp y Gmail</option>
                    <option value="whatsapp">Solo WhatsApp</option>
                    <option value="gmail">Solo Gmail</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#334155]">Etapa objetivo</span>
                  <select
                    value={stageKey}
                    onChange={(e) => setStageKey(e.target.value)}
                    className="w-full h-9 px-2.5 text-sm bg-white border border-[#CBD5E1] rounded-md focus:border-[#0F4C5C] outline-none"
                  >
                    {allStageOptions.map((st) => (
                      <option key={st.key} value={st.key}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </label>

                {scope === 'vacancy' && (
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#334155]">Vacante asignada *</span>
                    <select
                      value={vacancyId}
                      onChange={(e) => setVacancyId(e.target.value)}
                      required
                      className="w-full h-9 px-2.5 text-sm bg-white border border-[#CBD5E1] rounded-md focus:border-[#0F4C5C] outline-none"
                    >
                      <option value="">Selecciona una vacante</option>
                      {vacancies.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.title}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              {/* Dynamic variable insertion bar */}
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-md p-3 space-y-2">
                <p className="text-xs font-medium text-[#334155]">
                  Insertar valor dinámico en:{' '}
                  <span className="text-[#0F4C5C]">
                    {activeField === 'subject'
                      ? 'Asunto'
                      : activeField === 'team'
                        ? 'Aviso interno al equipo'
                        : 'Mensaje al candidato'}
                  </span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {TEMPLATE_VARIABLES.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => insertVariable(v.key)}
                      className="px-2 py-1 text-[11px] font-mono bg-white border border-[#CBD5E1] rounded hover:border-[#0F4C5C] hover:text-[#0F4C5C] cursor-pointer transition-colors"
                      title={`Ejemplo: ${v.example}`}
                    >
                      {v.key}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 space-y-4">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#334155]">Asunto del correo</span>
                    <input
                      ref={subjectRef}
                      type="text"
                      value={subject}
                      onFocus={() => setActiveField('subject')}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Ej: Coordinación de {{etapa}} — {{vacante}}"
                      className="w-full h-9 px-3 text-sm bg-white border border-[#CBD5E1] rounded-md focus:border-[#0F4C5C] outline-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#334155]">
                      Mensaje para el candidato (WhatsApp / Gmail) *
                    </span>
                    <textarea
                      ref={bodyRef}
                      rows={6}
                      value={body}
                      onFocus={() => setActiveField('body')}
                      onChange={(e) => setBody(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md focus:border-[#0F4C5C] outline-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#334155]">
                      Aviso interno para los roles registrados en la vacante (no es copia del correo al candidato)
                    </span>
                    <textarea
                      ref={teamRef}
                      rows={5}
                      value={teamBriefingBody}
                      onFocus={() => setActiveField('team')}
                      onChange={(e) => setTeamBriefingBody(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md focus:border-[#0F4C5C] outline-none"
                    />
                  </label>

                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-[#334155]">
                      Campos del formulario que el reclutador completará en esta etapa
                    </span>
                    <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#475569]">
                      {Object.entries(FORM_FIELD_CATALOG).map(([key, meta]) => (
                        <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={formFields.includes(key)}
                            onChange={() => toggleFormField(key)}
                          />
                          {meta.label}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Live Preview */}
                <div className="lg:col-span-5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md p-4 space-y-4">
                  <p className="text-xs font-semibold text-[#0F172A]">Vista previa con ejemplo</p>
                  <div className="space-y-1">
                    <p className="text-[11px] font-medium text-[#64748B]">Asunto al candidato</p>
                    <p className="text-xs text-[#0F172A] font-medium">
                      {renderTemplate(subject || '(Sin asunto)', previewValues)}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[11px] font-medium text-[#64748B]">Mensaje al candidato</p>
                    <div className="text-xs text-[#334155] whitespace-pre-line bg-white border border-[#E2E8F0] rounded p-3 leading-relaxed">
                      {renderTemplate(body, previewValues)}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[11px] font-medium text-[#64748B]">Aviso interno a los roles</p>
                    <div className="text-xs text-[#334155] whitespace-pre-line bg-white border border-[#E2E8F0] rounded p-3 leading-relaxed">
                      {renderTemplate(teamBriefingBody || '(Se generará un resumen automático)', previewValues)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {saving ? 'Guardando...' : 'Guardar plantilla'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Eliminar plantilla"
        description={`¿Confirmas eliminar la plantilla "${deleteTarget?.name || ''}"?`}
        confirmLabel="Eliminar"
        danger
        busy={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await onDeleteTemplate(deleteTarget.id);
            setDeleteTarget(null);
          } finally {
            setDeleting(false);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
