import {
  Building2,
  ExternalLink,
  GitMerge,
  Globe,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import { searchCompanyContactOnline } from '../aiApi';
import { makeId, ReferenceCompany, ReferenceContact } from '../types';

interface ReferencesDirectoryViewProps {
  companies: ReferenceCompany[];
  canEdit: boolean;
  onSaveCompany: (params: {
    id?: string;
    name: string;
    contacts: ReferenceContact[];
    aliases?: string[];
  }) => Promise<void>;
  onDeleteCompany: (companyId: string) => void;
  onMergeCompanies: (targetCompanyId: string, sourceCompanyId: string) => Promise<void>;
}

export function ReferencesDirectoryView({
  companies,
  canEdit,
  onSaveCompany,
  onDeleteCompany,
  onMergeCompanies,
}: ReferencesDirectoryViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newContactName, setNewContactName] = useState('');
  const [newContactSector, setNewContactSector] = useState('');
  const [newContactEmail, setNewContactEmail] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');

  // Merge state
  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergeTargetId, setMergeTargetId] = useState('');
  const [mergeSourceId, setMergeSourceId] = useState('');
  const [merging, setMerging] = useState(false);

  // Add contact inline state
  const [addingContactFor, setAddingContactFor] = useState<string | null>(null);
  const [inlineContact, setInlineContact] = useState({ name: '', sector: '', email: '', phone: '' });

  // Web search results per company
  const [webLoadingId, setWebLoadingId] = useState<string | null>(null);
  const [webResults, setWebResults] = useState<
    Record<string, { summary: string; sources: Array<{ url: string; title?: string }> }>
  >({});

  const filtered = companies.filter((co) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      co.name.toLowerCase().includes(q) ||
      (co.aliases || []).some((a) => a.toLowerCase().includes(q)) ||
      co.contacts.some(
        (cnt) =>
          cnt.name.toLowerCase().includes(q) ||
          (cnt.email || '').toLowerCase().includes(q) ||
          (cnt.sector || '').toLowerCase().includes(q)
      )
    );
  });

  const handleCreateCompany = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCompanyName.trim()) return;
    const contacts: ReferenceContact[] =
      newContactName.trim() || newContactEmail.trim() || newContactPhone.trim()
        ? [
            {
              id: makeId('cnt'),
              name: newContactName.trim() || 'Contacto RRHH',
              sector: newContactSector.trim(),
              email: newContactEmail.trim(),
              phone: newContactPhone.trim(),
              source: 'manual',
            },
          ]
        : [];
    await onSaveCompany({ name: newCompanyName.trim(), contacts });
    setNewCompanyName('');
    setNewContactName('');
    setNewContactSector('');
    setNewContactEmail('');
    setNewContactPhone('');
    setShowCreate(false);
  };

  const handleAddInlineContact = async (co: ReferenceCompany) => {
    if (!inlineContact.name.trim() && !inlineContact.email.trim() && !inlineContact.phone.trim()) return;
    const nextContacts: ReferenceContact[] = [
      ...co.contacts,
      {
        id: makeId('cnt'),
        name: inlineContact.name.trim() || 'Contacto',
        sector: inlineContact.sector.trim(),
        email: inlineContact.email.trim(),
        phone: inlineContact.phone.trim(),
        source: 'manual',
      },
    ];
    await onSaveCompany({ id: co.id, name: co.name, contacts: nextContacts, aliases: co.aliases });
    setInlineContact({ name: '', sector: '', email: '', phone: '' });
    setAddingContactFor(null);
  };

  const handleRemoveContact = async (co: ReferenceCompany, contactId: string) => {
    const nextContacts = co.contacts.filter((c) => c.id !== contactId);
    await onSaveCompany({ id: co.id, name: co.name, contacts: nextContacts, aliases: co.aliases });
  };

  const handleMergeSubmit = async () => {
    if (!mergeTargetId || !mergeSourceId || mergeTargetId === mergeSourceId) return;
    setMerging(true);
    try {
      await onMergeCompanies(mergeTargetId, mergeSourceId);
      setMergeOpen(false);
      setMergeTargetId('');
      setMergeSourceId('');
    } finally {
      setMerging(false);
    }
  };

  const handleWebSearch = async (co: ReferenceCompany) => {
    setWebLoadingId(co.id);
    const res = await searchCompanyContactOnline(co.name);
    setWebLoadingId(null);
    if (res.ok) {
      setWebResults((prev) => ({
        ...prev,
        [co.id]: { summary: res.webSummary || 'Sin resultados.', sources: res.sources || [] },
      }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0F172A]">Directorio de Referencias</h2>
          <p className="text-sm text-[#475569] mt-0.5">
            Empresas y contactos alimentados desde los Perfiles de candidatos. Permite múltiples contactos y unificar duplicados.
          </p>
        </div>
        {canEdit && (
          <div className="flex items-center gap-2 flex-wrap">
            {companies.length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  setMergeTargetId(companies[0]?.id || '');
                  setMergeSourceId(companies[1]?.id || '');
                  setMergeOpen(true);
                }}
                className="h-9 px-3.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-amber-100 cursor-pointer"
              >
                <GitMerge className="w-3.5 h-3.5" />
                Unificar empresas
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="h-9 px-4 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#0B3A47] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Nueva empresa
            </button>
          </div>
        )}
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Buscar empresa, alias o contacto..."
          className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#CBD5E1] bg-white text-sm"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center space-y-2">
          <Building2 className="w-8 h-8 text-[#0891B2] mx-auto" />
          <p className="font-display text-base font-semibold text-[#0F172A]">Sin empresas registradas</p>
          <p className="text-sm text-[#64748B]">
            Al cargar referencias laborales en el Perfil de un candidato o crearlas aquí, aparecerán en este directorio con autocompletado.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((co) => {
            const webInfo = webResults[co.id];
            return (
              <div key={co.id} className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display text-base font-bold text-[#0F172A]">{co.name}</h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-50 text-cyan-800 border border-cyan-200 tabular-nums">
                        {co.contacts.length} {co.contacts.length === 1 ? 'contacto' : 'contactos'}
                      </span>
                    </div>
                    {co.aliases && co.aliases.length > 0 && (
                      <p className="text-[11px] text-amber-700 mt-0.5">
                        Unificada con: {co.aliases.join(', ')}
                      </p>
                    )}
                  </div>
                  {canEdit && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={webLoadingId === co.id}
                        onClick={() => void handleWebSearch(co)}
                        className="h-7 px-2.5 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-800 text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-indigo-100 cursor-pointer disabled:opacity-50"
                        title="Buscar contacto general en internet con IA"
                      >
                        <Globe className="w-3 h-3" />
                        {webLoadingId === co.id ? 'Buscando...' : 'Buscar web'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCompany(co.id)}
                        className="h-7 w-7 rounded-lg text-[#64748B] hover:text-rose-600 hover:bg-rose-50 inline-flex items-center justify-center cursor-pointer"
                        aria-label="Eliminar empresa"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Web Search Grounding Info */}
                {webInfo && (
                  <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 text-xs text-indigo-950 space-y-1.5">
                    <p className="whitespace-pre-line">{webInfo.summary}</p>
                    {webInfo.sources.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {webInfo.sources.slice(0, 4).map((src) => (
                          <a
                            key={src.url}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:underline"
                          >
                            <ExternalLink className="w-3 h-3" />
                            {src.title || 'Fuente web'}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Multiple Contacts List */}
                <div className="space-y-2">
                  {co.contacts.map((cnt) => (
                    <div key={cnt.id} className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2.5 flex items-start justify-between gap-2">
                      <div className="min-w-0 text-xs space-y-0.5">
                        <div className="font-semibold text-[#0F172A]">
                          {cnt.name}
                          {cnt.sector && <span className="font-normal text-[#64748B]"> · {cnt.sector}</span>}
                        </div>
                        <div className="flex flex-wrap gap-3 text-[#475569]">
                          {cnt.email && (
                            <span className="inline-flex items-center gap-1">
                              <Mail className="w-3 h-3 text-cyan-700" />
                              {cnt.email}
                            </span>
                          )}
                          {cnt.phone && (
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Phone className="w-3 h-3 text-emerald-700" />
                              {cnt.phone}
                            </span>
                          )}
                        </div>
                      </div>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => void handleRemoveContact(co, cnt.id)}
                          className="text-[#94A3B8] hover:text-rose-600 cursor-pointer p-1"
                          aria-label="Eliminar contacto"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Inline Add Contact */}
                {canEdit && (addingContactFor === co.id ? (
                  <div className="p-3 rounded-xl border border-cyan-200 bg-cyan-50/40 space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Nombre"
                        value={inlineContact.name}
                        onChange={(e) => setInlineContact((p) => ({ ...p, name: e.target.value }))}
                        className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Sector (ej: RRHH)"
                        value={inlineContact.sector}
                        onChange={(e) => setInlineContact((p) => ({ ...p, sector: e.target.value }))}
                        className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                      />
                      <input
                        type="email"
                        placeholder="Mail"
                        value={inlineContact.email}
                        onChange={(e) => setInlineContact((p) => ({ ...p, email: e.target.value }))}
                        className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Teléfono"
                        value={inlineContact.phone}
                        onChange={(e) => setInlineContact((p) => ({ ...p, phone: e.target.value }))}
                        className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-mono"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setAddingContactFor(null)}
                        className="h-7 px-2.5 rounded text-xs text-[#475569] hover:bg-white cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleAddInlineContact(co)}
                        className="h-7 px-3 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold cursor-pointer"
                      >
                        Guardar contacto
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setAddingContactFor(co.id);
                      setInlineContact({ name: '', sector: '', email: '', phone: '' });
                    }}
                    className="text-xs font-semibold text-[#0F4C5C] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Agregar otro contacto a esta empresa
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Company Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-[#E2E8F0] overflow-hidden">
            <div className="px-5 py-4 bg-[#0F4C5C] text-white flex items-center justify-between">
              <h3 className="font-display text-base font-semibold">Nueva empresa de referencia</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateCompany} className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Nombre de la empresa *</label>
                <input
                  type="text"
                  required
                  value={newCompanyName}
                  onChange={(e) => setNewCompanyName(e.target.value)}
                  placeholder="Ej: Mc Donald"
                  className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={newContactName}
                  onChange={(e) => setNewContactName(e.target.value)}
                  placeholder="Nombre contacto"
                  className="h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs"
                />
                <input
                  type="text"
                  value={newContactSector}
                  onChange={(e) => setNewContactSector(e.target.value)}
                  placeholder="Sector (ej: RRHH)"
                  className="h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs"
                />
                <input
                  type="email"
                  value={newContactEmail}
                  onChange={(e) => setNewContactEmail(e.target.value)}
                  placeholder="Mail"
                  className="h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs"
                />
                <input
                  type="text"
                  value={newContactPhone}
                  onChange={(e) => setNewContactPhone(e.target.value)}
                  placeholder="Teléfono"
                  className="h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs font-mono"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs font-medium cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold cursor-pointer"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Merge Two Companies Modal */}
      {mergeOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-[#E2E8F0] overflow-hidden">
            <div className="px-5 py-4 bg-amber-500 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GitMerge className="w-4 h-4" />
                <h3 className="font-display text-base font-semibold">Unificar empresas duplicadas</h3>
              </div>
              <button type="button" onClick={() => setMergeOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs text-[#475569]">
                Ejemplo: unificá <strong>"Mac Donals"</strong> dentro de <strong>"Mc Donald"</strong>. Todos los contactos se combinan y se actualizan los Perfiles de candidatos.
              </p>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Empresa principal (se conserva)</label>
                <select
                  value={mergeTargetId}
                  onChange={(e) => setMergeTargetId(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm"
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.contacts.length} contactos)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Empresa duplicada (se fusiona y elimina)</label>
                <select
                  value={mergeSourceId}
                  onChange={(e) => setMergeSourceId(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm"
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.contacts.length} contactos)
                    </option>
                  ))}
                </select>
              </div>
              {mergeTargetId === mergeSourceId && (
                <p className="text-xs text-rose-600">Elige dos empresas distintas para unificar.</p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMergeOpen(false)}
                  className="h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs font-medium cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={merging || !mergeTargetId || !mergeSourceId || mergeTargetId === mergeSourceId}
                  onClick={() => void handleMergeSubmit()}
                  className="h-9 px-4 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
                >
                  {merging ? 'Unificando...' : 'Unificar empresas'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
