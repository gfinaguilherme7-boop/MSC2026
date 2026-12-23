import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Camera, CameraOff, Download, Printer, ScanBarcode, Search, X } from 'lucide-react';
import { apiRequest, ApiError } from '../lib/api';
import { formatDatePt, formatKz } from '../lib/format';
import { downloadAssetLabelPng } from '../lib/labelDownload';
import type { AssetRecord } from '../types';
import { AssetTagCard } from './AssetTagModal';

interface BarcodeScannerModalProps {
  token: string;
  assets: AssetRecord[];
  initialAsset?: AssetRecord | null;
  onClose: () => void;
  onUnauthorized: () => void;
}

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

interface BarcodeDetectorCtor {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
}

function getBarcodeDetectorCtor(): BarcodeDetectorCtor | null {
  if (typeof window === 'undefined') return null;
  const ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
  return typeof ctor === 'function' ? ctor : null;
}

function statusClass(status: AssetRecord['status']): string {
  switch (status) {
    case 'Operacional':
      return 'text-emerald-700';
    case 'Em manutenção':
      return 'text-amber-700';
    case 'Avariado':
      return 'text-rose-700';
    case 'Em reserva':
      return 'text-msc-indigo';
    default:
      return 'text-msc-muted';
  }
}

export function BarcodeScannerModal({
  token,
  assets,
  initialAsset = null,
  onClose,
  onUnauthorized,
}: BarcodeScannerModalProps) {
  const [codeInput, setCodeInput] = useState(initialAsset?.code ?? '');
  const [foundAsset, setFoundAsset] = useState<AssetRecord | null>(initialAsset);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Camera state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraHint, setCameraHint] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [downloading, setDownloading] = useState(false);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    if (!foundAsset) {
      inputRef.current?.focus();
    }
    return () => {
      stopCamera();
    };
  }, [foundAsset, stopCamera]);

  const lookupCode = useCallback(
    async (raw: string) => {
      const normalized = raw.trim().toUpperCase().replace(/\*/g, '');
      if (!normalized) {
        setError('Escaneie ou digite o código da etiqueta.');
        return;
      }
      setError(null);
      setCodeInput(normalized);

      // Fast path from already loaded assets
      const localMatch = assets.find((a) => a.code.toUpperCase() === normalized);
      if (localMatch) {
        stopCamera();
        setFoundAsset(localMatch);
        return;
      }

      setSearching(true);
      try {
        const res = await apiRequest<{ asset: AssetRecord }>(
          `/api/assets/code/${encodeURIComponent(normalized)}`,
          { token },
        );
        stopCamera();
        setFoundAsset(res.asset);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          stopCamera();
          onUnauthorized();
          return;
        }
        setFoundAsset(null);
        setError(
          err instanceof ApiError
            ? err.message
            : `Nenhum património encontrado com o código ${normalized}.`,
        );
      } finally {
        setSearching(false);
      }
    },
    [assets, token, stopCamera, onUnauthorized],
  );

  async function startCamera() {
    setError(null);
    setCameraHint(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraHint(
        'Este navegador não disponibiliza acesso à câmara. Utilize um leitor USB/Bluetooth ou digite o código.',
      );
      return;
    }

    const Detector = getBarcodeDetectorCtor();
    if (!Detector) {
      setCameraHint(
        'A leitura automática por câmara não é suportada neste navegador. Utilize o campo abaixo com um leitor USB/Bluetooth ou digite o código da etiqueta.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      window.requestAnimationFrame(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        video.play().catch(() => {
          // Autoplay handled by muted inline attributes
        });

        let detector: BarcodeDetectorLike;
        try {
          detector = new Detector({ formats: ['code_39', 'code_128', 'qr_code'] });
        } catch {
          detector = new Detector();
        }

        let busy = false;
        const scanLoop = () => {
          if (!streamRef.current || !videoRef.current) return;
          if (videoRef.current.readyState >= 2 && !busy) {
            busy = true;
            detector
              .detect(videoRef.current)
              .then((codes) => {
                const value = codes.find((c) => typeof c.rawValue === 'string' && c.rawValue.trim())
                  ?.rawValue;
                if (value) {
                  lookupCode(value);
                  return;
                }
              })
              .catch(() => {
                // Ignore transient decode errors
              })
              .finally(() => {
                busy = false;
              });
          }
          rafRef.current = window.requestAnimationFrame(scanLoop);
        };
        rafRef.current = window.requestAnimationFrame(scanLoop);
      });
    } catch {
      stopCamera();
      setCameraHint(
        'Permissão da câmara recusada ou indisponível. Pode ler com leitor USB/Bluetooth ou digitar o código acima.',
      );
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    lookupCode(codeInput);
  }

  async function handleDownloadLabel() {
    if (!foundAsset) return;
    setDownloading(true);
    setError(null);
    try {
      await downloadAssetLabelPng(foundAsset);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao baixar a etiqueta.');
    } finally {
      setDownloading(false);
    }
  }

  function resetScan() {
    setFoundAsset(null);
    setCodeInput('');
    setError(null);
    setCameraHint(null);
    window.setTimeout(() => inputRef.current?.focus(), 40);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0d1c]/65 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scanner-modal-title"
    >
      <div className="w-full max-w-xl bg-white border border-msc-border rounded-md shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="no-print flex items-center justify-between gap-4 px-5 py-3.5 border-b border-msc-border shrink-0">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-msc-ink">
            <ScanBarcode className="w-4 h-4 text-msc-navy" />
            <h2 id="scanner-modal-title">
              {foundAsset ? `Património · ${foundAsset.code}` : 'Ler código de barras da etiqueta'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Fechar leitor"
            className="p-1.5 text-msc-muted hover:text-msc-ink cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-6 space-y-5 flex-1">
          {!foundAsset ? (
            <>
              <form onSubmit={handleFormSubmit} className="space-y-3">
                <label htmlFor="scan-code-input" className="block text-xs font-medium text-msc-muted">
                  Aponte o leitor de código de barras ou digite o código da etiqueta
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-msc-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={inputRef}
                      id="scan-code-input"
                      type="text"
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                      placeholder="Ex.: MSC-INF-0001"
                      className="w-full h-11 pl-9 pr-3 text-sm font-mono uppercase bg-white border border-msc-border rounded-sm text-msc-ink placeholder:text-[#8b90a8] focus:outline-none focus:border-msc-navy"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={searching}
                    className="h-11 px-4 text-xs font-semibold text-white bg-msc-navy hover:bg-msc-indigo disabled:opacity-60 rounded-sm cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {searching ? 'A procurar...' : 'Consultar'}
                  </button>
                </div>
              </form>

              {error && (
                <div
                  role="alert"
                  className="border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800 rounded-sm"
                >
                  {error}
                </div>
              )}

              <div className="border-t border-msc-border pt-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-medium text-msc-ink">Leitura pela câmara</p>
                  {cameraActive ? (
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 border border-msc-border bg-white hover:bg-msc-canvas rounded-sm cursor-pointer"
                    >
                      <CameraOff className="w-3.5 h-3.5" />
                      <span>Parar câmara</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={startCamera}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-msc-navy border border-msc-border bg-white hover:bg-msc-canvas rounded-sm cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Ativar câmara</span>
                    </button>
                  )}
                </div>

                {cameraActive && (
                  <div className="relative bg-[#0c0d1c] rounded-sm overflow-hidden aspect-video">
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-10 top-1/2 -translate-y-1/2 h-24 border-2 border-white/80 rounded-sm"
                    />
                  </div>
                )}

                {cameraHint && (
                  <p className="text-xs text-msc-muted leading-relaxed">{cameraHint}</p>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-5">
              {/* Printable label preview */}
              <div className="print-only-area bg-msc-canvas p-4 border border-msc-border rounded-sm">
                <AssetTagCard asset={foundAsset} />
              </div>

              {/* Complete asset details */}
              <div className="no-print space-y-4">
                <div className="flex items-start justify-between gap-4 pb-3 border-b border-msc-border">
                  <div>
                    <p className="text-xs font-mono text-msc-navy font-semibold">
                      {foundAsset.code}
                    </p>
                    <h3 className="mt-0.5 text-lg font-bold text-msc-ink leading-snug">
                      {foundAsset.designation}
                    </h3>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap ${statusClass(foundAsset.status)}`}
                  >
                    {foundAsset.status}
                  </span>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                  <div>
                    <dt className="text-xs text-msc-muted">Categoria</dt>
                    <dd className="text-msc-ink font-medium">{foundAsset.category}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-msc-muted">Marca / modelo</dt>
                    <dd className="text-msc-ink">{foundAsset.brandModel || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-msc-muted">N.º de série</dt>
                    <dd className="font-mono text-msc-ink">{foundAsset.serialNumber || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-msc-muted">Data de aquisição</dt>
                    <dd className="font-mono tabular-nums text-msc-ink">
                      {formatDatePt(foundAsset.acquisitionDate)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-msc-muted">Valor (Kz)</dt>
                    <dd className="font-mono tabular-nums text-msc-navy font-semibold">
                      {foundAsset.valueKz > 0 ? formatKz(foundAsset.valueKz) : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-msc-muted">Sigla da instituição</dt>
                    <dd className="font-mono text-msc-ink">{foundAsset.institutionCode}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-msc-muted">Localização</dt>
                    <dd className="text-msc-ink font-medium">{foundAsset.location}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-msc-muted">Responsável</dt>
                    <dd className="text-msc-ink font-medium">{foundAsset.responsible}</dd>
                  </div>
                  {foundAsset.notes && (
                    <div className="sm:col-span-2 pt-2 border-t border-msc-border">
                      <dt className="text-xs text-msc-muted">Observações</dt>
                      <dd className="mt-0.5 text-msc-ink text-xs leading-relaxed">
                        {foundAsset.notes}
                      </dd>
                    </div>
                  )}
                </dl>

                {error && (
                  <p className="text-xs text-rose-700" role="alert">
                    {error}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="no-print flex flex-wrap items-center justify-between gap-2.5 px-5 py-3.5 border-t border-msc-border bg-[#fafbfe] shrink-0">
          {foundAsset ? (
            <>
              <button
                type="button"
                onClick={resetScan}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-msc-muted hover:text-msc-ink cursor-pointer"
              >
                <ScanBarcode className="w-3.5 h-3.5" />
                <span>Ler outra etiqueta</span>
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadLabel}
                  disabled={downloading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-msc-navy bg-white border border-msc-border hover:bg-msc-canvas disabled:opacity-60 rounded-sm cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{downloading ? 'A gerar PNG...' : 'Baixar etiqueta'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-msc-navy hover:bg-msc-indigo rounded-sm cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir</span>
                </button>
              </div>
            </>
          ) : (
            <div className="w-full flex justify-end">
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  onClose();
                }}
                className="px-4 py-2 text-xs font-medium text-msc-muted hover:text-msc-ink cursor-pointer"
              >
                Fechar
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
