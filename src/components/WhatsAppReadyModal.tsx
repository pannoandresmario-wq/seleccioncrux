import { useState } from 'react';
import { Check, Copy, ExternalLink, X } from 'lucide-react';

interface WhatsAppReadyModalProps {
  open: boolean;
  candidateName: string;
  phone: string;
  message: string;
  waUrl: string;
  note?: string;
  onClose: () => void;
}

export function WhatsAppReadyModal({
  open,
  candidateName,
  phone,
  message,
  waUrl,
  note,
  onClose,
}: WhatsAppReadyModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-[#0F172A]/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-[#E2E8F0] rounded-xl w-full max-w-md overflow-hidden shadow-lg">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0]">
          <h2 className="text-base font-semibold text-[#0F172A]">WhatsApp listo</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-[#64748B] hover:text-[#0F172A] p-1 rounded cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-3">
          <p className="text-sm text-[#334155]">
            Para <span className="font-semibold text-[#0F172A]">{candidateName}</span>
            {phone ? <span className="text-[#64748B] font-mono text-xs ml-2">{phone}</span> : null}
          </p>

          {note && <p className="text-xs text-[#475569]">{note}</p>}

          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3 text-xs text-[#334155] whitespace-pre-line max-h-48 overflow-y-auto leading-relaxed">
            {message}
          </div>

          <div className="flex items-center gap-2 pt-2">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-2 h-10 px-4 text-sm font-medium text-white bg-[#16A34A] hover:bg-[#15803D] rounded-lg transition-colors whitespace-nowrap"
            >
              Abrir WhatsApp
              <ExternalLink className="w-4 h-4" />
            </a>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 text-sm font-medium text-[#334155] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="w-4 h-4 text-[#16A34A]" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copiado' : 'Copiar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
