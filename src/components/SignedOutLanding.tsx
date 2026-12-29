import {
  Briefcase,
  CheckCircle2,
  FileUp,
  Link2,
  MapPin,
  Send,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { collection, doc, getDocs, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import { makeId, PublicVacancy, readCvFileForStorage } from '../types';

interface SignedOutLandingProps {
  onSignIn: () => void;
  onAdminSignIn: () => void;
  onOpenLegal: (docType: 'privacidad' | 'condiciones') => void;
  signingIn: boolean;
  authError: string | null;
}

export function SignedOutLanding({ onSignIn, onAdminSignIn, onOpenLegal, signingIn, authError }: SignedOutLandingProps) {
  const [vacancies, setVacancies] = useState<PublicVacancy[]>([]);
  const [loadingVacancies, setLoadingVacancies] = useState(true);
  const [selectedVacancy, setSelectedVacancy] = useState<PublicVacancy | null>(null);

  // Application form state (Perfil del candidato)
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [cuil, setCuil] = useState('');
  const [phoneCountry, setPhoneCountry] = useState('+54');
  const [phoneArea, setPhoneArea] = useState('11');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [cvUrl, setCvUrl] = useState('');
  const [cvFileName, setCvFileName] = useState('');
  const [cvFileType, setCvFileType] = useState('');
  const [cvFileData, setCvFileData] = useState('');
  const [cvNotes, setCvNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedVacancyTitle, setSubmittedVacancyTitle] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadPublicVacancies = async () => {
      try {
        const snap = await getDocs(
          query(collection(db, 'publicVacancies'), where('status', '==', 'activa'))
        );
        if (!active) return;
        const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PublicVacancy, 'id'>) }));
        rows.sort((a, b) => a.title.localeCompare(b.title, 'es'));
        setVacancies(rows);
      } catch {
        if (active) setVacancies([]);
      } finally {
        if (active) setLoadingVacancies(false);
      }
    };
    void loadPublicVacancies();
    return () => {
      active = false;
    };
  }, []);

  const openApplication = (v: PublicVacancy) => {
    setSelectedVacancy(v);
    setFirstName('');
    setLastName('');
    setCuil('');
    setPhoneCountry('+54');
    setPhoneArea('11');
    setPhoneNumber('');
    setEmail('');
    setCvUrl('');
    setCvFileName('');
    setCvFileType('');
    setCvFileData('');
    setCvNotes('');
    setFormError(null);
    setSubmittedVacancyTitle(null);
  };

  const handleCvFileChange = async (file: File | null) => {
    if (!file) return;
    setFormError(null);
    try {
      const processed = await readCvFileForStorage(file);
      setCvFileName(processed.cvFileName);
      setCvFileType(processed.cvFileType);
      setCvFileData(processed.cvFileData);
      if (processed.extractedText && !cvNotes.trim()) {
        setCvNotes(processed.extractedText.slice(0, 4500));
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo cargar el archivo.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedVacancy) return;
    setFormError(null);

    if (!firstName.trim() || !lastName.trim()) {
      setFormError('Completa tu Nombre y Apellido.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setFormError('Ingresa un correo electrónico válido.');
      return;
    }
    if (!phoneNumber.trim()) {
      setFormError('Ingresa tu número de teléfono.');
      return;
    }

    setSubmitting(true);
    try {
      const appId = makeId('app');
      await setDoc(doc(db, 'publicApplications', appId), {
        vacancyId: selectedVacancy.id,
        vacancyTitle: selectedVacancy.title,
        targetOwnerId: selectedVacancy.ownerId,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        cuil: cuil.trim(),
        phoneCountry: phoneCountry.trim() || '+54',
        phoneArea: phoneArea.trim(),
        phoneNumber: phoneNumber.trim(),
        email: email.trim().toLowerCase(),
        cvUrl: cvUrl.trim(),
        cvFileName,
        cvFileType,
        cvFileData,
        cvNotes: cvNotes.trim().slice(0, 4800),
        status: 'pendiente',
        createdAt: serverTimestamp(),
      });
      setSubmittedVacancyTitle(selectedVacancy.title);
    } catch {
      setFormError('No se pudo enviar tu postulación. Verifica que la vacante siga activa e intenta nuevamente.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-[#0B3A47] via-[#0F4C5C] to-[#1D6F8A] text-white">
      {/* Header — único botón de Iniciar sesión */}
      <header className="h-16 border-b border-white/15 bg-white/10 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-6xl mx-auto h-full px-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white text-[#0F4C5C] flex items-center justify-center font-display font-bold text-sm shadow-sm">
              SC
            </div>
            <span className="font-display font-semibold text-base tracking-tight text-white">
              SeleccionCrux
            </span>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            disabled={signingIn}
            className="h-9 px-4 rounded-lg bg-white text-[#0F4C5C] text-sm font-semibold hover:bg-emerald-50 transition-colors cursor-pointer disabled:opacity-60 shadow-sm"
          >
            {signingIn ? 'Ingresando...' : 'Iniciar sesión'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center px-6 py-16 md:py-20">
        {/* Centered Title + Description ONLY */}
        <div className="max-w-2xl text-center space-y-5">
          <h1 className="font-display text-5xl md:text-6xl font-bold tracking-tight text-white leading-tight">
            SeleccionCrux
          </h1>
          <p className="text-lg md:text-xl text-cyan-50/90 leading-relaxed">
            Automatizá tus búsquedas laborales, coordiná entrevistas por WhatsApp y Gmail,
            evaluá perfiles con inteligencia artificial y mantené a todo tu equipo sincronizado en un solo lugar.
          </p>
          {authError && (
            <p className="text-sm text-rose-100 bg-rose-600/40 border border-rose-300/40 px-4 py-2.5 rounded-lg inline-block">
              {authError}
            </p>
          )}
        </div>

        {/* Public Active Vacancies List */}
        <section className="w-full max-w-4xl mt-16">
          <div className="flex items-center justify-between mb-4 px-1">
            <h2 className="font-display text-xl font-semibold text-white">
              Búsquedas activas
            </h2>
            <span className="text-xs font-medium text-cyan-100 bg-white/15 px-3 py-1 rounded-full">
              {loadingVacancies
                ? 'Cargando...'
                : `${vacancies.length} ${vacancies.length === 1 ? 'vacante abierta' : 'vacantes abiertas'}`}
            </span>
          </div>

          <div className="rounded-2xl bg-white text-[#0F172A] shadow-2xl shadow-black/15 overflow-hidden border border-white/60">
            {loadingVacancies ? (
              <div className="p-10 text-center text-sm text-[#64748B]">
                Cargando oportunidades activas...
              </div>
            ) : vacancies.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <Briefcase className="w-8 h-8 text-cyan-600 mx-auto" />
                <p className="font-display text-base font-semibold text-[#0F172A]">
                  Por el momento no hay búsquedas activas publicadas
                </p>
                <p className="text-sm text-[#64748B]">
                  Vuelve pronto o inicia sesión como reclutador para publicar nuevas vacantes.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {vacancies.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => openApplication(v)}
                    className="w-full text-left px-6 py-5 hover:bg-cyan-50/70 transition-colors flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 cursor-pointer group"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="font-display text-base font-semibold text-[#0F172A] group-hover:text-[#0F4C5C]">
                          {v.title}
                        </h3>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          Activa
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-3 text-xs text-[#64748B] flex-wrap">
                        {v.department && <span>{v.department}</span>}
                        {v.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-cyan-600" />
                            {v.location}
                          </span>
                        )}
                      </div>
                      {v.description && (
                        <p className="mt-1.5 text-sm text-[#475569] line-clamp-2">
                          {v.description}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 inline-flex items-center justify-center h-9 px-4 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold group-hover:bg-emerald-600 transition-colors">
                      Postularme
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="py-5 px-6 text-center text-xs text-cyan-100/75 border-t border-white/10">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-[11px] text-cyan-100/45 sm:w-52">
            <a
              href="/privacidad"
              onClick={(e) => {
                e.preventDefault();
                onOpenLegal('privacidad');
              }}
              className="hover:text-white/90 transition-colors cursor-pointer"
            >
              Privacidad
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="/condiciones"
              onClick={(e) => {
                e.preventDefault();
                onOpenLegal('condiciones');
              }}
              className="hover:text-white/90 transition-colors cursor-pointer"
            >
              Condiciones de uso
            </a>
          </div>
          <span>SeleccionCrux · Gestión y automatización de selección de personal</span>
          <button
            type="button"
            onClick={onAdminSignIn}
            disabled={signingIn}
            className="text-[11px] text-cyan-100/45 hover:text-white/90 transition-colors cursor-pointer disabled:opacity-50 sm:w-52 sm:text-right"
          >
            Acceso administrador
          </button>
        </div>
      </footer>

      {/* Public Application Modal (Perfil) */}
      {selectedVacancy && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white text-[#0F172A] rounded-2xl shadow-2xl border border-[#E2E8F0] overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 bg-gradient-to-r from-[#0F4C5C] to-[#0891B2] text-white flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-cyan-100">Postulación — Perfil del candidato</p>
                <h3 className="font-display text-lg font-semibold mt-0.5">
                  {selectedVacancy.title}
                </h3>
                {selectedVacancy.location && (
                  <p className="text-xs text-cyan-50/90 mt-0.5">{selectedVacancy.location}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedVacancy(null)}
                className="p-1.5 rounded-lg text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {submittedVacancyTitle ? (
              <div className="p-8 text-center space-y-4">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h4 className="font-display text-xl font-semibold text-[#0F172A]">
                  ¡Postulación recibida!
                </h4>
                <p className="text-sm text-[#475569]">
                  Tu Perfil fue enviado correctamente para la búsqueda <strong>{submittedVacancyTitle}</strong>.
                  El equipo de selección se comunicará contigo por correo electrónico o WhatsApp.
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedVacancy(null)}
                  className="h-10 px-5 rounded-lg bg-[#0F4C5C] text-white text-sm font-semibold hover:bg-[#0B3A47] cursor-pointer"
                >
                  Volver a las vacantes
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
                {selectedVacancy.requirements && (
                  <div className="p-3 rounded-lg bg-cyan-50 border border-cyan-200 text-xs text-[#0B3A47]">
                    <span className="font-semibold block mb-0.5">Requisitos de la vacante:</span>
                    {selectedVacancy.requirements}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">
                      Nombre *
                    </label>
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Ej: Juan"
                      className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">
                      Apellido *
                    </label>
                    <input
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Ej: Pérez"
                      className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">
                      CUIL
                    </label>
                    <input
                      type="text"
                      value={cuil}
                      onChange={(e) => setCuil(e.target.value)}
                      placeholder="Ej: 20-38451290-4"
                      className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">
                      Correo electrónico *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="tu@email.com"
                      className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Teléfono (país · área · número) *
                  </label>
                  <div className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={phoneCountry}
                      onChange={(e) => setPhoneCountry(e.target.value)}
                      placeholder="+54"
                      aria-label="Código de país"
                      className="col-span-3 h-10 px-2.5 rounded-lg border border-[#CBD5E1] text-sm font-mono"
                    />
                    <input
                      type="text"
                      value={phoneArea}
                      onChange={(e) => setPhoneArea(e.target.value)}
                      placeholder="11"
                      aria-label="Código de área"
                      className="col-span-3 h-10 px-2.5 rounded-lg border border-[#CBD5E1] text-sm font-mono"
                    />
                    <input
                      type="text"
                      required
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="70633710"
                      aria-label="Número"
                      className="col-span-6 h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-2.5 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <p className="text-xs font-semibold text-[#334155]">
                    Currículum Vitae (subir archivo o pegar enlace)
                  </p>
                  <label className="flex items-center justify-center gap-2 h-11 px-4 rounded-lg border border-dashed border-cyan-500 bg-white text-cyan-800 text-xs font-semibold hover:bg-cyan-50 cursor-pointer transition-colors">
                    <FileUp className="w-4 h-4" />
                    <span>{cvFileName ? `Adjunto: ${cvFileName}` : 'Subir archivo de CV (PDF, imagen o TXT máx. 350 KB)'}</span>
                    <input
                      type="file"
                      accept=".pdf,.txt,image/*"
                      onChange={(e) => void handleCvFileChange(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </label>
                  <div className="relative">
                    <Link2 className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="url"
                      value={cvUrl}
                      onChange={(e) => setCvUrl(e.target.value)}
                      placeholder="https://drive.google.com/... o LinkedIn"
                      className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#CBD5E1] bg-white text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Resumen de experiencia (opcional)
                  </label>
                  <textarea
                    rows={3}
                    value={cvNotes}
                    onChange={(e) => setCvNotes(e.target.value)}
                    placeholder="Contanos brevemente tu experiencia laboral, idiomas y disponibilidad horaria."
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm"
                  />
                </div>

                {formError && (
                  <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg">
                    {formError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={() => setSelectedVacancy(null)}
                    className="h-10 px-4 rounded-lg border border-[#CBD5E1] text-sm font-medium text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-10 px-5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-4 h-4" />
                    {submitting ? 'Enviando...' : 'Enviar postulación'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
