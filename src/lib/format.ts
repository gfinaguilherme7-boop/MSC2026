import type { AssetRecord } from '../types';

export function formatKz(value: number): string {
  if (!Number.isFinite(value)) return '0,00 Kz';
  return `${new Intl.NumberFormat('pt-AO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)} Kz`;
}

export function formatDatePt(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const parsed = isoDate.length === 10 ? new Date(`${isoDate}T12:00:00`) : new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(parsed);
}

export function formatDateTimePt(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Nunca';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

export function slugifyUsername(fullName: string): string {
  return fullName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s.-]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .join('.')
    .slice(0, 40);
}

export function generateClientPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#%&*-_';
  const all = upper + lower + digits + symbols;
  const arr = new Uint32Array(12);
  crypto.getRandomValues(arr);
  const pick = (pool: string, idx: number) => pool[arr[idx] % pool.length];
  const chars = [
    pick(upper, 0),
    pick(lower, 1),
    pick(digits, 2),
    pick(symbols, 3),
    ...Array.from({ length: 8 }, (_, i) => pick(all, i + 4)),
  ];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = arr[i] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadAssetsCsv(assets: AssetRecord[]): void {
  const headers = [
    'Código',
    'Sigla',
    'Categoria',
    'Designação',
    'Marca / Modelo',
    'N.º de Série',
    'Data de Aquisição',
    'Valor (Kz)',
    'Localização',
    'Responsável',
    'Estado',
    'Observações',
  ];
  const rows = assets.map((a) =>
    [
      a.code,
      a.institutionCode,
      a.category,
      a.designation,
      a.brandModel,
      a.serialNumber,
      a.acquisitionDate,
      a.valueKz.toFixed(2),
      a.location,
      a.responsible,
      a.status,
      a.notes,
    ]
      .map(escapeCsvCell)
      .join(';'),
  );
  const csv = `\uFEFF${headers.map(escapeCsvCell).join(';')}\r\n${rows.join('\r\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `patrimonio-msc-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
