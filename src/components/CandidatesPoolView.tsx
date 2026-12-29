import { Search, Sparkles, UserPlus, Users } from 'lucide-react';
import { useState } from 'react';
import { PoolSuggestion, suggestPoolCandidates } from '../aiApi';
import {
  Candidate,
  formatDateAR,
  getFitScoreStyle,
  getStatusMeta,
  Vacancy,
} from '../types';

interface CandidatesPoolViewProps {
  candidates: Candidate[];
  vacancies: Vacancy[];
  canEdit: boolean;
  onSelectCandidate: (candidate: Candidate) => void;
  onDuplicateCandidateToVacancy: (candidate: Candidate, targetVacancyId: string) => Promise<void>;
}

export function CandidatesPoolView({
  candidates,
  vacancies,
  canEdit,
  onSelectCandidate,
  onDuplicateCandidateToVacancy,
}: CandidatesPoolViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [vacancyFilter, setVacancyFilter] = useState('todas');
  const [matchVacancyId, setMatchVacancyId] = useState(vacancies[0]?.id || '');
  const [suggestions, setSuggestions] = useState<PoolSuggestion[]>([]);
  const [loadingMatch, setLoadingMatch] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [importingId, setImportingId] = useState<string | null>(null);

  const filtered = candidates.filter((c) => {
    if (vacancyFilter !== 'todas' && c.vacancyId !== vacancyFilter) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      c.fullName.toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q) ||
      (c.cuil || '').toLowerCase().includes(q) ||
      (c.vacancyTitle || '').toLowerCase().includes(q) ||
      (c.cvNotes || '').toLowerCase().includes(q)
    );
  });

  const handleRunSuggestions = async () => {
    const target = vacancies.find((v) => v.id === matchVacancyId);
    if (!target) return;
    const pool = candidates
      .filter((c) => c.vacancyId !== target.id)
      .slice(0, 40)
      .map((c) => ({
        id: c.id,
        fullName: c.fullName,
        summary: [c.vacancyTitle, c.cvNotes, c.strengthsSummary, c.notes].filter(Boolean).join(' · '),
      }));
    if (pool.length === 0) {
      setMatchError('No hay candidatos en otras vacantes para evaluar contra esta búsqueda.');
      return;
    }
    setLoadingMatch(true);
    setMatchError(null);
    const res = await suggestPoolCandidates({
      vacancyTitle: target.title,
      requirements: target.requirements || target.description || '',
      pool,
    });
    setLoadingMatch(false);
    if (!res.ok) {
      setMatchError(res.error || 'No se pudieron calcular sugerencias.');
      return;
    }
    setSuggestions(res.suggestions || []);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0F172A]">Base de Candidatos</h2>
          <p className="text-sm text-[#475569] mt-0.5">
            Todos los perfiles registrados en tus búsquedas y sugerencias inteligentes para nuevas vacantes.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nombre, CUIL, mail..."
              className="h-9 pl-8 pr-3 rounded-lg border border-[#CBD5E1] text-xs w-56 bg-white"
            />
          </div>
          <select
            value={vacancyFilter}
            onChange={(e) => setVacancyFilter(e.target.value)}
            className="h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs bg-white font-medium"
          >
            <option value="todas">Todas las vacantes</option>
            {vacancies.map((v) => (
              <option key={v.id} value={v.id}>
                {v.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* AI Match Panel */}
      {vacancies.length > 0 && (
        <div className="rounded-2xl bg-gradient-to-r from-indigo-50 to-cyan-50 border border-indigo-200 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-indigo-950">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span className="text-xs font-bold uppercase tracking-wide">
                Sugerir mejores perfiles para una vacante
              </span>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={matchVacancyId}
                onChange={(e) => {
                  setMatchVacancyId(e.target.value);
                  setSuggestions([]);
                }}
                className="h-8 px-3 rounded-lg border border-indigo-200 bg-white text-xs font-medium text-[#0F172A]"
              >
                {vacancies.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={loadingMatch}
                onClick={() => void handleRunSuggestions()}
                className="h-8 px-3.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer disabled:opacity-60"
              >
                {loadingMatch ? 'Analizando...' : 'Buscar fit'}
              </button>
            </div>
          </div>

          {matchError && <p className="text-xs text-rose-700">{matchError}</p>}

          {suggestions.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {suggestions.map((s) => {
                const cand = candidates.find((c) => c.id === s.id);
                if (!cand) return null;
                const fitStyle = getFitScoreStyle(s.fitScore);
                return (
                  <div key={s.id} className="bg-white rounded-xl border border-indigo-100 p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-7 h-7 rounded-full inline-flex items-center justify-center text-xs font-extrabold border tabular-nums shrink-0"
                          style={{ backgroundColor: fitStyle.bg, color: fitStyle.text, borderColor: fitStyle.border }}
                        >
                          {s.fitScore}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0F172A] truncate">{cand.fullName}</p>
                          <p className="text-[11px] text-[#64748B] truncate">Origen: {cand.vacancyTitle}</p>
                        </div>
                      </div>
                      <p className="text-[11px] text-[#475569] mt-1">{s.reason}</p>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        disabled={importingId === cand.id}
                        onClick={async () => {
                          setImportingId(cand.id);
                          await onDuplicateCandidateToVacancy(cand, matchVacancyId);
                          setImportingId(null);
                        }}
                        className="shrink-0 h-8 px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        {importingId === cand.id ? '...' : 'Copiar'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Talent Table */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Users className="w-8 h-8 text-[#0891B2] mx-auto" />
            <p className="font-display text-base font-semibold text-[#0F172A]">No hay candidatos para mostrar</p>
            <p className="text-sm text-[#64748B]">Agrega candidatos desde el pipeline de una vacante o recibe postulaciones públicas.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold text-[#475569] uppercase tracking-wider">
                  <th className="px-4 py-3">Fit</th>
                  <th className="px-4 py-3">Candidato</th>
                  <th className="px-4 py-3">Vacante / Etapa</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Contacto</th>
                  <th className="px-4 py-3">Últ. movimiento</th>
                  <th className="px-4 py-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {filtered.map((c) => {
                  const statusMeta = getStatusMeta(c.status);
                  const fitStyle = getFitScoreStyle(c.fitScore);
                  return (
                    <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3">
                        {typeof c.fitScore === 'number' && c.fitScore >= 1 ? (
                          <span
                            className="w-7 h-7 rounded-full inline-flex items-center justify-center text-xs font-extrabold border tabular-nums"
                            style={{ backgroundColor: fitStyle.bg, color: fitStyle.text, borderColor: fitStyle.border }}
                          >
                            {c.fitScore}
                          </span>
                        ) : (
                          <span className="text-xs text-[#94A3B8]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#0F172A]">{c.fullName}</div>
                        {c.cuil && <div className="text-[11px] text-[#64748B] font-mono">CUIL: {c.cuil}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-semibold text-[#334155]">{c.vacancyTitle}</div>
                        <div className="text-[11px] text-[#64748B]">{c.stageName}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border"
                          style={{
                            backgroundColor: statusMeta.bgSoft,
                            borderColor: statusMeta.borderSoft,
                            color: statusMeta.color,
                          }}
                        >
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: statusMeta.color }} />
                          {statusMeta.shortLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#475569]">
                        <div>{c.email || '—'}</div>
                        <div className="font-mono text-[11px] text-[#64748B]">{c.phone || '—'}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748B] tabular-nums">
                        {formatDateAR(c.lastMovementAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onSelectCandidate(c)}
                          className="h-8 px-3 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#0B3A47] cursor-pointer"
                        >
                          Ver Perfil
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
