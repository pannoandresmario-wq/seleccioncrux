import { CheckCircle2, Clock, ListChecks, MapPin, Plus, Trash2, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  CompanyInterviewer,
  CompanySettings,
  CompanyStageDefault,
  makeId,
  normalizeEmail,
  slugifyStage,
} from '../types';

interface SettingsViewProps {
  settings: CompanySettings | null;
  canEdit: boolean;
  onSaveSettings: (next: Omit<CompanySettings, 'updatedAt'>) => Promise<void>;
}

export function SettingsView({ settings, canEdit, onSaveSettings }: SettingsViewProps) {
  const [locations, setLocations] = useState<string[]>([]);
  const [interviewers, setInterviewers] = useState<CompanyInterviewer[]>([]);
  const [timeSlots, setTimeSlots] = useState<string[]>([]);
  const [defaultStages, setDefaultStages] = useState<CompanyStageDefault[]>([]);

  const [newLocation, setNewLocation] = useState('');
  const [newTime, setNewTime] = useState('10:00');
  const [newStage, setNewStage] = useState('');
  const [newIntName, setNewIntName] = useState('');
  const [newIntRole, setNewIntRole] = useState('');
  const [newIntEmail, setNewIntEmail] = useState('');

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (settings) {
      setLocations(settings.locations || []);
      setInterviewers(settings.interviewers || []);
      setTimeSlots(settings.timeSlots || []);
      setDefaultStages(settings.defaultStages || []);
    }
  }, [settings]);

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSaveSettings({
        ownerId: settings.ownerId,
        locations,
        interviewers,
        timeSlots: Array.from(new Set(timeSlots)).sort(),
        defaultStages,
      });
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0F172A]">Configuración de Empresa</h2>
          <p className="text-sm text-[#475569] mt-0.5">
            Valores predeterminados compartidos por todas tus vacantes y menús desplegables (formato Argentina: DD/MM/AAAA y 24 hs).
          </p>
        </div>
        {canEdit ? (
          <button
            type="button"
            disabled={saving || !settings}
            onClick={() => void handleSave()}
            className="h-9 px-5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <CheckCircle2 className="w-4 h-4" />
            {saving ? 'Guardando...' : 'Guardar configuración'}
          </button>
        ) : (
          <span className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-600">
            Vista de solo lectura
          </span>
        )}
      </div>

      {savedNotice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
          Configuración guardada. Los menús desplegables y nuevas vacantes ya usan estos valores.
        </div>
      )}

      {/* Ubicaciones */}
      <section className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3 shadow-xs">
        <div className="flex items-center gap-2 text-[#0F4C5C]">
          <MapPin className="w-4 h-4" />
          <h3 className="font-display text-base font-bold">Ubicaciones predeterminadas</h3>
        </div>
        <div className="flex flex-wrap gap-2">
          {locations.map((loc, idx) => (
            <div key={`${loc}_${idx}`} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-cyan-50 border border-cyan-200 text-xs font-medium text-cyan-950">
              <span>{loc}</span>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setLocations((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-cyan-700 hover:text-rose-600 cursor-pointer"
                  aria-label="Eliminar ubicación"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <input
              type="text"
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              placeholder="Ej: Sucursal Palermo · Av. Santa Fe 3200"
              className="flex-1 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm"
            />
            <button
              type="button"
              onClick={() => {
                if (!newLocation.trim()) return;
                setLocations((prev) => [...prev, newLocation.trim()]);
                setNewLocation('');
              }}
              className="h-9 px-3.5 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Agregar
            </button>
          </div>
        )}
      </section>

      {/* Entrevistadores */}
      <section className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3 shadow-xs">
        <div className="flex items-center gap-2 text-indigo-700">
          <Users className="w-4 h-4" />
          <h3 className="font-display text-base font-bold">Entrevistadores y responsables</h3>
        </div>
        <div className="space-y-2">
          {interviewers.map((intv, idx) => (
            <div key={intv.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs">
              <div>
                <span className="font-bold text-[#0F172A]">{intv.name}</span>
                <span className="text-[#64748B]"> · {intv.role} · {intv.email}</span>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setInterviewers((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-[#64748B] hover:text-rose-600 cursor-pointer"
                  aria-label="Eliminar entrevistador"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
        {canEdit && (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={newIntName}
              onChange={(e) => setNewIntName(e.target.value)}
              placeholder="Nombre"
              className="h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs"
            />
            <input
              type="text"
              value={newIntRole}
              onChange={(e) => setNewIntRole(e.target.value)}
              placeholder="Rol (ej: Jefa de Recepción)"
              className="h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs"
            />
            <input
              type="email"
              value={newIntEmail}
              onChange={(e) => setNewIntEmail(e.target.value)}
              placeholder="correo@empresa.com"
              className="h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (!newIntName.trim() || !newIntEmail.trim()) return;
                setInterviewers((prev) => [
                  ...prev,
                  {
                    id: makeId('int'),
                    name: newIntName.trim(),
                    role: newIntRole.trim() || 'Entrevistador',
                    email: normalizeEmail(newIntEmail),
                  },
                ]);
                setNewIntName('');
                setNewIntRole('');
                setNewIntEmail('');
              }}
              className="h-9 px-3.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
            >
              + Entrevistador
            </button>
          </div>
        )}
      </section>

      {/* Franjas horarias (24hs) */}
      <section className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3 shadow-xs">
        <div className="flex items-center gap-2 text-blue-700">
          <Clock className="w-4 h-4" />
          <h3 className="font-display text-base font-bold">Franjas horarias disponibles (24 hs)</h3>
        </div>
        <div className="flex flex-wrap gap-2">
          {timeSlots.map((slot) => (
            <span key={slot} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-xs font-mono font-semibold text-blue-900">
              {slot} hs
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setTimeSlots((prev) => prev.filter((s) => s !== slot))}
                  className="text-blue-600 hover:text-rose-600 cursor-pointer"
                  aria-label="Quitar horario"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </span>
          ))}
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <input
              type="time"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              className="h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm font-mono"
            />
            <button
              type="button"
              onClick={() => {
                if (!newTime || timeSlots.includes(newTime)) return;
                setTimeSlots((prev) => [...prev, newTime].sort());
              }}
              className="h-9 px-3.5 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
            >
              + Horario
            </button>
          </div>
        )}
      </section>

      {/* Etapas del proceso */}
      <section className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3 shadow-xs">
        <div className="flex items-center gap-2 text-amber-700">
          <ListChecks className="w-4 h-4" />
          <h3 className="font-display text-base font-bold">Pasos / etapas predeterminadas del proceso</h3>
        </div>
        <div className="space-y-2">
          {defaultStages.map((st, idx) => (
            <div key={st.id} className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span className="w-6 text-xs font-mono text-[#64748B] tabular-nums">{idx + 1}.</span>
              <input
                type="text"
                value={st.name}
                disabled={!canEdit}
                onChange={(e) =>
                  setDefaultStages((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                  )
                }
                className="flex-1 h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-medium disabled:bg-slate-50 disabled:text-slate-600"
              />
              {canEdit && defaultStages.length > 1 && (
                <button
                  type="button"
                  onClick={() => setDefaultStages((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-[#64748B] hover:text-rose-600 cursor-pointer"
                  aria-label="Eliminar etapa"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <input
              type="text"
              value={newStage}
              onChange={(e) => setNewStage(e.target.value)}
              placeholder="Ej: Referencias laborales"
              className="flex-1 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm"
            />
            <button
              type="button"
              onClick={() => {
                if (!newStage.trim()) return;
                setDefaultStages((prev) => [
                  ...prev,
                  {
                    id: `stage_${slugifyStage(newStage)}_${Date.now().toString(36).slice(-3)}`,
                    name: newStage.trim(),
                    requiresSchedule: true,
                  },
                ]);
                setNewStage('');
              }}
              className="h-9 px-3.5 rounded-lg bg-amber-600 text-white text-xs font-semibold cursor-pointer"
            >
              + Etapa
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
