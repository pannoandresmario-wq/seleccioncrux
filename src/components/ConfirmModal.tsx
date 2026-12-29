import { ReactNode } from 'react';
import { X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  details?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  details,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#0F172A]/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-[#E2E8F0] rounded-xl w-full max-w-md overflow-hidden shadow-lg">
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#E2E8F0]">
          <h2 className="text-sm font-semibold text-[#0F172A]">{title}</h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="text-[#64748B] hover:text-[#0F172A] p-1 rounded cursor-pointer disabled:opacity-50"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-3">
          <p className="text-sm text-[#475569]">{description}</p>
          {details && (
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3 text-xs text-[#334155] space-y-1.5 max-h-48 overflow-y-auto">
              {details}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0]">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="px-3.5 h-9 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F1F5F9] cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`px-4 h-9 text-xs font-medium text-white rounded-lg cursor-pointer disabled:opacity-60 whitespace-nowrap ${
              danger
                ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                : 'bg-[#0F4C5C] hover:bg-[#0B3A47]'
            }`}
          >
            {busy ? 'Enviando...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
