import { useMemo, useState, type FormEvent } from 'react';
import { Download, Eye, Printer, ScanBarcode } from 'lucide-react';
import { downloadAssetLabelPng } from '../lib/labelDownload';
import { ASSET_CATEGORIES, type AssetRecord } from '../types';
import { AssetTagCard } from './AssetTagModal';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface LabelsBatchViewProps {
  token: string;
  assets: AssetRecord[];
  onUnauthorized: () => void;
}

export function LabelsBatchView({ token, assets, onUnauthorized }: LabelsBatchViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [downloadCode, setDownloadCode] = useState('');
  const [downloadMessage, setDownloadMessage] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [inspectedAsset, setInspectedAsset] = useState<AssetRecord | null>(null);

  const locations = useMemo(() => {
    const set = new Set<string>();
    for (const a of assets) {
      if (a.location) set.add(a.location);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt'));
  }, [assets]);

  const filtered = useMemo(() => {
    return assets.filter((a) => {
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (locationFilter !== 'all' && a.location !== locationFilter) return false;
      return true;
    });
  }, [assets, categoryFilter, locationFilter]);

  async function handleDownloadAsset(asset: AssetRecord) {
    setDownloadMessage(null);
    setDownloadingId(asset.id);
    try {
      await downloadAssetLabelPng(asset);
      setDownloadMessage({ type: 'ok', text: `Etiqueta ${asset.code} baixada em PNG.` });
    } catch (err) {
      setDownloadMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao baixar a etiqueta.',
      });
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleQuickDownload(e: FormEvent) {
    e.preventDefault();
    setDownloadMessage(null);
    const normalized = downloadCode.trim().toUpperCase().replace(/\*/g, '');
    if (!normalized) {
      setDownloadMessage({ type: 'err', text: 'Indique o código da etiqueta para baixar.' });
      return;
    }
    const found = assets.find((a) => a.code.toUpperCase() === normalized);
    if (!found) {
      setDownloadMessage({
        type: 'err',
        text: `Nenhum património encontrado com o código ${normalized}.`,
      });
      return;
    }
    await handleDownloadAsset(found);
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-msc-border pb-5">
        <div>
          <h2 className="text-lg font-semibold text-msc-ink">Etiquetas de património</h2>
          <p className="mt-0.5 text-xs text-msc-muted">
            Baixe etiquetas individuais em imagem PNG, leia o código de barras para consultar o bem
            ou imprima em lote.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setInspectedAsset(null);
              setScannerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-msc-navy bg-white border border-msc-border hover:bg-msc-canvas rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ScanBarcode className="w-3.5 h-3.5" />
            <span>Ler etiqueta</span>
          </button>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filtrar etiquetas por categoria"
            className="h-9 px-2.5 text-xs bg-white border border-msc-border rounded-sm text-msc-ink"
          >
            <option value="all">Todas as categorias</option>
            {ASSET_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            aria-label="Filtrar etiquetas por localização"
            className="h-9 px-2.5 text-xs bg-white border border-msc-border rounded-sm text-msc-ink"
          >
            <option value="all">Todas as localizações</option>
            {locations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 h-9 px-4 text-xs font-semibold text-white bg-msc-navy hover:bg-msc-indigo disabled:opacity-50 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir {filtered.length} etiqueta(s)</span>
          </button>
        </div>
      </div>

      {/* Dedicated field to download a label by code */}
      <form
        onSubmit={handleQuickDownload}
        className="no-print bg-white border border-msc-border rounded-sm p-4 flex flex-col sm:flex-row sm:items-end gap-3"
      >
        <div className="flex-1">
          <label
            htmlFor="download-label-code"
            className="block text-xs font-medium text-msc-muted mb-1.5"
          >
            Baixar etiqueta por código
          </label>
          <input
            id="download-label-code"
            type="text"
            list="msc-asset-codes-list"
            value={downloadCode}
            onChange={(e) => setDownloadCode(e.target.value.toUpperCase())}
            placeholder="Ex.: MSC-INF-0001"
            className="w-full h-10 px-3 text-sm font-mono uppercase bg-white border border-msc-border rounded-sm text-msc-ink placeholder:text-[#8b90a8] focus:outline-none focus:border-msc-indigo"
          />
          <datalist id="msc-asset-codes-list">
            {assets.map((a) => (
              <option key={a.id} value={a.code}>
                {a.designation}
              </option>
            ))}
          </datalist>
        </div>
        <button
          type="submit"
          disabled={assets.length === 0 || downloadingId !== null}
          className="inline-flex items-center justify-center gap-2 h-10 px-4 text-xs font-semibold text-white bg-msc-navy hover:bg-msc-indigo disabled:opacity-50 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Baixar etiqueta</span>
        </button>
      </form>

      {downloadMessage && (
        <p
          role={downloadMessage.type === 'err' ? 'alert' : 'status'}
          className={`no-print text-xs px-3.5 py-2 border rounded-sm ${
            downloadMessage.type === 'err'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
          }`}
        >
          {downloadMessage.text}
        </p>
      )}

      {filtered.length === 0 ? (
        <div className="bg-white border border-msc-border rounded-sm px-6 py-14 text-center">
          <p className="text-sm font-medium text-msc-ink">
            {assets.length === 0
              ? 'Ainda não há bens registados para gerar etiquetas.'
              : 'Nenhuma etiqueta corresponde aos filtros atuais.'}
          </p>
        </div>
      ) : (
        <div className="print-only-area grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((asset) => (
            <div key={asset.id} className="space-y-2">
              <AssetTagCard asset={asset} />
              <div className="no-print flex items-center justify-between gap-2 text-xs">
                <span className="text-msc-muted truncate">{asset.designation}</span>
                <div className="inline-flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setInspectedAsset(asset);
                      setScannerOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 text-msc-muted hover:text-msc-ink border border-msc-border bg-white rounded-sm cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    <span>Ficha</span>
                  </button>
                  <button
                    type="button"
                    disabled={downloadingId === asset.id}
                    onClick={() => handleDownloadAsset(asset)}
                    className="inline-flex items-center gap-1 px-2 py-1 font-medium text-msc-navy border border-msc-border bg-white hover:bg-msc-canvas rounded-sm cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3 h-3" />
                    <span>{downloadingId === asset.id ? 'A gerar...' : 'Baixar PNG'}</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {scannerOpen && (
        <BarcodeScannerModal
          token={token}
          assets={assets}
          initialAsset={inspectedAsset}
          onClose={() => {
            setScannerOpen(false);
            setInspectedAsset(null);
          }}
          onUnauthorized={onUnauthorized}
        />
      )}
    </div>
  );
}
