import { useMemo, useState, type FormEvent } from 'react';
import { Download, Pencil, Plus, ScanBarcode, Search, Tag, Trash2, X } from 'lucide-react';
import { apiRequest, ApiError } from '../lib/api';
import { downloadAssetsCsv, formatKz } from '../lib/format';
import { downloadAssetLabelPng } from '../lib/labelDownload';
import {
  ASSET_CATEGORIES,
  ASSET_STATUSES,
  type AssetCategory,
  type AssetRecord,
  type AssetStatus,
  type UserRole,
} from '../types';
import { AssetTagModal } from './AssetTagModal';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface AssetRegistryViewProps {
  token: string;
  userRole: UserRole;
  assets: AssetRecord[];
  loading: boolean;
  onAssetsChange: (next: AssetRecord[]) => void;
  onUnauthorized: () => void;
}

interface AssetFormState {
  institutionCode: string;
  category: AssetCategory;
  designation: string;
  brandModel: string;
  serialNumber: string;
  acquisitionDate: string;
  valueKz: string;
  location: string;
  responsible: string;
  status: AssetStatus;
  notes: string;
}

function emptyForm(): AssetFormState {
  return {
    institutionCode: 'MSC',
    category: 'Informática',
    designation: '',
    brandModel: '',
    serialNumber: '',
    acquisitionDate: '',
    valueKz: '',
    location: '',
    responsible: '',
    status: 'Operacional',
    notes: '',
  };
}

function statusTextClass(status: AssetStatus): string {
  switch (status) {
    case 'Operacional':
      return 'text-emerald-700';
    case 'Em manutenção':
      return 'text-amber-700';
    case 'Avariado':
      return 'text-rose-700';
    case 'Em reserva':
      return 'text-msc-indigo';
    case 'Abatido':
      return 'text-msc-muted';
    default:
      return 'text-msc-ink';
  }
}

