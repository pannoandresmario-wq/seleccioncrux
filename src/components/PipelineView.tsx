import {
  ArrowLeft,
  Calendar,
  Inbox,
  Plus,
  Search,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  Candidate,
  formatDateAR,
  getFitScoreStyle,
  normalizeVacancyStatus,
  PIPELINE_STATUSES,
  PublicApplication,
  VACANCY_STATUS_META,
  Vacancy,
} from '../types';

interface PipelineViewProps {
  vacancy: Vacancy;
  candidates: Candidate[];
  pendingApplications: PublicApplication[];
  canEdit: boolean;
  onBackToVacancies: () => void;
  onAddCandidate: () => void;
  onSelectCandidate: (candidate: Candidate) => void;
  onImportApplication: (app: PublicApplication) => Promise<void>;
  onDiscardApplication: (appId: string) => Promise<void>;
  onEvaluateFitForCandidate: (candidate: Candidate) => Promise<void>;
}

export function PipelineView({
  vacancy,
  candidates,
  pendingApplications,
  canEdit,
  onBackToVacancies,
  onAddCandidate,
  onSelectCandidate,
  onImportApplication,
  onDiscardApplication,
  onEvaluateFitForCandidate,
}: PipelineViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [stageFilter, setStageFilter] = useState('todas');
  const [busyAppId, setBusyAppId] = useState<string | null>(null);
  const [evaluatingId, setEvaluatingId] = useState<string | null>(null);

  const vacancyMeta = VACANCY_STATUS_META[normalizeVacancyStatus(vacancy.status)];
  const vacancyApps = pendingApplications.filter(
    (a) => a.vacancyId === vacancy.id && a.status === 'pendiente'
  );

  const filtered = candidates.filter((c) => {
    if (c.vacancyId !== vacancy.id) return false;
    if (stageFilter !== 'todas' && c.stageId !== stageFilter) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      c.fullName.toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q) ||
      (c.strengthsSummary || '').toLowerCase().includes(q) ||
      (c.stageName || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {/* Header inside vacancy pipeline — Back button + + Candidato button HERE ONLY */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToVacancies}
            className="h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-[#334155] text-xs font-semibold hover:bg-[#F1F5F9] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Vacantes
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-xl font-bold text-[#0F172A] truncate">
                {vacancy.title}
              </h2>
              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${vacancyMeta.badgeClass}`}>
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: vacancyMeta.dotColor }} />
                {vacancyMeta.label}
              </span>
            </div>
            <p className="text-xs text-[#64748B] mt-0.5 truncate">
              {[vacancy.department, vacancy.location].filter(Boolean).join(' · ') || 'Pipeline de selección'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar candidato..."
              className="h-9 pl-8 pr-3 rounded-lg border border-[#CBD5E1] text-xs w-44 sm:w-52 bg-[#F8FAFC] focus:bg-white"
            />
          </div>
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs bg-white font-medium text-[#334155]"
          >
            <option value="todas">Todas las etapas</option>
            {vacancy.stages.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </select>
          {canEdit && (
            <button
              type="button"
              onClick={onAddCandidate}
              className="h-9 px-4 rounded-lg bg-gradient-to-r from-[#0F4C5C] to-[#0891B2] text-white text-xs font-semibold hover:opacity-95 inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Candidato
            </button>
          )}
        </div>
      </div>

      {/* Pending Public Applications Banner */}
      {canEdit && vacancyApps.length > 0 && (
        <div className="rounded-2xl bg-indigo-50 border border-indigo-200 p-4 space-y-3">
          <div className="flex items-center gap-2 text-indigo-900">
            <Inbox className="w-4 h-4" />
            <h3 className="text-xs font-bold uppercase tracking-wide">
              Postulaciones públicas recibidas ({vacancyApps.length})
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {vacancyApps.map((app) => (
              <div
                key={app.id}
                className="bg-white rounded-xl border border-indigo-100 p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A] truncate">
                    {app.firstName} {app.lastName}
                  </p>
                  <p className="text-xs text-[#64748B] truncate">
                    {app.email} · {app.phoneCountry || '+54'} {app.phoneArea} {app.phoneNumber}
                  </p>
                  {app.cvFileName && (
                    <p className="text-[11px] text-cyan-700 font-medium mt-0.5 truncate">
                      CV adjunto: {app.cvFileName}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busyAppId === app.id}
                    onClick={async () => {
                      setBusyAppId(app.id);
                      await onImportApplication(app);
                      setBusyAppId(null);
                    }}
                    className="h-8 px-2.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Incorporar
                  </button>
                  <button
                    type="button"
                    disabled={busyAppId === app.id}
                    onClick={async () => {
                      setBusyAppId(app.id);
                      await onDiscardApplication(app.id);
                      setBusyAppId(null);
                    }}
                    className="h-8 w-8 rounded-lg border border-[#CBD5E1] text-[#64748B] hover:text-rose-600 hover:bg-rose-50 inline-flex items-center justify-center cursor-pointer"
                    aria-label="Descartar postulación"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Color-friendly Pipeline Columns */}
      <div className="overflow-x-auto pb-4">
        <div className="grid grid-flow-col auto-cols-[minmax(272px,1fr)] gap-3.5 min-w-max lg:min-w-0">
          {PIPELINE_STATUSES.map((col) => {
            const colCandidates = filtered.filter((c) => c.status === col.id);
            return (
              <div
                key={col.id}
                className="flex flex-col rounded-2xl border overflow-hidden min-h-[420px]"
                style={{
                  backgroundColor: col.bgSoft,
                  borderColor: col.borderSoft,
                }}
              >
                {/* Column header with clear color guide */}
                <div
                  className="px-3.5 py-2.5 flex items-center justify-between border-b"
                  style={{
                    borderColor: col.borderSoft,
                    backgroundColor: 'rgba(255,255,255,0.72)',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: col.color }}
                    />
                    <span className={`font-display text-xs font-bold uppercase tracking-wide ${col.textClass}`}>
                      {col.shortLabel}
                    </span>
                  </div>
                  <span
                    className="px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums text-white"
                    style={{ backgroundColor: col.color }}
                  >
                    {colCandidates.length}
                  </span>
                </div>

                {/* Candidate Cards */}
                <div className="p-2.5 space-y-2.5 flex-1">
                  {colCandidates.length === 0 ? (
                    <div className="h-24 rounded-xl border border-dashed border-slate-300/70 flex items-center justify-center text-[11px] text-[#64748B]">
                      Sin candidatos
                    </div>
                  ) : (
                    colCandidates.map((cand) => {
                      const fitStyle = getFitScoreStyle(cand.fitScore);
                      return (
                        <div
                          key={cand.id}
                          onClick={() => onSelectCandidate(cand)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onSelectCandidate(cand);
                            }
                          }}
                          className="bg-white rounded-xl border border-white/90 shadow-xs hover:shadow-md hover:border-cyan-400 transition-all p-3.5 cursor-pointer space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="font-display text-sm font-bold text-[#0F172A] truncate">
                                {cand.fullName}
                              </h4>
                              <p className="text-[11px] font-medium text-[#475569] truncate">
                                {cand.vacancyTitle} · {cand.stageName}
                              </p>
                            </div>

                            {/* Fit Score Badge (1-10) red -> green BEFORE opening Perfil */}
                            {typeof cand.fitScore === 'number' && cand.fitScore >= 1 ? (
                              <span
                                className="shrink-0 inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-extrabold border tabular-nums shadow-2xs"
                                style={{
                                  backgroundColor: fitStyle.bg,
                                  color: fitStyle.text,
                                  borderColor: fitStyle.border,
                                }}
                                title={`Ajuste IA: ${cand.fitScore}/10`}
                              >
                                {cand.fitScore}
                              </span>
                            ) : canEdit ? (
                              <button
                                type="button"
                                disabled={evaluatingId === cand.id}
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  setEvaluatingId(cand.id);
                                  await onEvaluateFitForCandidate(cand);
                                  setEvaluatingId(null);
                                }}
                                className="shrink-0 inline-flex items-center gap-0.5 px-2 h-6 rounded-full text-[10px] font-semibold bg-slate-100 text-[#475569] border border-[#CBD5E1] hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-300 cursor-pointer disabled:opacity-50"
                                title="Calcular Fit 1–10 con IA"
                              >
                                <Sparkles className="w-3 h-3" />
                                {evaluatingId === cand.id ? '...' : 'Fit'}
                              </button>
                            ) : null}
                          </div>

                          {cand.scheduledDate && cand.scheduledTime && (
                            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-800 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md tabular-nums">
                              <Calendar className="w-3 h-3" />
                              {formatDateAR(cand.scheduledDate)} · {cand.scheduledTime} hs
                            </div>
                          )}

                          {cand.strengthsSummary && (
                            <p className="text-[11px] text-emerald-800 bg-emerald-50/80 border border-emerald-100 px-2 py-1 rounded-md line-clamp-2">
                              {cand.strengthsSummary}
                            </p>
                          )}

                          {cand.status === 'rechazado' && cand.lastRejectionCategory && (
                            <p className="text-[11px] text-rose-800 bg-rose-50 border border-rose-200 px-2 py-1 rounded-md line-clamp-2">
                              {cand.lastRejectionCategory}
                              {cand.lastRejectionReason ? `: ${cand.lastRejectionReason}` : ''}
                            </p>
                          )}

                          <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-[#64748B] tabular-nums">
                            <span>Últ. mov.: {formatDateAR(cand.lastMovementAt)}</span>
                            <span className="font-semibold text-[#0F4C5C]">Abrir Perfil →</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
