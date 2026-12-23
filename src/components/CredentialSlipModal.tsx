import { useState } from 'react';
import { Check, Copy, Printer, X } from 'lucide-react';
import { formatDateTimePt } from '../lib/format';
import { USER_ROLE_LABELS, type CredentialSlip } from '../types';

interface CredentialSlipModalProps {
  slip: CredentialSlip;
  onClose: () => void;
}

export function CredentialSlipModal({ slip, onClose }: CredentialSlipModalProps) {
  const [copied, setCopied] = useState(false);

  const shareText = [
    'Igreja Adventista do Sétimo Dia — Missão Sul de Luanda e Cabinda',
    'Plataforma de Registo de Património (MSC)',
    '---',
    `Nome: ${slip.fullName}`,
    `Departamento: ${slip.department}`,
    `Perfil: ${USER_ROLE_LABELS[slip.role]}`,
    `Utilizador: ${slip.username}`,
    `Palavra-passe temporária: ${slip.temporaryPassword}`,
    slip.mustChangePassword
      ? 'Nota: Deverá alterar a palavra-passe no primeiro acesso.'
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0d1c]/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="credential-slip-title"
    >
      <div className="w-full max-w-md bg-white border border-msc-border rounded-md shadow-xl overflow-hidden">
        <div className="no-print flex items-center justify-between gap-4 px-5 py-3.5 border-b border-msc-border">
          <h2 id="credential-slip-title" className="text-sm font-semibold text-msc-ink">
            {slip.reason === 'criacao'
              ? 'Credenciais emitidas'
              : 'Palavra-passe temporária redefinida'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar comprovativo"
            className="p-1.5 text-msc-muted hover:text-msc-ink cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="print-only-area p-6 space-y-4">
          <div className="flex items-center gap-3 border-b border-msc-border pb-3">
            <img
              src="/assets/aistudio/logo-iasd-preto__2__afde1eee.webp"
              alt="Igreja Adventista do Sétimo Dia"
              referrerPolicy="no-referrer"
              className="w-11 h-11 object-contain shrink-0"
            />
            <div>
              <p className="text-[11px] uppercase tracking-[0.08em] text-msc-muted font-medium">
                Igreja Adventista do Sétimo Dia
              </p>
              <p className="text-sm font-semibold text-msc-ink">
                Missão Sul de Luanda e Cabinda · Departamento de T.I.
              </p>
              <p className="mt-0.5 text-xs text-msc-muted">
                Emitido em {formatDateTimePt(slip.issuedAt)}
              </p>
            </div>
          </div>

          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-msc-muted">Nome</dt>
              <dd className="font-medium text-msc-ink text-right">{slip.fullName}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-msc-muted">Departamento</dt>
              <dd className="text-msc-ink text-right">{slip.department}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-msc-muted">Perfil</dt>
              <dd className="text-msc-ink text-right">{USER_ROLE_LABELS[slip.role]}</dd>
            </div>
            <div className="pt-2 border-t border-msc-border">
              <dt className="text-xs text-msc-muted">Utilizador</dt>
              <dd className="mt-1 font-mono text-base font-semibold text-msc-navy bg-msc-canvas border border-msc-border px-3 py-2 rounded-sm select-all">
                {slip.username}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-msc-muted">Palavra-passe temporária</dt>
              <dd className="mt-1 font-mono text-base font-semibold text-msc-navy bg-msc-canvas border border-msc-border px-3 py-2 rounded-sm select-all">
                {slip.temporaryPassword}
              </dd>
            </div>
          </dl>

          <p className="text-xs text-msc-muted leading-relaxed pt-1">
            Esta palavra-passe é apresentada apenas uma vez e não volta a ficar visível no sistema.
            {slip.mustChangePassword
              ? ' No primeiro acesso, o utilizador será solicitado a definir a sua própria palavra-passe.'
              : ''}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center justify-end gap-2.5 px-5 py-3.5 border-t border-msc-border bg-[#fafbfe]">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-msc-ink bg-white border border-msc-border hover:bg-msc-canvas rounded-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copiado' : 'Copiar credenciais'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-msc-ink bg-white border border-msc-border hover:bg-msc-canvas rounded-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-msc-navy hover:bg-msc-indigo rounded-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
}
