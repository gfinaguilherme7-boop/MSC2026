import { useState } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { formatDatePt, formatKz } from '../lib/format';
import { downloadAssetLabelPng } from '../lib/labelDownload';
import type { AssetRecord } from '../types';
import { BarcodeSvg } from './BarcodeSvg';

interface AssetTagModalProps {
  asset: AssetRecord;
  onClose: () => void;
}

export function AssetTagCard({ asset }: { asset: AssetRecord }) {
  return (
    <div className="print-break-avoid bg-white border border-msc-border print:border-dashed print:border-slate-300 rounded-sm overflow-hidden">
      <div className="w-full aspect-[355/158] bg-white flex flex-col justify-between pb-[5%]">
        {/* Official header cropped cleanly above the reference divider line (rows 0–58 of 158) */}
        <div className="relative w-full aspect-[355/58] overflow-hidden shrink-0">
          <img
            src="/assets/aistudio/Prancheta_1_2660ea7b.png"
            alt="Igreja Adventista do Sétimo Dia — Missão Sul de Luanda e Cabinda"
            referrerPolicy="no-referrer"
            className="absolute top-0 left-0 w-full h-auto max-w-none select-none"
          />
        </div>

        {/* Crisp horizontal divider line */}
        <div className="mx-[6%] border-t-[1.5px] border-[#111322] shrink-0" />

        {/* Asset code + centered barcode matching Prancheta_1 layout */}
        <div className="flex-1 flex flex-col items-center justify-center px-[10%] pt-1">
          <p className="font-display tabular-nums text-[clamp(18px,2.2vw,24px)] font-bold tracking-[0.02em] leading-none text-[#05060f]">
            {asset.code}
          </p>
          <div className="mt-[4%] w-[86%] h-[42%]">
            <BarcodeSvg value={asset.code} height={52} className="w-full h-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function AssetTagModal({ asset, onClose }: AssetTagModalProps) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  async function handleDownload() {
    setDownloadError(null);
    setDownloading(true);
    try {
      await downloadAssetLabelPng(asset);
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : 'Não foi possível baixar a etiqueta.',
      );
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0d1c]/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="asset-tag-title"
    >
      <div className="w-full max-w-[480px] bg-white border border-msc-border rounded-md shadow-xl overflow-hidden">
        <div className="no-print flex items-center justify-between gap-4 px-5 py-3.5 border-b border-msc-border">
          <h2 id="asset-tag-title" className="text-sm font-semibold text-msc-ink">
            Etiqueta de património
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar etiqueta"
            className="p-1.5 text-msc-muted hover:text-msc-ink transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="print-only-area p-6 bg-msc-canvas">
          <AssetTagCard asset={asset} />

          {/* Context details shown only on screen, never printed on the sticker */}
          <dl className="no-print mt-4 pt-3 border-t border-msc-border grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
            <div className="col-span-2">
              <dt className="text-msc-muted">Designação</dt>
              <dd className="font-medium text-msc-ink truncate">{asset.designation}</dd>
            </div>
            <div>
              <dt className="text-msc-muted">Localização</dt>
              <dd className="text-msc-ink truncate">{asset.location}</dd>
            </div>
            <div>
              <dt className="text-msc-muted">Aquisição</dt>
              <dd className="font-mono tabular-nums text-msc-ink">
                {formatDatePt(asset.acquisitionDate)}
              </dd>
            </div>
            <div>
              <dt className="text-msc-muted">Responsável</dt>
              <dd className="text-msc-ink truncate">{asset.responsible}</dd>
            </div>
            <div>
              <dt className="text-msc-muted">Valor</dt>
              <dd className="font-mono tabular-nums text-msc-ink">
                {asset.valueKz > 0 ? formatKz(asset.valueKz) : '—'}
              </dd>
            </div>
          </dl>

          {downloadError && (
            <p className="no-print mt-3 text-xs text-rose-700" role="alert">
              {downloadError}
            </p>
          )}
        </div>

        <div className="no-print flex flex-wrap items-center justify-end gap-2.5 px-5 py-3.5 border-t border-msc-border bg-white">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium text-msc-muted hover:text-msc-ink transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Fechar
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-msc-navy bg-white border border-msc-border hover:bg-msc-canvas disabled:opacity-60 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{downloading ? 'A gerar PNG...' : 'Baixar etiqueta'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-msc-navy hover:bg-msc-indigo rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir</span>
          </button>
        </div>
      </div>
    </div>
  );
}
