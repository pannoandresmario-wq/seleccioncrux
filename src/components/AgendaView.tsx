import { useMemo } from 'react';
import { Calendar, ExternalLink, MessageSquare } from 'lucide-react';
import { Candidate, formatDateAR, Vacancy } from '../types';

interface AgendaViewProps {
  vacancies: Vacancy[];
  candidates: Candidate[];
  canEdit: boolean;
  onOpenCandidate: (candidate: Candidate) => void;
  onSendWhatsAppReminder: (candidate: Candidate, vacancy: Vacancy) => Promise<void>;
}

export function AgendaView({
  vacancies,
  candidates,
  canEdit,
  onOpenCandidate,
  onSendWhatsAppReminder,
}: AgendaViewProps) {
  const scheduled = useMemo(
    () =>
      candidates
        .filter((c) => Boolean(c.scheduledDate))
        .sort((a, b) =>
          `${a.scheduledDate || ''} ${a.scheduledTime || ''}`.localeCompare(
            `${b.scheduledDate || ''} ${b.scheduledTime || ''}`
          )
        ),
    [candidates]
  );

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0F172A]">Agenda</h2>
        <p className="text-sm text-[#475569] mt-0.5">
          Próximas entrevistas y turnos confirmados (formato DD/MM/AAAA · 24 hs).
        </p>
      </div>

      {scheduled.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-12 text-center space-y-2">
          <Calendar className="w-8 h-8 text-blue-600 mx-auto" />
          <p className="text-sm font-semibold text-[#0F172A]">Sin citas agendadas todavía.</p>
          <p className="text-xs text-[#64748B]">Agenda turnos desde el Perfil de cualquier candidato o usa el asistente de turnos.</p>
        </div>
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-xs divide-y divide-[#F1F5F9] overflow-hidden">
          {scheduled.map((c) => {
            const vac = vacancies.find((v) => v.id === c.vacancyId);
            return (
              <div
                key={c.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-blue-50/40 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onOpenCandidate(c)}
                  className="flex items-center gap-5 text-left min-w-0 cursor-pointer"
                >
                  <div className="w-28 shrink-0 rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1.5 text-center">
                    <p className="text-xs font-mono tabular-nums font-bold text-blue-800">
                      {formatDateAR(c.scheduledDate)}
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-blue-600">
                      {c.scheduledTime ? `${c.scheduledTime} hs` : '—'}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F172A] truncate">{c.fullName}</p>
                    <p className="text-xs text-[#475569] truncate">
                      {c.vacancyTitle} · {c.stageName}
                      {c.scheduledLocation ? ` · ${c.scheduledLocation}` : ''}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  {c.calendarEventLink && (
                    <a
                      href={c.calendarEventLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 h-8 text-xs font-medium text-[#334155] border border-[#E2E8F0] rounded-lg hover:bg-white"
                    >
                      Calendar <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {canEdit && vac && (
                    <button
                      type="button"
                      onClick={() => onSendWhatsAppReminder(c, vac)}
                      className="inline-flex items-center gap-1.5 px-3 h-8 text-xs font-medium text-white bg-[#16A34A] hover:bg-[#15803D] rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      WhatsApp
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