export function AssetRegistryView({
  token,
  userRole,
  assets,
  loading,
  onAssetsChange,
  onUnauthorized,
}: AssetRegistryViewProps) {
  const canEdit = userRole === 'ti' || userRole === 'gestor';

  const [formOpen, setFormOpen] = useState(canEdit && assets.length === 0);
  const [editingAsset, setEditingAsset] = useState<AssetRecord | null>(null);
  const [form, setForm] = useState<AssetFormState>(() => emptyForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Modals
  const [tagAsset, setTagAsset] = useState<AssetRecord | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannedAsset, setScannedAsset] = useState<AssetRecord | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AssetRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const summary = useMemo(() => {
    const total = assets.length;
    let operacional = 0;
    let attention = 0;
    let totalValue = 0;
    for (const a of assets) {
      totalValue += Number.isFinite(a.valueKz) ? a.valueKz : 0;
      if (a.status === 'Operacional') operacional += 1;
      if (a.status === 'Em manutenção' || a.status === 'Avariado') attention += 1;
    }
    return { total, operacional, attention, totalValue };
  }, [assets]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.code.toLowerCase().includes(q) ||
        a.designation.toLowerCase().includes(q) ||
        a.brandModel.toLowerCase().includes(q) ||
        a.serialNumber.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q) ||
        a.responsible.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    });
  }, [assets, search, categoryFilter, statusFilter]);

  function openNewForm() {
    setEditingAsset(null);
    setForm(emptyForm());
    setFormError(null);
    setFeedback(null);
    setFormOpen(true);
  }

  function openEditForm(asset: AssetRecord) {
    setEditingAsset(asset);
    setForm({
      institutionCode: asset.institutionCode,
      category: asset.category,
      designation: asset.designation,
      brandModel: asset.brandModel,
      serialNumber: asset.serialNumber,
      acquisitionDate: asset.acquisitionDate,
      valueKz: asset.valueKz > 0 ? String(asset.valueKz) : '',
      location: asset.location,
      responsible: asset.responsible,
      status: asset.status,
      notes: asset.notes,
    });
    setFormError(null);
    setFeedback(null);
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFeedback(null);
    setSaving(true);

    try {
      if (editingAsset) {
        const res = await apiRequest<{ asset: AssetRecord }>(`/api/assets/${editingAsset.id}`, {
          method: 'PUT',
          token,
          body: {
            ...form,
            valueKz: form.valueKz.trim() === '' ? 0 : Number(form.valueKz.replace(',', '.')),
          },
        });
        onAssetsChange(assets.map((a) => (a.id === res.asset.id ? res.asset : a)));
        setFeedback(`Bem ${res.asset.code} atualizado com sucesso.`);
        setEditingAsset(null);
        setForm(emptyForm());
        setFormOpen(false);
      } else {
        const res = await apiRequest<{ asset: AssetRecord }>('/api/assets', {
          method: 'POST',
          token,
          body: {
            ...form,
            valueKz: form.valueKz.trim() === '' ? 0 : Number(form.valueKz.replace(',', '.')),
          },
        });
        onAssetsChange([res.asset, ...assets]);
        setFeedback(`Bem registado com o código ${res.asset.code}.`);
        setForm(emptyForm());
        setTagAsset(res.asset);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setFormError(err instanceof ApiError ? err.message : 'Não foi possível guardar o bem.');
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await apiRequest<{ ok: boolean }>(`/api/assets/${pendingDelete.id}`, {
        method: 'DELETE',
        token,
      });
      onAssetsChange(assets.filter((a) => a.id !== pendingDelete.id));
      setFeedback(`Bem ${pendingDelete.code} removido do registo.`);
      setPendingDelete(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setFormError(err instanceof ApiError ? err.message : 'Erro ao remover o bem.');
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Unboxed 4-column summary strip with vertical hairlines */}
      <section
        aria-label="Resumo do património"
        className="grid grid-cols-2 lg:grid-cols-4 border-y border-msc-border bg-white"
      >
        <div className="px-5 py-4 border-b lg:border-b-0 border-r border-msc-border">
          <p className="text-xs text-msc-muted">Total de bens</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-semibold text-msc-ink">
            {summary.total}
          </p>
        </div>
        <div className="px-5 py-4 border-b lg:border-b-0 lg:border-r border-msc-border">
          <p className="text-xs text-msc-muted">Operacionais</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-semibold text-emerald-700">
            {summary.operacional}
          </p>
        </div>
        <div className="px-5 py-4 border-r border-msc-border">
          <p className="text-xs text-msc-muted">Manutenção ou avaria</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-semibold text-amber-700">
            {summary.attention}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs text-msc-muted">Valor patrimonial (Kz)</p>
          <p className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-msc-navy truncate">
            {formatKz(summary.totalValue)}
          </p>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-4 border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900 rounded-sm"
        >
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dispensar aviso"
            className="text-emerald-800 hover:text-emerald-950 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Registration / Edit Form */}
      {canEdit && (formOpen || editingAsset) && (
        <section
          aria-label={editingAsset ? 'Editar bem patrimonial' : 'Registar novo bem'}
          className="bg-white border border-msc-border rounded-sm p-6"
        >
          <div className="flex items-center justify-between gap-4 pb-4 mb-5 border-b border-msc-border">
            <div>
              <h2 className="text-base font-semibold text-msc-ink">
                {editingAsset ? `Editar bem · ${editingAsset.code}` : 'Registar novo bem'}
              </h2>
              <p className="mt-0.5 text-xs text-msc-muted">
                O código de etiqueta é gerado automaticamente a partir da sigla e categoria.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingAsset(null);
                setFormError(null);
                setFormOpen(false);
              }}
              aria-label="Fechar formulário"
              className="p-1.5 text-msc-muted hover:text-msc-ink cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="mb-4 border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800 rounded-sm"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="asset-sigla" className="block text-xs font-medium text-msc-muted mb-1.5">
                Sigla da instituição
              </label>
              <input
                id="asset-sigla"
                type="text"
                value={form.institutionCode}
                onChange={(e) => setForm({ ...form, institutionCode: e.target.value.toUpperCase() })}
                maxLength={10}
                disabled={Boolean(editingAsset)}
                className="w-full h-10 px-3 text-sm font-mono uppercase bg-white border border-msc-border rounded-sm text-msc-ink disabled:bg-msc-canvas disabled:text-msc-muted focus:outline-none focus:border-msc-indigo"
                required
              />
            </div>

            <div>
              <label htmlFor="asset-category" className="block text-xs font-medium text-msc-muted mb-1.5">
                Categoria
              </label>
              <select
                id="asset-category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as AssetCategory })}
                className="w-full h-10 px-3 text-sm bg-white border border-msc-border rounded-sm text-msc-ink focus:outline-none focus:border-msc-indigo"
              >
                {ASSET_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="asset-designation" className="block text-xs font-medium text-msc-muted mb-1.5">
                Designação
              </label>
              <input
                id="asset-designation"
                type="text"
                placeholder="Ex.: Computador portátil, Mesa de reunião, Projetor"
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                maxLength={140}
                className="w-full h-10 px-3 text-sm bg-white border border-msc-border rounded-sm text-msc-ink placeholder:text-[#8b90a8] focus:outline-none focus:border-msc-indigo"
                required
              />
            </div>

            <div>
              <label htmlFor="asset-brand" className="block text-xs font-medium text-msc-muted mb-1.5">
                Marca / modelo
              </label>
              <input
                id="asset-brand"
                type="text"
                placeholder="Ex.: Lenovo ThinkPad E14"
                value={form.brandModel}
                onChange={(e) => setForm({ ...form, brandModel: e.target.value })}
                maxLength={120}
                className="w-full h-10 px-3 text-sm bg-white border border-msc-border rounded-sm text-msc-ink placeholder:text-[#8b90a8] focus:outline-none focus:border-msc-indigo"
              />
            </div>

            <div>
              <label htmlFor="asset-serial" className="block text-xs font-medium text-msc-muted mb-1.5">
                N.º de série
              </label>
              <input
                id="asset-serial"
                type="text"
                placeholder="Ex.: SN-8472910"
                value={form.serialNumber}
                onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
                maxLength={100}
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-msc-border rounded-sm text-msc-ink placeholder:text-[#8b90a8] focus:outline-none focus:border-msc-indigo"
              />
            </div>

            <div>
              <label htmlFor="asset-date" className="block text-xs font-medium text-msc-muted mb-1.5">
                Data de aquisição
              </label>
              <input
                id="asset-date"
                type="date"
                value={form.acquisitionDate}
                onChange={(e) => setForm({ ...form, acquisitionDate: e.target.value })}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-msc-border rounded-sm text-msc-ink focus:outline-none focus:border-msc-indigo"
              />
            </div>

            <div>
              <label htmlFor="asset-value" className="block text-xs font-medium text-msc-muted mb-1.5">
                Valor (Kz)
              </label>
              <input
                id="asset-value"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={form.valueKz}
                onChange={(e) => setForm({ ...form, valueKz: e.target.value })}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums text-right bg-white border border-msc-border rounded-sm text-msc-ink placeholder:text-[#8b90a8] focus:outline-none focus:border-msc-indigo"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-1">
              <label htmlFor="asset-location" className="block text-xs font-medium text-msc-muted mb-1.5">
                Localização
              </label>
              <input
                id="asset-location"
                type="text"
                placeholder="Ex.: Sede MSC · Secretaria"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                maxLength={120}
                className="w-full h-10 px-3 text-sm bg-white border border-msc-border rounded-sm text-msc-ink placeholder:text-[#8b90a8] focus:outline-none focus:border-msc-indigo"
                required
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-2">
              <label htmlFor="asset-responsible" className="block text-xs font-medium text-msc-muted mb-1.5">
                Responsável
              </label>
              <input
                id="asset-responsible"
                type="text"
                placeholder="Nome completo do responsável pelo bem"
                value={form.responsible}
                onChange={(e) => setForm({ ...form, responsible: e.target.value })}
                maxLength={120}
                className="w-full h-10 px-3 text-sm bg-white border border-msc-border rounded-sm text-msc-ink placeholder:text-[#8b90a8] focus:outline-none focus:border-msc-indigo"
                required
              />
            </div>

            <div>
              <label htmlFor="asset-status" className="block text-xs font-medium text-msc-muted mb-1.5">
                Estado
              </label>
              <select
                id="asset-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as AssetStatus })}
                className="w-full h-10 px-3 text-sm bg-white border border-msc-border rounded-sm text-msc-ink focus:outline-none focus:border-msc-indigo"
              >
                {ASSET_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <label htmlFor="asset-notes" className="block text-xs font-medium text-msc-muted mb-1.5">
                Observações (opcional)
              </label>
              <input
                id="asset-notes"
                type="text"
                placeholder="Garantia, acessórios incluídos ou estado físico adicional"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                maxLength={500}
                className="w-full h-10 px-3 text-sm bg-white border border-msc-border rounded-sm text-msc-ink placeholder:text-[#8b90a8] focus:outline-none focus:border-msc-indigo"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4 flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setEditingAsset(null);
                  setForm(emptyForm());
                  setFormError(null);
                  setFormOpen(false);
                }}
                className="px-4 py-2 text-xs font-medium text-msc-muted hover:text-msc-ink cursor-pointer whitespace-nowrap shrink-0"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-msc-navy hover:bg-msc-indigo disabled:opacity-65 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {saving
                  ? 'A guardar...'
                  : editingAsset
                    ? 'Guardar alterações'
                    : 'Registar bem'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Registered Assets Table */}
      <section aria-label="Bens registados" className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-msc-ink">Bens registados</h2>
            <p className="text-xs text-msc-muted mt-0.5">
              {filteredAssets.length === assets.length
                ? `${assets.length} registo(s)`
                : `${filteredAssets.length} de ${assets.length} registo(s)`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-none sm:w-60">
              <Search className="w-4 h-4 text-msc-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && search.trim()) {
                    const normalized = search.trim().toUpperCase().replace(/\*/g, '');
                    const match = assets.find((a) => a.code.toUpperCase() === normalized);
                    if (match) {
                      e.preventDefault();
                      setScannedAsset(match);
                      setScannerOpen(true);
                    }
                  }
                }}
                placeholder="Pesquisar ou ler código..."
                aria-label="Pesquisar bens registados ou ler código de etiqueta"
                className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-msc-border rounded-sm text-msc-ink placeholder:text-[#8b90a8] focus:outline-none focus:border-msc-indigo"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setScannedAsset(null);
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
              aria-label="Filtrar por categoria"
              className="h-9 px-2.5 text-xs bg-white border border-msc-border rounded-sm text-msc-ink focus:outline-none focus:border-msc-indigo"
            >
              <option value="all">Todas as categorias</option>
              {ASSET_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filtrar por estado"
              className="h-9 px-2.5 text-xs bg-white border border-msc-border rounded-sm text-msc-ink focus:outline-none focus:border-msc-indigo"
            >
              <option value="all">Todos os estados</option>
              {ASSET_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            {assets.length > 0 && (
              <button
                type="button"
                onClick={() => downloadAssetsCsv(filteredAssets)}
                className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-msc-ink bg-white border border-msc-border hover:bg-msc-canvas rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar CSV</span>
              </button>
            )}

            {canEdit && !formOpen && !editingAsset && (
              <button
                type="button"
                onClick={openNewForm}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-white bg-msc-navy hover:bg-msc-indigo rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Registar bem</span>
              </button>
            )}
          </div>
        </div>

        <div className="bg-white border border-msc-border rounded-sm overflow-x-auto">
          {loading ? (
            <div className="divide-y divide-msc-border">
              {[0, 1, 2].map((i) => (
                <div key={i} className="px-5 py-4 flex items-center justify-between gap-4 animate-pulse">
                  <div className="h-4 w-28 bg-slate-200 rounded-sm" />
                  <div className="h-4 w-48 bg-slate-200 rounded-sm" />
                  <div className="h-4 w-28 bg-slate-200 rounded-sm hidden md:block" />
                  <div className="h-4 w-24 bg-slate-200 rounded-sm hidden sm:block" />
                  <div className="h-4 w-20 bg-slate-200 rounded-sm" />
                </div>
              ))}
            </div>
          ) : assets.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-medium text-msc-ink">
                Ainda não há bens. Registe o primeiro.
              </p>
              <p className="mt-1 text-xs text-msc-muted">
                Cada bem registado recebe um código patrimonial único e uma etiqueta pronta a
                imprimir.
              </p>
              {canEdit && !formOpen && (
                <button
                  type="button"
                  onClick={openNewForm}
                  className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-msc-navy hover:bg-msc-indigo rounded-sm transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Registar primeiro bem</span>
                </button>
              )}
            </div>
          ) : filteredAssets.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm text-msc-muted">
                Nenhum bem corresponde aos filtros selecionados.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('all');
                  setStatusFilter('all');
                }}
                className="mt-3 text-xs font-medium text-msc-indigo hover:underline cursor-pointer"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            <table className="w-full min-w-[780px] text-left border-collapse">
              <thead>
                <tr className="border-b border-msc-border text-xs font-medium text-msc-muted bg-[#fafbfe]">
                  <th className="py-3 px-4 whitespace-nowrap">Código</th>
                  <th className="py-3 px-4">Designação</th>
                  <th className="py-3 px-4">Localização</th>
                  <th className="py-3 px-4">Responsável</th>
                  <th className="py-3 px-4 whitespace-nowrap">Estado</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Etiqueta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-msc-border text-sm">
                {filteredAssets.map((asset) => (
                  <tr
                    key={asset.id}
                    className="hover:bg-[#f8f9fd] transition-colors"
                  >
                    <td className="py-3 px-4 font-mono tabular-nums text-[13px] font-medium text-msc-navy whitespace-nowrap">
                      {asset.code}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-msc-ink leading-snug">{asset.designation}</p>
                      <p className="text-xs text-msc-muted mt-0.5 leading-snug">
                        {[
                          asset.category,
                          asset.brandModel,
                          asset.serialNumber ? `S/N ${asset.serialNumber}` : '',
                          asset.valueKz > 0 ? formatKz(asset.valueKz) : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-[13px] text-msc-ink">{asset.location}</td>
                    <td className="py-3 px-4 text-[13px] text-msc-ink">{asset.responsible}</td>
                    <td
                      className={`py-3 px-4 text-[13px] font-medium whitespace-nowrap ${statusTextClass(asset.status)}`}
                    >
                      {asset.status}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setTagAsset(asset)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-msc-navy border border-msc-border bg-white hover:bg-msc-canvas rounded-sm transition-colors cursor-pointer"
                        >
                          <Tag className="w-3.5 h-3.5" />
                          <span>Etiqueta</span>
                        </button>
                        <button
                          type="button"
                          disabled={downloadingId === asset.id}
                          onClick={async () => {
                            setDownloadingId(asset.id);
                            try {
                              await downloadAssetLabelPng(asset);
                            } catch (err) {
                              setFormError(
                                err instanceof Error
                                  ? err.message
                                  : 'Não foi possível baixar a etiqueta.',
                              );
                            } finally {
                              setDownloadingId(null);
                            }
                          }}
                          aria-label={`Baixar etiqueta ${asset.code}`}
                          title="Baixar etiqueta (PNG)"
                          className="p-1.5 text-msc-muted hover:text-msc-navy border border-msc-border bg-white hover:bg-msc-canvas rounded-sm transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditForm(asset)}
                              aria-label={`Editar ${asset.code}`}
                              title="Editar"
                              className="p-1.5 text-msc-muted hover:text-msc-indigo transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDelete(asset)}
                              aria-label={`Remover ${asset.code}`}
                              title="Remover"
                              className="p-1.5 text-msc-muted hover:text-rose-700 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {tagAsset && <AssetTagModal asset={tagAsset} onClose={() => setTagAsset(null)} />}

      {scannerOpen && (
        <BarcodeScannerModal
          token={token}
          assets={assets}
          initialAsset={scannedAsset}
          onClose={() => {
            setScannerOpen(false);
            setScannedAsset(null);
          }}
          onUnauthorized={onUnauthorized}
        />
      )}

      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0d1c]/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-asset-title"
        >
          <div className="w-full max-w-sm bg-white border border-msc-border rounded-md p-6 shadow-xl">
            <h2 id="delete-asset-title" className="text-base font-semibold text-msc-ink">
              Remover bem registado?
            </h2>
            <p className="mt-2 text-sm text-msc-muted leading-relaxed">
              O registo <span className="font-mono text-msc-ink">{pendingDelete.code}</span> (
              {pendingDelete.designation}) será removido permanentemente do inventário.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                disabled={deleting}
                className="px-4 py-2 text-xs font-medium text-msc-muted hover:text-msc-ink cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 disabled:opacity-65 rounded-sm cursor-pointer"
              >
                {deleting ? 'A remover...' : 'Remover bem'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
