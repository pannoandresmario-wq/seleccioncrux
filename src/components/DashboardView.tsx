import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Candidate,
  formatDateAR,
  getStatusMeta,
  PIPELINE_STATUSES,
  timestampToDate,
  Vacancy,
} from '../types';

interface DashboardViewProps {
  vacancies: Vacancy[];
  candidates: Candidate[];
  onOpenCandidate: (candidate: Candidate) => void;
  onLoadSample?: () => Promise<void>;
  loadingSample?: boolean;
}

export function DashboardView({
  vacancies,
  candidates,
  onOpenCandidate,
  onLoadSample,
  loadingSample,
}: DashboardViewProps) {
  const [vacancyFilter, setVacancyFilter] = useState('todas');

  const scoped = useMemo(
    () =>
      vacancyFilter === 'todas'
        ? candidates
        : candidates.filter((c) => c.vacancyId === vacancyFilter),
    [candidates, vacancyFilter]
  );

  const metrics = useMemo(() => {
    const total = scoped.length;
    const contacted = scoped.filter((c) =>
      ['contactado', 'agendado', 'en_evaluacion', 'contratado'].includes(c.status)
    ).length;
    const scheduled = scoped.filter((c) =>
      ['agendado', 'en_evaluacion', 'contratado'].includes(c.status)
    ).length;
    const hired = scoped.filter((c) => c.status === 'contratado');
    const rejected = scoped.filter((c) => c.status === 'rechazado');

    let avgDays: number | null = null;
    if (hired.length > 0) {
      const diffs = hired
        .map((c) => {
          const s = timestampToDate(c.createdAt);
          const e = timestampToDate(c.hiredAtIso || c.lastMovementAt || c.updatedAt);
          if (!s || !e) return null;
          return Math.max(0.1, (e.getTime() - s.getTime()) / 86400000);
        })
        .filter((d): d is number => d !== null);
      if (diffs.length > 0) avgDays = diffs.reduce((a, b) => a + b, 0) / diffs.length;
    }

    const statusCounts = PIPELINE_STATUSES.map((st) => ({
      name: st.shortLabel,
      count: scoped.filter((c) => c.status === st.id).length,
      color: st.color,
    }));

    const rejMap = new Map<string, number>();
    rejected.forEach((c) => {
      const k = c.lastRejectionCategory?.trim() || 'Sin motivo';
      rejMap.set(k, (rejMap.get(k) || 0) + 1);
    });
    const rejections = Array.from(rejMap.entries())
      .map(([reason, count]) => ({
        reason,
        count,
        pct: rejected.length > 0 ? (count / rejected.length) * 100 : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const recent = [...scoped]
      .sort(
        (a, b) =>
          (timestampToDate(b.lastMovementAt || b.updatedAt)?.getTime() || 0) -
          (timestampToDate(a.lastMovementAt || a.updatedAt)?.getTime() || 0)
      )
      .slice(0, 5);

    return {
      total,
      contactRate: total > 0 ? (contacted / total) * 100 : 0,
      responseRate: contacted > 0 ? (scheduled / contacted) * 100 : 0,
      avgDays,
      hiredCount: hired.length,
      rejectedCount: rejected.length,
      statusCounts,
      rejections,
      recent,
    };
  }, [scoped]);

  if (vacancies.length === 0) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-14 text-center space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#0F172A]">Dashboard</h2>
        <p className="text-sm text-[#64748B]">Sin datos todavía.</p>
        {onLoadSample && (
          <button
            type="button"
            onClick={onLoadSample}
            disabled={loadingSample}
            className="px-5 h-10 text-sm font-medium text-white bg-[#0F4C5C] rounded-lg hover:bg-[#0B3A47] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {loadingSample ? 'Cargando...' : 'Cargar ejemplo Bellboy'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-lg font-semibold text-[#0F172A]">Resumen</h2>
        <select
          value={vacancyFilter}
          onChange={(e) => setVacancyFilter(e.target.value)}
          className="h-9 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg outline-none focus:border-[#0F4C5C]"
        >
          <option value="todas">Todas las vacantes</option>
          {vacancies.map((v) => (
            <option key={v.id} value={v.id}>
              {v.title}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-5 rounded-2xl bg-indigo-50 border border-indigo-200">
          <p className="text-xs font-semibold text-indigo-800">Candidatos</p>
          <p className="font-mono tabular-nums text-3xl font-bold text-indigo-950 mt-1">
            {metrics.total}
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-cyan-50 border border-cyan-200">
          <p className="text-xs font-semibold text-cyan-800">Contactados</p>
          <p className="font-mono tabular-nums text-3xl font-bold text-cyan-950 mt-1">
            {metrics.contactRate.toFixed(0)}%
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-blue-50 border border-blue-200">
          <p className="text-xs font-semibold text-blue-800">Agendados</p>
          <p className="font-mono tabular-nums text-3xl font-bold text-blue-950 mt-1">
            {metrics.responseRate.toFixed(0)}%
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200">
          <p className="text-xs font-semibold text-emerald-800">Tiempo ingreso</p>
          <p className="font-mono tabular-nums text-3xl font-bold text-emerald-950 mt-1">
            {metrics.avgDays !== null ? `${metrics.avgDays.toFixed(1)}d` : '—'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl shadow-xs p-5">
          <h3 className="text-sm font-bold text-[#0F172A] mb-4">Pipeline por estado</h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.statusCounts} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#475569', fontSize: 12 }} axisLine={{ stroke: '#E2E8F0' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '8px', fontSize: '12px' }}
                />
                <Bar dataKey="count" name="Candidatos" radius={[8, 8, 0, 0]}>
                  {metrics.statusCounts.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#0F172A]">Motivos de rechazo</h3>
          {metrics.rejections.length === 0 ? (
            <p className="text-xs text-[#94A3B8] py-8 text-center">Sin rechazos.</p>
          ) : (
            <div className="space-y-3">
              {metrics.rejections.map((r) => (
                <div key={r.reason} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#334155] truncate pr-2">{r.reason}</span>
                    <span className="font-mono tabular-nums text-[#64748B]">{r.count}</span>
                  </div>
                  <div className="h-1.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                    <div className="h-full bg-[#DC2626] rounded-full" style={{ width: `${Math.max(5, r.pct)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0]">
          <h3 className="text-sm font-semibold text-[#0F172A]">Recientes</h3>
        </div>
        <div className="divide-y divide-[#F1F5F9]">
          {metrics.recent.map((c) => {
            const st = getStatusMeta(c.status);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onOpenCandidate(c)}
                className="w-full text-left px-5 py-3 hover:bg-[#F8FAFC] flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#0F172A] truncate">{c.fullName}</p>
                  <p className="text-xs text-[#64748B] truncate">
                    {c.vacancyTitle} · <span className={st.textClass}>{st.label}</span>
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-[#64748B] shrink-0">
                  {formatDateAR(c.lastMovementAt || c.updatedAt)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
