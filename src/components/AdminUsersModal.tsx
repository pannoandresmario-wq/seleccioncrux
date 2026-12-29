import {
  CheckCircle2,
  Edit3,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import {
  formatDateAR,
  MANAGED_USER_ROLES,
  ManagedUser,
  ManagedUserRole,
  ManagedUserStatus,
  normalizeEmail,
} from '../types';

interface AdminUsersModalProps {
  open: boolean;
  users: ManagedUser[];
  primaryAdminEmail: string;
  onClose: () => void;
  onSaveUser: (data: {
    id?: string;
    displayName: string;
    email: string;
    role: ManagedUserRole;
    status: ManagedUserStatus;
    notes: string;
  }) => Promise<void>;
  onDeleteUser: (user: ManagedUser) => void;
}

export function AdminUsersModal({
  open,
  users,
  primaryAdminEmail,
  onClose,
  onSaveUser,
  onDeleteUser,
}: AdminUsersModalProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [formOpen, setFormOpen] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<ManagedUserRole>('reclutador');
  const [status, setStatus] = useState<ManagedUserStatus>('activo');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, searchTerm]);

  if (!open) return null;

  const openCreate = () => {
    setEditingId(undefined);
    setDisplayName('');
    setEmail('');
    setRole('reclutador');
    setStatus('activo');
    setNotes('');
    setError(null);
    setFormOpen(true);
  };

  const openEdit = (u: ManagedUser) => {
    setEditingId(u.id);
    setDisplayName(u.displayName);
    setEmail(u.email);
    setRole(u.role);
    setStatus(u.status);
    setNotes(u.notes || '');
    setError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = displayName.trim();
    const cleanEmail = normalizeEmail(email);
    if (!cleanName) {
      setError('Ingresa el nombre del usuario.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Ingresa un correo electrónico válido.');
      return;
    }
    const duplicate = users.find((u) => normalizeEmail(u.email) === cleanEmail && u.id !== editingId);
    if (duplicate) {
      setError('Ya existe un usuario registrado con ese correo.');
      return;
    }

    setSaving(true);
    try {
      await onSaveUser({
        id: editingId,
        displayName: cleanName,
        email: cleanEmail,
        role,
        status,
        notes: notes.trim().slice(0, 500),
      });
      setFormOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el usuario.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggleStatus = async (u: ManagedUser) => {
    const isPrimary = normalizeEmail(u.email) === normalizeEmail(primaryAdminEmail);
    if (isPrimary && u.status === 'activo') return;
    await onSaveUser({
      id: u.id,
      displayName: u.displayName,
      email: u.email,
      role: u.role,
      status: u.status === 'activo' ? 'suspendido' : 'activo',
      notes: u.notes || '',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-4xl bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#0F172A] to-[#0F4C5C] text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-cyan-200" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold leading-tight">
                Panel de Administración
              </h2>
              <p className="text-xs text-cyan-100/90">
                Gestión de usuarios, roles y estados de acceso en SeleccionCrux.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
            aria-label="Cerrar panel de administración"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar usuario por nombre, correo o rol..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#CBD5E1] text-sm"
              />
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="h-9 px-4 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#0B3A47] inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              Nuevo usuario
            </button>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs text-[#475569] bg-slate-50 border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 space-y-1">
              <p>
                Cada usuario ingresa con el botón <strong>Iniciar sesión</strong> usando su cuenta de Google (debe coincidir exactamente con el correo cargado aquí). No se usa contraseña propia.
              </p>
              <p className="text-[#64748B]">
                Para que un usuario vea una búsqueda, agregalo también en <strong>Roles / responsables</strong> dentro de la vacante. Si Google bloquea una cuenta nueva, habilitala como usuario de prueba en Google Cloud OAuth.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
              <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-indigo-900">
                <p className="font-bold">Administrador</p>
                <p className="text-indigo-800/80 mt-0.5">Acceso total y gestión de usuarios.</p>
              </div>
              <div className="rounded-lg border border-cyan-200 bg-cyan-50/70 px-3 py-2 text-cyan-900">
                <p className="font-bold">Reclutador</p>
                <p className="text-cyan-800/80 mt-0.5">Gestiona vacantes, pipeline, mensajes y agenda.</p>
              </div>
              <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-blue-900">
                <p className="font-bold">Entrevistador</p>
                <p className="text-blue-800/80 mt-0.5">Consulta vacantes asignadas y carga feedback.</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-slate-800">
                <p className="font-bold">Solo lectura</p>
                <p className="text-slate-600 mt-0.5">Visualiza información sin realizar cambios.</p>
              </div>
            </div>
          </div>

          {/* Create / Edit Form */}
          {formOpen && (
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-cyan-200 bg-cyan-50/40 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[#0F172A]">
                  {editingId ? 'Editar usuario' : 'Agregar nuevo usuario'}
                </h3>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="text-xs font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                >
                  Cancelar
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Nombre completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ej: Sofía Morales"
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Correo electrónico (cuenta Google) *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="usuario@empresa.com"
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Rol
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as ManagedUserRole)}
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm"
                  >
                    {MANAGED_USER_ROLES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Estado
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ManagedUserStatus)}
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm"
                  >
                    <option value="activo">Activo</option>
                    <option value="suspendido">Suspendido</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Notas internas (opcional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Área, sucursal o permisos asignados..."
                  className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm"
                />
              </div>

              {error && (
                <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="h-9 px-3.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-medium text-[#334155] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 px-4 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Agregar usuario'}
                </button>
              </div>
            </form>
          )}

          {/* Users Table */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden">
            {filtered.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="text-sm font-semibold text-[#0F172A]">
                  {users.length === 0
                    ? 'Aún no hay usuarios cargados'
                    : 'No se encontraron usuarios con ese criterio'}
                </p>
                <p className="text-xs text-[#64748B]">
                  Usá el botón “Nuevo usuario” para sumar miembros a tu equipo.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold text-[#475569] uppercase tracking-wider">
                      <th className="px-4 py-3">Usuario</th>
                      <th className="px-4 py-3">Rol</th>
                      <th className="px-4 py-3">Estado</th>
                      <th className="px-4 py-3">Alta</th>
                      <th className="px-4 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-sm">
                    {filtered.map((u) => {
                      const roleMeta =
                        MANAGED_USER_ROLES.find((r) => r.id === u.role) || MANAGED_USER_ROLES[1];
                      const isPrimary =
                        normalizeEmail(u.email) === normalizeEmail(primaryAdminEmail);
                      return (
                        <tr key={u.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-[#0F172A] flex items-center gap-2">
                              <span>{u.displayName}</span>
                              {isPrimary && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-800">
                                  Principal
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#64748B]">{u.email}</div>
                            {u.notes && (
                              <div className="text-[11px] text-[#475569] mt-0.5">{u.notes}</div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${roleMeta.badgeClass}`}
                            >
                              {roleMeta.label}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                                u.status === 'activo'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  u.status === 'activo' ? 'bg-emerald-500' : 'bg-rose-500'
                                }`}
                              />
                              {u.status === 'activo' ? 'Activo' : 'Suspendido'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#64748B] tabular-nums">
                            {formatDateAR(u.createdAt)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              {!isPrimary && (
                                <button
                                  type="button"
                                  onClick={() => void handleQuickToggleStatus(u)}
                                  className="h-8 w-8 rounded-lg border border-[#E2E8F0] text-[#475569] hover:bg-slate-100 inline-flex items-center justify-center cursor-pointer"
                                  title={u.status === 'activo' ? 'Suspender acceso' : 'Reactivar acceso'}
                                >
                                  {u.status === 'activo' ? (
                                    <UserX className="w-3.5 h-3.5" />
                                  ) : (
                                    <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                                  )}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEdit(u)}
                                className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#334155] hover:bg-white inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                Editar
                              </button>
                              {!isPrimary && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteUser(u)}
                                  className="h-8 w-8 rounded-lg border border-[#E2E8F0] text-[#64748B] hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 inline-flex items-center justify-center cursor-pointer"
                                  title="Eliminar usuario"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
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
      </div>
    </div>
  );
}
