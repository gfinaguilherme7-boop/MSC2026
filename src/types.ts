export type UserRole = 'ti' | 'gestor' | 'consulta';

export type AssetCategory =
  | 'Informática'
  | 'Mobiliário'
  | 'Áudio e Vídeo'
  | 'Eletrónica'
  | 'Viaturas'
  | 'Equipamento de Escritório'
  | 'Climatização'
  | 'Outros';

export type AssetStatus =
  | 'Operacional'
  | 'Em manutenção'
  | 'Avariado'
  | 'Em reserva'
  | 'Abatido';

export const ASSET_CATEGORIES: readonly AssetCategory[] = [
  'Informática',
  'Mobiliário',
  'Áudio e Vídeo',
  'Eletrónica',
  'Viaturas',
  'Equipamento de Escritório',
  'Climatização',
  'Outros',
] as const;

export const CATEGORY_CODES: Record<AssetCategory, string> = {
  'Informática': 'INF',
  'Mobiliário': 'MOB',
  'Áudio e Vídeo': 'AUD',
  'Eletrónica': 'ELE',
  'Viaturas': 'VIA',
  'Equipamento de Escritório': 'ESC',
  'Climatização': 'CLI',
  'Outros': 'OUT',
};

export const ASSET_STATUSES: readonly AssetStatus[] = [
  'Operacional',
  'Em manutenção',
  'Avariado',
  'Em reserva',
  'Abatido',
] as const;

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  ti: 'T.I. (Administrador)',
  gestor: 'Gestor de Património',
  consulta: 'Utilizador (Consulta)',
};

export interface PublicUser {
  id: string;
  username: string;
  fullName: string;
  department: string;
  contact: string;
  role: UserRole;
  active: boolean;
  mustChangePassword: boolean;
  isEnvAdmin?: boolean;
  createdAt: string;
  createdBy: string;
  lastLoginAt: string | null;
}

export interface AssetRecord {
  id: string;
  code: string;
  institutionCode: string;
  category: AssetCategory;
  designation: string;
  brandModel: string;
  serialNumber: string;
  acquisitionDate: string;
  valueKz: number;
  location: string;
  responsible: string;
  status: AssetStatus;
  notes: string;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy: string;
}

export interface ResetRequestRecord {
  id: string;
  username: string;
  department: string;
  note: string;
  status: 'pendente' | 'resolvido' | 'rejeitado';
  createdAt: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
}

export interface AuthStatusResponse {
  needsBootstrap: boolean;
}

export interface LoginResponse {
  token: string;
  user: PublicUser;
}

export interface CredentialSlip {
  fullName: string;
  username: string;
  temporaryPassword: string;
  department: string;
  role: UserRole;
  issuedAt: string;
  mustChangePassword: boolean;
  reason: 'criacao' | 'redefinicao';
}
