import {
  Briefcase,
  ChevronRight,
  Database,
  Edit3,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import { PoolSuggestion, suggestPoolCandidates } from '../aiApi';
import { buildDefaultStages } from '../defaults';
import {
  Candidate,
  CompanySettings,
  getFitScoreStyle,
  makeId,
  normalizeEmail,
  normalizeVacancyStatus,
  slugifyStage,
  VACANCY_STATUS_META,
  Vacancy,
  VacancyStage,
  VacancyStakeholder,
  VacancyStatus,
  WhatsAppMode,
} from '../types';

interface VacanciesViewProps {
  vacancies: Vacancy[];
  candidates: Candidate[];
  companySettings: CompanySettings | null;
  userEmail: string;
  userName: string;
  isDemoUser: boolean;
  hasDemoData: boolean;
  canEdit: boolean;
  onOpenPipeline: (vacancyId: string) => void;
  onSaveVacancy: (data: {
    id?: string;
    title: string;
    department: string;
    location: string;
    locations: string[];
    description: string;
    requirements: string;
    status: VacancyStatus;
    whatsappMode: WhatsAppMode;
    stakeholders: VacancyStakeholder[];
    stages: VacancyStage[];
  }) => Promise<string>;
  onDeleteVacancy: (vacancyId: string) => void;
  onDuplicateCandidateToVacancy: (candidate: Candidate, targetVacancyId: string) => Promise<void>;
  onResetDemoData: () => Promise<void>;
  onDeleteDemoData: () => Promise<void>;
  demoBusy: boolean;
}

export function VacanciesView({
  vacancies,
  candidates,
  companySettings,
  userEmail,
  userName,
  isDemoUser,
  hasDemoData,
  canEdit,
  onOpenPipeline,
  onSaveVacancy,
  onDeleteVacancy,
  onDuplicateCandidateToVacancy,
  onResetDemoData,
  onDeleteDemoData,
  demoBusy,
}: VacanciesViewProps) {
  const [statusFilter, setStatusFilter] = useState<'todas' | 'activa' | 'suspendida' | 'cerrada'>('todas');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [location, setLocation] = useState('');
  const [selectedLocations, setSelectedLocations] = useState<string[]>([]);
  const [description, setDescription] = useState('');
  const [requirements, setRequirements] = useState('');
  const [status, setStatus] = useState<'activa' | 'suspendida' | 'cerrada'>('activa');
  const [whatsappMode, setWhatsappMode] = useState<WhatsAppMode>('wa_me');
  const [stakeholders, setStakeholders] = useState<VacancyStakeholder[]>([]);
  const [stages, setStages] = useState<VacancyStage[]>([]);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleLabel, setNewRoleLabel] = useState('');
  const [newRoleEmail, setNewRoleEmail] = useState('');
  const [newStageName, setNewStageName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Talent pool suggestions when creating/editing a vacancy
  const [suggestions, setSuggestions] = useState<PoolSuggestion[]>([]);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [importingId, setImportingId] = useState<string | null>(null);

  const availableLocations = companySettings?.locations?.length
    ? companySettings.locations
    : ['Hotel Central · Lobby Principal', 'Virtual · Google Meet'];

  const filteredVacancies = vacancies.filter((v) => {
    if (statusFilter === 'todas') return true;
    return normalizeVacancyStatus(v.status) === statusFilter;
  });

  const openCreate = () => {
    const recId = makeId('role');
    setEditingId(undefined);
    setTitle('');
    setDepartment('');
    const firstLoc = availableLocations[0] || '';
    setLocation(firstLoc);
    setSelectedLocations(firstLoc ? [firstLoc] : []);
    setDescription('');
    setRequirements('');
    setStatus('activa');
    setWhatsappMode('wa_me');
    setStakeholders([
      {
        id: recId,
        name: userName || 'Reclutador',
        role: 'Reclutador',
        email: normalizeEmail(userEmail),
        notifyAll: true,
        stageIds: [],
      },
    ]);
    setStages(
      buildDefaultStages(companySettings?.defaultStages).map((s) => ({
        ...s,
        responsibleRoleId: recId,
        responsibleName: userName || 'Reclutador',
        responsibleEmail: normalizeEmail(userEmail),
      }))
    );
    setSuggestions([]);
    setSuggestError(null);
    setError(null);
    setEditorOpen(true);
  };

  const openEdit = (v: Vacancy) => {
    setEditingId(v.id);
    setTitle(v.title);
    setDepartment(v.department || '');
    setLocation(v.location || availableLocations[0] || '');
    setSelectedLocations(
      v.locations && v.locations.length > 0 ? v.locations : v.location ? [v.location] : []
    );
    setDescription(v.description || '');
    setRequirements(v.requirements || '');
    setStatus(normalizeVacancyStatus(v.status));
    setWhatsappMode(v.whatsappMode || 'wa_me');
    setStakeholders(v.stakeholders || []);
    setStages(v.stages || []);
    setSuggestions([]);
    setSuggestError(null);
    setError(null);
    setEditorOpen(true);
  };

  const handleToggleLocation = (loc: string) => {
    setSelectedLocations((prev) => {
      const next = prev.includes(loc) ? prev.filter((l) => l !== loc) : [...prev, loc];
      if (!next.includes(location)) {
        setLocation(next[0] || '');
      }
      return next;
    });
  };

  const handleAddStakeholder = () => {
    if (!newRoleEmail.trim()) return;
    setStakeholders((prev) => [
      ...prev,
      {
        id: makeId('role'),
        name: newRoleName.trim() || newRoleLabel.trim() || 'Integrante',
        role: newRoleLabel.trim() || 'Interesado',
        email: normalizeEmail(newRoleEmail),
        notifyAll: true,
        stageIds: [],
      },
    ]);
    setNewRoleName('');
    setNewRoleLabel('');
    setNewRoleEmail('');
  };

  const handleAddFromDirectory = (email: string, name: string, role: string) => {
    if (stakeholders.some((s) => normalizeEmail(s.email) === normalizeEmail(email) && s.name === name)) return;
    setStakeholders((prev) => [
      ...prev,
      {
        id: makeId('role'),
        name,
        role,
        email: normalizeEmail(email),
        notifyAll: false,
        stageIds: [],
      },
    ]);
  };

  const handleAddStage = () => {
    if (!newStageName.trim()) return;
    const defaultRole = stakeholders[0];
    setStages((prev) => [
      ...prev,
      {
        id: `stage_${slugifyStage(newStageName)}_${Date.now().toString(36).slice(-3)}`,
        name: newStageName.trim(),
        order: prev.length,
        requiresSchedule: true,
        responsibleRoleId: defaultRole?.id || '',
        responsibleName: defaultRole?.name || '',
        responsibleEmail: defaultRole?.email || '',
      },
    ]);
    setNewStageName('');
  };

  const handleSuggestFromPool = async () => {
    if (!title.trim() && !requirements.trim()) {
      setSuggestError('Completa el título o los requisitos de la vacante para sugerir candidatos.');
      return;
    }
    const pool = candidates
      .filter((c) => !editingId || c.vacancyId !== editingId)
      .slice(0, 40)
      .map((c) => ({
        id: c.id,
        fullName: c.fullName,
        summary: [c.vacancyTitle, c.cvNotes, c.strengthsSummary, c.notes].filter(Boolean).join(' · '),
      }));
    if (pool.length === 0) {
      setSuggestError('No hay otros candidatos en la base todavía.');
      return;
    }
    setSuggestLoading(true);
    setSuggestError(null);
    const res = await suggestPoolCandidates({
      vacancyTitle: title.trim() || 'Nueva vacante',
      requirements: requirements.trim(),
      pool,
    });
    setSuggestLoading(false);
    if (!res.ok) {
      setSuggestError(res.error || 'No se pudieron obtener sugerencias.');
      return;
    }
    setSuggestions(res.suggestions || []);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('El título de la vacante es obligatorio.');
      return;
    }
    if (stages.length === 0) {
      setError('Agrega al menos una etapa al proceso.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const normalizedStages = stages.map((st, idx) => ({ ...st, order: idx }));
      await onSaveVacancy({
        id: editingId,
        title: title.trim(),
        department: department.trim(),
        location: location || selectedLocations[0] || availableLocations[0] || '',
        locations: selectedLocations.length > 0 ? selectedLocations : location ? [location] : [],
        description: description.trim(),
        requirements: requirements.trim(),
        status,
        whatsappMode,
        stakeholders,
        stages: normalizedStages,
      });
      setEditorOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar la vacante.');
    } finally {
      setSaving(false);
    }
  };

  const counts = {
    todas: vacancies.length,
    activa: vacancies.filter((v) => normalizeVacancyStatus(v.status) === 'activa').length,
    suspendida: vacancies.filter((v) => normalizeVacancyStatus(v.status) === 'suspendida').length,
    cerrada: vacancies.filter((v) => normalizeVacancyStatus(v.status) === 'cerrada').length,
  };

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0F172A]">Vacantes</h2>
          <p className="text-sm text-[#475569] mt-0.5">
            Haz clic en una vacante para abrir su pipeline de candidatos.
          </p>
        </div>
        {canEdit && (
          <div className="flex items-center gap-2 flex-wrap">
            {isDemoUser && (
              <>
                <button
                  type="button"
                  disabled={demoBusy}
                  onClick={() => void onResetDemoData()}
                  className="h-9 px-3 rounded-lg border border-cyan-300 bg-cyan-50 text-cyan-900 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-cyan-100 cursor-pointer disabled:opacity-60"
                  title="Restablece los datos de prueba (teléfono +54 11 70633710)"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {hasDemoData ? 'Restablecer datos demo' : 'Cargar datos demo'}
                </button>
                {hasDemoData && (
                  <button
                    type="button"
                    disabled={demoBusy}
                    onClick={() => void onDeleteDemoData()}
                    className="h-9 px-3 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-rose-100 cursor-pointer disabled:opacity-60"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Eliminar datos demo
                  </button>
                )}
              </>
            )}
            <button
              type="button"
              onClick={openCreate}
              className="h-9 px-4 rounded-lg bg-gradient-to-r from-[#0F4C5C] to-[#0891B2] text-white text-sm font-semibold inline-flex items-center gap-1.5 hover:opacity-95 shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Crear vacante
            </button>
          </div>
        )}
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {([
          { id: 'todas', label: 'Todas', activeClass: 'bg-[#0F172A] text-white border-[#0F172A]' },
          { id: 'activa', label: 'Activas', activeClass: 'bg-emerald-600 text-white border-emerald-600' },
          { id: 'suspendida', label: 'Suspendidas', activeClass: 'bg-amber-500 text-white border-amber-500' },
          { id: 'cerrada', label: 'Cerradas', activeClass: 'bg-rose-600 text-white border-rose-600' },
        ] as const).map((tab) => {
          const active = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`h-8 px-3.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                active
                  ? tab.activeClass
                  : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F1F5F9]'
              }`}
            >
              <span>{tab.label}</span>
              <span className={`tabular-nums px-1.5 py-0.5 rounded-full text-[10px] ${active ? 'bg-white/25' : 'bg-[#F1F5F9] text-[#334155]'}`}>
                {counts[tab.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Vacancy List Format */}
      {filteredVacancies.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center space-y-3">
          <Briefcase className="w-8 h-8 text-[#0891B2] mx-auto" />
          <p className="font-display text-base font-semibold text-[#0F172A]">
            {vacancies.length === 0
              ? 'Todavía no tienes vacantes creadas'
              : 'No hay vacantes en este estado'}
          </p>
          <p className="text-sm text-[#64748B]">
            Crea tu primera búsqueda para publicar en la portada pública y gestionar su pipeline.
          </p>
          {canEdit && isDemoUser && vacancies.length === 0 && (
            <button
              type="button"
              onClick={() => void onResetDemoData()}
              disabled={demoBusy}
              className="mt-2 h-9 px-4 rounded-lg bg-cyan-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-cyan-700 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              Cargar datos de demostración
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden divide-y divide-[#E2E8F0]">
          {filteredVacancies.map((v) => {
            const normStatus = normalizeVacancyStatus(v.status);
            const meta = VACANCY_STATUS_META[normStatus];
            const vacCandidates = candidates.filter((c) => c.vacancyId === v.id);
            const hired = vacCandidates.filter((c) => c.status === 'contratado').length;
            const activeCount = vacCandidates.filter((c) => c.status !== 'rechazado' && c.status !== 'contratado').length;

            return (
              <div
                key={v.id}
                className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onOpenPipeline(v.id)}
                  className="flex-1 text-left min-w-0 cursor-pointer flex items-start gap-3.5 group"
                >
                  <div
                    className="w-1.5 self-stretch rounded-full shrink-0"
                    style={{ backgroundColor: meta.barColor }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="font-display text-base font-bold text-[#0F172A] group-hover:text-[#0F4C5C] truncate">
                        {v.title}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${meta.badgeClass}`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: meta.dotColor }}
                        />
                        {meta.label}
                      </span>
                      {v.isDemo && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-50 text-cyan-800 border border-cyan-200">
                          Demo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#64748B] mt-1 truncate">
                      {[v.department, v.location].filter(Boolean).join(' · ') || 'Sin ubicación asignada'}
                    </p>
                    {v.requirements && (
                      <p className="text-xs text-[#475569] mt-1 line-clamp-1">
                        <span className="font-semibold text-[#334155]">Requisitos:</span> {v.requirements}
                      </p>
                    )}
                  </div>
                </button>

                <div className="flex items-center gap-5 shrink-0 pl-5 md:pl-0">
                  <div className="flex items-center gap-4 text-xs tabular-nums">
                    <div className="text-center">
                      <div className="font-display font-bold text-sm text-[#0F172A]">
                        {vacCandidates.length}
                      </div>
                      <div className="text-[11px] text-[#64748B]">Total</div>
                    </div>
                    <div className="text-center">
                      <div className="font-display font-bold text-sm text-blue-700">
                        {activeCount}
                      </div>
                      <div className="text-[11px] text-[#64748B]">Activos</div>
                    </div>
                    <div className="text-center">
                      <div className="font-display font-bold text-sm text-emerald-700">
                        {hired}
                      </div>
                      <div className="text-[11px] text-[#64748B]">Ingresos</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(v)}
                          className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#334155] hover:bg-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteVacancy(v.id)}
                          className="h-8 w-8 rounded-lg border border-[#E2E8F0] text-[#64748B] hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 inline-flex items-center justify-center cursor-pointer"
                          aria-label="Eliminar vacante"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenPipeline(v.id)}
                      className="h-8 px-3 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#0B3A47] inline-flex items-center gap-1 cursor-pointer"
                    >
                      Pipeline
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Vacancy Create/Edit Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl bg-white border border-[#E2E8F0] rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 bg-gradient-to-r from-[#0F4C5C] to-[#0891B2] text-white flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-semibold">
                  {editingId ? 'Editar vacante' : 'Crear nueva vacante'}
                </h3>
                <p className="text-xs text-cyan-100">
                  Las vacantes en estado Activa se muestran públicamente en la portada de SeleccionCrux.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1.5 rounded-lg text-white/80 hover:bg-white/15 cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Título de la vacante *</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ej: Bellboy"
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Estado</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'activa' | 'suspendida' | 'cerrada')}
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm bg-white"
                  >
                    <option value="activa">Activa (pública)</option>
                    <option value="suspendida">Suspendida</option>
                    <option value="cerrada">Cerrada</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Área / Departamento</label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Ej: Hospitalidad y Recepción"
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Modo de envío WhatsApp</label>
                  <select
                    value={whatsappMode}
                    onChange={(e) => setWhatsappMode(e.target.value as WhatsAppMode)}
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm bg-white"
                  >
                    <option value="wa_me">Enlace directo (WhatsApp Web / App)</option>
                    <option value="cloud_api">Automático (WhatsApp Cloud API)</option>
                  </select>
                </div>
              </div>

              {/* Controlled Locations from Company Settings */}
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                  Ubicaciones disponibles (desde Configuración de empresa)
                </label>
                <div className="flex flex-wrap gap-2">
                  {availableLocations.map((loc) => {
                    const checked = selectedLocations.includes(loc);
                    return (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => handleToggleLocation(loc)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                          checked
                            ? 'bg-cyan-50 border-cyan-500 text-cyan-900'
                            : 'bg-white border-[#CBD5E1] text-[#64748B] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        {loc}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Descripción de la búsqueda</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Resumen del puesto que verán los postulantes..."
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-[#334155]">
                    Requisitos (usados por la IA para calcular Fit 1–10)
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleSuggestFromPool()}
                    disabled={suggestLoading}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900 cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {suggestLoading ? 'Analizando base...' : 'Sugerir candidatos de la base'}
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={requirements}
                  onChange={(e) => setRequirements(e.target.value)}
                  placeholder="Ej: Experiencia mínima 1 año en hotelería, inglés intermedio, disponibilidad turnos rotativos..."
                  className="w-full px-3 py-2 rounded-lg border border-indigo-200 bg-indigo-50/30 text-sm"
                />
                {suggestError && <p className="text-xs text-rose-600 mt-1">{suggestError}</p>}
                {suggestions.length > 0 && (
                  <div className="mt-2.5 p-3 rounded-xl bg-indigo-50 border border-indigo-200 space-y-2">
                    <p className="text-xs font-semibold text-indigo-900">
                      Candidatos sugeridos de tu base de talentos
                    </p>
                    {suggestions.map((s) => {
                      const cand = candidates.find((c) => c.id === s.id);
                      if (!cand) return null;
                      const style = getFitScoreStyle(s.fitScore);
                      return (
                        <div key={s.id} className="flex items-center justify-between gap-3 bg-white rounded-lg p-2.5 border border-indigo-100">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className="inline-flex items-center justify-center w-6 h-6 rounded-full text-[11px] font-bold border tabular-nums"
                                style={{ backgroundColor: style.bg, color: style.text, borderColor: style.border }}
                              >
                                {s.fitScore}
                              </span>
                              <span className="text-xs font-semibold text-[#0F172A] truncate">{cand.fullName}</span>
                              <span className="text-[11px] text-[#64748B]">({cand.vacancyTitle})</span>
                            </div>
                            <p className="text-[11px] text-[#475569] mt-0.5">{s.reason}</p>
                          </div>
                          {editingId && (
                            <button
                              type="button"
                              disabled={importingId === cand.id}
                              onClick={async () => {
                                setImportingId(cand.id);
                                await onDuplicateCandidateToVacancy(cand, editingId);
                                setImportingId(null);
                              }}
                              className="shrink-0 h-7 px-2.5 rounded-md bg-indigo-600 text-white text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-indigo-700 cursor-pointer disabled:opacity-50"
                            >
                              <UserPlus className="w-3 h-3" />
                              {importingId === cand.id ? 'Agregando...' : 'Sumar'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Stakeholders */}
              <div className="space-y-2.5 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <h4 className="text-xs font-bold text-[#0F172A] uppercase tracking-wide">
                  Equipo y correos a notificar
                </h4>
                {companySettings?.interviewers && companySettings.interviewers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {companySettings.interviewers.map((intv) => (
                      <button
                        key={intv.id}
                        type="button"
                        onClick={() => handleAddFromDirectory(intv.email, intv.name, intv.role)}
                        className="px-2.5 py-1 rounded-md bg-white border border-[#CBD5E1] text-[11px] font-medium text-[#334155] hover:bg-cyan-50 hover:border-cyan-400 cursor-pointer"
                      >
                        + {intv.name} ({intv.role})
                      </button>
                    ))}
                  </div>
                )}
                <div className="space-y-2">
                  {stakeholders.map((st, idx) => (
                    <div key={st.id} className="flex items-center gap-2 bg-white px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs">
                      <div className="flex-1 min-w-0">
                        <span className="font-semibold text-[#0F172A]">{st.name}</span>
                        <span className="text-[#64748B]"> · {st.role} · {st.email}</span>
                      </div>
                      <label className="flex items-center gap-1 text-[11px] text-[#475569] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={st.notifyAll}
                          onChange={(e) =>
                            setStakeholders((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, notifyAll: e.target.checked } : item))
                            )
                          }
                        />
                        Avisar todo
                      </label>
                      {stakeholders.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setStakeholders((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-[#64748B] hover:text-rose-600 cursor-pointer"
                          aria-label="Quitar"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Nombre"
                    value={newRoleName}
                    onChange={(e) => setNewRoleName(e.target.value)}
                    className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Rol (ej: Jefe de área)"
                    value={newRoleLabel}
                    onChange={(e) => setNewRoleLabel(e.target.value)}
                    className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                  />
                  <input
                    type="email"
                    placeholder="correo@empresa.com"
                    value={newRoleEmail}
                    onChange={(e) => setNewRoleEmail(e.target.value)}
                    className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddStakeholder}
                    className="h-8 px-3 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#0B3A47] cursor-pointer"
                  >
                    Agregar correo
                  </button>
                </div>
              </div>

              {/* Stages */}
              <div className="space-y-2.5 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <h4 className="text-xs font-bold text-[#0F172A] uppercase tracking-wide">
                  Etapas del proceso
                </h4>
                <div className="space-y-1.5">
                  {stages.map((st, idx) => (
                    <div key={st.id} className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs">
                      <span className="w-5 text-[#64748B] font-mono tabular-nums">{idx + 1}.</span>
                      <input
                        type="text"
                        value={st.name}
                        onChange={(e) =>
                          setStages((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, name: e.target.value } : s))
                          )
                        }
                        className="flex-1 h-7 px-2 rounded border border-transparent hover:border-[#CBD5E1] focus:border-[#0F4C5C] font-medium"
                      />
                      <select
                        value={st.responsibleRoleId}
                        onChange={(e) => {
                          const role = stakeholders.find((r) => r.id === e.target.value);
                          setStages((prev) =>
                            prev.map((s, i) =>
                              i === idx
                                ? {
                                    ...s,
                                    responsibleRoleId: role?.id || '',
                                    responsibleName: role?.name || '',
                                    responsibleEmail: role?.email || '',
                                  }
                                : s
                            )
                          );
                        }}
                        className="h-7 px-2 rounded border border-[#CBD5E1] text-[11px] bg-white"
                      >
                        <option value="">Responsable...</option>
                        {stakeholders.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                      {stages.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setStages((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-[#64748B] hover:text-rose-600 cursor-pointer"
                          aria-label="Eliminar etapa"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newStageName}
                    onChange={(e) => setNewStageName(e.target.value)}
                    placeholder="Agregar nueva etapa (ej: Prueba técnica)"
                    className="flex-1 h-8 px-3 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddStage}
                    className="h-8 px-3 rounded-lg border border-[#0F4C5C] text-[#0F4C5C] text-xs font-semibold hover:bg-cyan-50 cursor-pointer"
                  >
                    + Etapa
                  </button>
                </div>
              </div>

              {error && (
                <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="h-9 px-4 rounded-lg border border-[#CBD5E1] text-sm font-medium text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 px-5 rounded-lg bg-[#0F4C5C] text-white text-sm font-semibold hover:bg-[#0B3A47] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Crear vacante'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
