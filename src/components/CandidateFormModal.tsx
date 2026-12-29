import { FileUp, Link2, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { composeFullPhone, readCvFileForStorage, Vacancy } from '../types';

interface CandidateFormModalProps {
  open: boolean;
  vacancies: Vacancy[];
  defaultVacancyId?: string;
  onClose: () => void;
  onSubmit: (data: {
    vacancyId: string;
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
    stageId: string;
  }) => Promise<void>;
}

export function CandidateFormModal({
  open,
  vacancies,
  defaultVacancyId,
  onClose,
  onSubmit,
}: CandidateFormModalProps) {
  const [vacancyId, setVacancyId] = useState(defaultVacancyId || '');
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
  const [stageId, setStageId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedVacancy = vacancies.find((v) => v.id === vacancyId) || vacancies[0];

  useEffect(() => {
    if (open) {
      const nextVac = defaultVacancyId && vacancies.some((v) => v.id === defaultVacancyId)
        ? defaultVacancyId
        : vacancies[0]?.id || '';
      setVacancyId(nextVac);
      const vac = vacancies.find((v) => v.id === nextVac);
      setStageId(vac?.stages[0]?.id || '');
      setFirstName('');
      setLastName('');
      setCuil('');
      setEmail('');
      setPhoneCountry('+54');
      setPhoneArea('11');
      setPhoneNumber('');
      setCvUrl('');
      setCvFileName('');
      setCvFileType('');
      setCvFileData('');
      setCvNotes('');
      setNotes('');
      setError(null);
    }
  }, [open, defaultVacancyId, vacancies]);

  if (!open) return null;

  const handleFile = async (file: File | null) => {
    if (!file) return;
    setError(null);
    try {
      const loaded = await readCvFileForStorage(file);
      setCvFileName(loaded.cvFileName);
      setCvFileType(loaded.cvFileType);
      setCvFileData(loaded.cvFileData);
      if (loaded.extractedText && !cvNotes.trim()) {
        setCvNotes(loaded.extractedText.slice(0, 4500));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el archivo.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedVacancy) {
      setError('Primero crea una vacante.');
      return;
    }
    if (!firstName.trim()) {
      setError('El nombre del candidato es obligatorio.');
      return;
    }
    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
    const phone = composeFullPhone({ phoneCountry, phoneArea, phoneNumber });

    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        vacancyId: selectedVacancy.id,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        fullName,
        cuil: cuil.trim(),
        email: email.trim(),
        phoneCountry: phoneCountry.trim() || '+54',
        phoneArea: phoneArea.trim(),
        phoneNumber: phoneNumber.trim(),
        phone,
        cvUrl: cvUrl.trim(),
        cvFileName,
        cvFileType,
        cvFileData,
        cvNotes: cvNotes.trim(),
        notes: notes.trim(),
        stageId: stageId || selectedVacancy.stages[0]?.id || '',
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar el Perfil del candidato.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-white border border-[#E2E8F0] rounded-2xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 bg-gradient-to-r from-[#0F4C5C] to-[#0891B2] text-white flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold">Nuevo Perfil de candidato</h3>
            <p className="text-xs text-cyan-100">Se agregará al pipeline en estado Nuevo.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:bg-white/15 cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Vacante</label>
              <select
                value={selectedVacancy?.id || ''}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setVacancyId(nextId);
                  const vac = vacancies.find((v) => v.id === nextId);
                  setStageId(vac?.stages[0]?.id || '');
                }}
                className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm bg-white"
              >
                {vacancies.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Etapa inicial</label>
              <select
                value={stageId}
                onChange={(e) => setStageId(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm bg-white"
              >
                {(selectedVacancy?.stages || []).map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Nombre *</label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Ej: Juan"
                className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Apellido</label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Ej: Pérez"
                className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">CUIL</label>
              <input
                type="text"
                value={cuil}
                onChange={(e) => setCuil(e.target.value)}
                placeholder="Ej: 20-38451290-4"
                className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Correo electrónico</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="juan@ejemplo.com"
                className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Teléfono (código de país · área · número)
            </label>
            <div className="grid grid-cols-12 gap-2">
              <input
                type="text"
                value={phoneCountry}
                onChange={(e) => setPhoneCountry(e.target.value)}
                placeholder="+54"
                className="col-span-3 h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm font-mono"
              />
              <input
                type="text"
                value={phoneArea}
                onChange={(e) => setPhoneArea(e.target.value)}
                placeholder="11"
                className="col-span-3 h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm font-mono"
              />
              <input
                type="text"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="70633710"
                className="col-span-6 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm font-mono"
              />
            </div>
          </div>

          <div className="space-y-2 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <p className="text-xs font-semibold text-[#334155]">CV (adjunto o enlace)</p>
            <label className="flex items-center justify-center gap-2 h-9 px-3 rounded-lg border border-dashed border-cyan-500 bg-white text-cyan-800 text-xs font-semibold hover:bg-cyan-50 cursor-pointer">
              <FileUp className="w-3.5 h-3.5" />
              <span>{cvFileName ? `Adjunto: ${cvFileName}` : 'Subir CV (PDF, imagen o TXT máx. 350 KB)'}</span>
              <input
                type="file"
                accept=".pdf,.txt,image/*"
                onChange={(e) => void handleFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
            <div className="relative">
              <Link2 className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="url"
                value={cvUrl}
                onChange={(e) => setCvUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="w-full h-9 pl-8 pr-3 rounded-lg border border-[#CBD5E1] bg-white text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Resumen / texto del CV (usado para Fit IA y extracción de referencias)
            </label>
            <textarea
              rows={2}
              value={cvNotes}
              onChange={(e) => setCvNotes(e.target.value)}
              placeholder="Ej: 3 años en recepción hotelera, inglés intermedio, disponibilidad turnos rotativos."
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Notas iniciales</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Observaciones del reclutador..."
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg border border-[#CBD5E1] text-sm font-medium text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-4 rounded-lg bg-[#0F4C5C] text-white text-sm font-semibold hover:bg-[#0B3A47] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Guardando...' : 'Crear Perfil'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
