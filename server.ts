import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  ASSET_CATEGORIES,
  ASSET_STATUSES,
  CATEGORY_CODES,
  type AssetCategory,
  type AssetRecord,
  type AssetStatus,
  type PublicUser,
  type ResetRequestRecord,
  type UserRole,
} from './src/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 8;
const RATE_WINDOW_MS = 15 * 60 * 1000;

const VALID_ROLES = new Set<UserRole>(['ti', 'gestor', 'consulta']);
const VALID_CATEGORIES = new Set<string>(ASSET_CATEGORIES);
const VALID_STATUSES = new Set<string>(ASSET_STATUSES);

interface StoredUser {
  id: string;
  username: string;
  fullName: string;
  department: string;
  contact: string;
  role: UserRole;
  active: boolean;
  mustChangePassword: boolean;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
  createdBy: string;
  lastLoginAt: string | null;
}

interface StoredSession {
  tokenHash: string;
  userId: string;
  username: string;
  isEnvAdmin: boolean;
  role: UserRole;
  createdAt: number;
  expiresAt: number;
}

interface StoreData {
  users: StoredUser[];
  assets: AssetRecord[];
  resetRequests: ResetRequestRecord[];
  assetSequences: Record<string, number>;
  sessions: StoredSession[];
}

interface AuthedRequest extends Request {
  authUser?: PublicUser;
  authSessionHash?: string;
}

const DEFAULT_STORE: StoreData = {
  users: [],
  assets: [],
  resetRequests: [],
  assetSequences: {},
  sessions: [],
};

const rateLimits = new Map<string, { count: number; resetAt: number }>();

function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, Buffer.from(salt, 'hex'), 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, saltHex: string, expectedHashHex: string): boolean {
  if (!saltHex || !expectedHashHex) return false;
  try {
    const derived = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64);
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function normalizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase().replace(/\s+/g, '.');
}

function isValidUsername(username: string): boolean {
  return /^[a-z0-9._-]{3,40}$/.test(username);
}

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

function sanitizeInstitutionCode(raw: unknown): string {
  const cleaned = cleanText(raw, 10).toUpperCase().replace(/[^A-Z0-9]/g, '');
  return cleaned || 'MSC';
}

function generateSecureTempPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#%&*-_';
  const all = upper + lower + digits + symbols;
  const pick = (pool: string) => pool[crypto.randomInt(pool.length)];
  const chars = [
    pick(upper),
    pick(lower),
    pick(digits),
    pick(symbols),
    ...Array.from({ length: 8 }, () => pick(all)),
  ];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

function ensureStore(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    saveStore(DEFAULT_STORE);
    return structuredClone(DEFAULT_STORE);
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      assets: Array.isArray(parsed.assets) ? parsed.assets : [],
      resetRequests: Array.isArray(parsed.resetRequests) ? parsed.resetRequests : [],
      assetSequences:
        parsed.assetSequences && typeof parsed.assetSequences === 'object'
          ? parsed.assetSequences
          : {},
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    };
  } catch {
    return structuredClone(DEFAULT_STORE);
  }
}

function saveStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const now = Date.now();
  data.sessions = data.sessions.filter((s) => s.expiresAt > now);
  const tmpPath = path.resolve(DATA_DIR, `store.${process.pid}.${Date.now()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, STORE_PATH);
}

let store: StoreData = ensureStore();

function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    department: user.department,
    contact: user.contact,
    role: user.role,
    active: user.active,
    mustChangePassword: user.mustChangePassword,
    isEnvAdmin: false,
    createdAt: user.createdAt,
    createdBy: user.createdBy,
    lastLoginAt: user.lastLoginAt,
  };
}

function needsBootstrap(): boolean {
  return !store.users.some((u) => u.role === 'ti' && u.active);
}

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = rateLimits.get(key);
  if (!entry || entry.resetAt <= now) {
    rateLimits.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

function clearRateLimit(key: string): void {
  rateLimits.delete(key);
}

function createSession(user: PublicUser): string {
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(token);
  const now = Date.now();
  store.sessions.push({
    tokenHash,
    userId: user.id,
    username: user.username,
    isEnvAdmin: Boolean(user.isEnvAdmin),
    role: user.role,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  });
  saveStore(store);
  return token;
}

function revokeUserSessions(userId: string): void {
  store.sessions = store.sessions.filter((s) => s.userId !== userId);
}

function extractBearer(req: Request): string {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return '';
  return header.slice(7).trim();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Sessão inválida ou expirada. Inicie sessão novamente.' });
    return;
  }
  const tokenHash = hashToken(token);
  const now = Date.now();
  const session = store.sessions.find((s) => s.tokenHash === tokenHash && s.expiresAt > now);
  if (!session) {
    res.status(401).json({ error: 'Sessão expirada. Inicie sessão novamente.' });
    return;
  }

  const user = store.users.find((u) => u.id === session.userId);
  if (!user || !user.active) {
    revokeUserSessions(session.userId);
    saveStore(store);
    res.status(401).json({ error: 'Conta desativada ou removida. Contacte o T.I.' });
    return;
  }

  req.authUser = toPublicUser(user);
  req.authSessionHash = tokenHash;
  next();
}

function requireRole(roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Autenticação necessária.' });
      return;
    }
    if (!roles.includes(req.authUser.role)) {
      res.status(403).json({ error: 'Sem permissão para realizar esta operação.' });
      return;
    }
    next();
  };
}

function nextAssetCode(institutionCode: string, category: AssetCategory): string {
  const catCode = CATEGORY_CODES[category] || 'OUT';
  const seqKey = `${institutionCode}-${catCode}`;
  const current = store.assetSequences[seqKey] ?? 0;
  const nextNum = current + 1;
  store.assetSequences[seqKey] = nextNum;
  return `${seqKey}-${String(nextNum).padStart(4, '0')}`;
}

function validateAssetPayload(body: unknown): {
  ok: true;
  value: {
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
  };
} | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Dados do bem inválidos.' };
  }
  const b = body as Record<string, unknown>;
  const institutionCode = sanitizeInstitutionCode(b.institutionCode);
  const category = cleanText(b.category, 60);
  if (!VALID_CATEGORIES.has(category)) {
    return { ok: false, error: 'Categoria inválida.' };
  }
  const designation = cleanText(b.designation, 140);
  if (!designation) {
    return { ok: false, error: 'A designação do bem é obrigatória.' };
  }
  const location = cleanText(b.location, 120);
  if (!location) {
    return { ok: false, error: 'A localização é obrigatória.' };
  }
  const responsible = cleanText(b.responsible, 120);
  if (!responsible) {
    return { ok: false, error: 'O responsável é obrigatório.' };
  }
  const statusRaw = cleanText(b.status, 40) || 'Operacional';
  if (!VALID_STATUSES.has(statusRaw)) {
    return { ok: false, error: 'Estado inválido.' };
  }
  const rawValue = b.valueKz === '' || b.valueKz === null || b.valueKz === undefined ? 0 : Number(b.valueKz);
  if (!Number.isFinite(rawValue) || rawValue < 0 || rawValue > 100_000_000_000) {
    return { ok: false, error: 'O valor em Kz deve ser um número válido e positivo.' };
  }
  const dateRaw = cleanText(b.acquisitionDate, 20);
  if (dateRaw && !/^\d{4}-\d{2}-\d{2}$/.test(dateRaw)) {
    return { ok: false, error: 'Data de aquisição inválida.' };
  }

  return {
    ok: true,
    value: {
      institutionCode,
      category: category as AssetCategory,
      designation,
      brandModel: cleanText(b.brandModel, 120),
      serialNumber: cleanText(b.serialNumber, 100),
      acquisitionDate: dateRaw,
      valueKz: Math.round(rawValue * 100) / 100,
      location,
      responsible,
      status: statusRaw as AssetStatus,
      notes: cleanText(b.notes, 500),
    },
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '200kb' }));

  // Minimal security headers compatible with AI Studio iframe preview
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public auth status
  app.get('/api/auth/status', (_req, res) => {
    res.json({
      needsBootstrap: needsBootstrap(),
    });
  });

  // First-run T.I. admin claim (locked automatically once any T.I. admin exists or env passcode is configured)
  app.post('/api/auth/bootstrap', (req, res) => {
    if (!needsBootstrap()) {
      res.status(403).json({
        error: 'A configuração inicial do T.I. já foi concluída. Utilize o formulário de acesso.',
      });
      return;
    }

    const fullName = cleanText(req.body?.fullName, 100);
    const username = normalizeUsername(req.body?.username);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const department = cleanText(req.body?.department, 100) || 'Tecnologias de Informação';
    const contact = cleanText(req.body?.contact, 100);

    if (!fullName || fullName.length < 2) {
      res.status(400).json({ error: 'Indique o nome completo do administrador T.I.' });
      return;
    }
    if (!isValidUsername(username)) {
      res.status(400).json({
        error: 'O nome de utilizador deve ter 3 a 40 caracteres (letras, números, ponto, hífen ou _).',
      });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'A palavra-passe inicial deve ter pelo menos 8 caracteres.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const now = new Date().toISOString();
    const user: StoredUser = {
      id: crypto.randomUUID(),
      username,
      fullName,
      department,
      contact,
      role: 'ti',
      active: true,
      mustChangePassword: false,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: now,
      createdBy: 'configuracao-inicial',
      lastLoginAt: now,
    };
    store.users.push(user);
    const publicUser = toPublicUser(user);
    const token = createSession(publicUser);
    res.status(201).json({ token, user: publicUser });
  });

  // Login endpoint
  app.post('/api/auth/login', (req, res) => {
    const username = normalizeUsername(req.body?.username);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const ip = req.ip || 'unknown';
    const limitKey = `login:${ip}:${username || 'blank'}`;

    if (!checkRateLimit(limitKey)) {
      res.status(429).json({
        error: 'Demasiadas tentativas de acesso. Aguarde alguns minutos ou contacte o T.I.',
      });
      return;
    }

    if (!username || !password) {
      res.status(400).json({ error: 'Indique o utilizador e a palavra-passe.' });
      return;
    }

    const user = store.users.find((u) => u.username === username);
    if (!user) {
      // Constant-work dummy hash verification to avoid timing leaks
      verifyPassword(password, '00000000000000000000000000000000', '0'.repeat(128));
      res.status(401).json({ error: 'Utilizador ou palavra-passe incorretos.' });
      return;
    }
    if (!verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Utilizador ou palavra-passe incorretos.' });
      return;
    }
    if (!user.active) {
      res.status(403).json({
        error: 'Esta conta está desativada. Contacte o departamento de T.I.',
      });
      return;
    }

    clearRateLimit(limitKey);
    user.lastLoginAt = new Date().toISOString();
    const publicUser = toPublicUser(user);
    const token = createSession(publicUser);
    res.json({ token, user: publicUser });
  });

  // Current user session info
  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.authUser });
  });

  // Logout
  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.authSessionHash) {
      store.sessions = store.sessions.filter((s) => s.tokenHash !== req.authSessionHash);
      saveStore(store);
    }
    res.json({ ok: true });
  });

  // Change own password
  app.post('/api/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
    const authUser = req.authUser!;
    if (authUser.isEnvAdmin) {
      res.status(400).json({
        error: 'A palavra-passe desta conta é gerida nas variáveis de ambiente do servidor.',
      });
      return;
    }
    const user = store.users.find((u) => u.id === authUser.id);
    if (!user) {
      res.status(404).json({ error: 'Utilizador não encontrado.' });
      return;
    }
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!user.mustChangePassword) {
      if (!verifyPassword(currentPassword, user.passwordSalt, user.passwordHash)) {
        res.status(401).json({ error: 'A palavra-passe atual está incorreta.' });
        return;
      }
    }
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'A nova palavra-passe deve ter pelo menos 8 caracteres.' });
      return;
    }
    if (verifyPassword(newPassword, user.passwordSalt, user.passwordHash)) {
      res.status(400).json({ error: 'Escolha uma palavra-passe diferente da anterior.' });
      return;
    }

    const { salt, hash } = hashPassword(newPassword);
    user.passwordSalt = salt;
    user.passwordHash = hash;
    user.mustChangePassword = false;
    saveStore(store);

    res.json({ user: toPublicUser(user) });
  });

  // Public password recovery request -> queued for T.I. admin
  app.post('/api/auth/reset-request', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`reset:${ip}`)) {
      res.status(429).json({ error: 'Demasiados pedidos recentes. Tente mais tarde.' });
      return;
    }
    const username = normalizeUsername(req.body?.username);
    const department = cleanText(req.body?.department, 100);
    const note = cleanText(req.body?.note, 300);

    if (!username || !isValidUsername(username)) {
      res.status(400).json({ error: 'Indique um nome de utilizador válido.' });
      return;
    }

    const alreadyPending = store.resetRequests.some(
      (r) => r.username === username && r.status === 'pendente',
    );
    if (!alreadyPending) {
      store.resetRequests.unshift({
        id: crypto.randomUUID(),
        username,
        department,
        note,
        status: 'pendente',
        createdAt: new Date().toISOString(),
        resolvedAt: null,
        resolvedBy: null,
      });
      // Keep queue bounded
      if (store.resetRequests.length > 100) {
        store.resetRequests = store.resetRequests.slice(0, 100);
      }
      saveStore(store);
    }

    // Generic message regardless of whether username exists
    res.json({
      ok: true,
      message: 'Pedido registado. O departamento de T.I. irá confirmar e fornecer novas credenciais.',
    });
  });

  // -------- ASSETS --------
  app.get('/api/assets', requireAuth, (_req, res) => {
    const sorted = [...store.assets].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ assets: sorted });
  });

  app.get('/api/assets/code/:code', requireAuth, (req, res) => {
    const rawCode = cleanText(req.params.code, 64).toUpperCase().replace(/\*/g, '');
    if (!rawCode) {
      res.status(400).json({ error: 'Código de etiqueta inválido.' });
      return;
    }
    const found = store.assets.find((a) => a.code.toUpperCase() === rawCode);
    if (!found) {
      res.status(404).json({ error: `Nenhum património encontrado com o código ${rawCode}.` });
      return;
    }
    res.json({ asset: found });
  });

  app.post('/api/assets', requireAuth, requireRole(['ti', 'gestor']), (req: AuthedRequest, res) => {
    const parsed = validateAssetPayload(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const data = parsed.value;
    const now = new Date().toISOString();
    const record: AssetRecord = {
      id: crypto.randomUUID(),
      code: nextAssetCode(data.institutionCode, data.category),
      ...data,
      createdAt: now,
      createdBy: req.authUser!.username,
      updatedAt: now,
      updatedBy: req.authUser!.username,
    };
    store.assets.unshift(record);
    saveStore(store);
    res.status(201).json({ asset: record });
  });

  app.put('/api/assets/:id', requireAuth, requireRole(['ti', 'gestor']), (req: AuthedRequest, res) => {
    const idx = store.assets.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Bem não encontrado.' });
      return;
    }
    const parsed = validateAssetPayload(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const existing = store.assets[idx];
    const updated: AssetRecord = {
      ...existing,
      ...parsed.value,
      // Keep the issued patrimonial code immutable after registration
      id: existing.id,
      code: existing.code,
      createdAt: existing.createdAt,
      createdBy: existing.createdBy,
      updatedAt: new Date().toISOString(),
      updatedBy: req.authUser!.username,
    };
    store.assets[idx] = updated;
    saveStore(store);
    res.json({ asset: updated });
  });

  app.delete('/api/assets/:id', requireAuth, requireRole(['ti', 'gestor']), (req, res) => {
    const idx = store.assets.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Bem não encontrado.' });
      return;
    }
    store.assets.splice(idx, 1);
    saveStore(store);
    res.json({ ok: true });
  });

  // -------- IT ADMIN: USER CREDENTIALS MANAGEMENT --------
  app.get('/api/users', requireAuth, requireRole(['ti']), (_req, res) => {
    const list = store.users.map(toPublicUser).sort((a, b) => a.fullName.localeCompare(b.fullName, 'pt'));
    res.json({ users: list });
  });

  app.post('/api/users', requireAuth, requireRole(['ti']), (req: AuthedRequest, res) => {
    const fullName = cleanText(req.body?.fullName, 100);
    const username = normalizeUsername(req.body?.username);
    const department = cleanText(req.body?.department, 100);
    const contact = cleanText(req.body?.contact, 100);
    const roleRaw = cleanText(req.body?.role, 20) as UserRole;
    const mustChangePassword = Boolean(req.body?.mustChangePassword ?? true);
    const customPassword = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

    if (!fullName || fullName.length < 2) {
      res.status(400).json({ error: 'O nome completo é obrigatório.' });
      return;
    }
    if (!isValidUsername(username)) {
      res.status(400).json({
        error: 'Nome de utilizador inválido (use 3–40 caracteres: letras, números, ponto, hífen ou _).',
      });
      return;
    }
    if (!VALID_ROLES.has(roleRaw)) {
      res.status(400).json({ error: 'Perfil de acesso inválido.' });
      return;
    }
    if (store.users.some((u) => u.username === username)) {
      res.status(409).json({ error: 'Já existe uma conta com este nome de utilizador.' });
      return;
    }

    const tempPassword = customPassword || generateSecureTempPassword();
    if (tempPassword.length < 8) {
      res.status(400).json({ error: 'A palavra-passe deve ter pelo menos 8 caracteres.' });
      return;
    }

    const { salt, hash } = hashPassword(tempPassword);
    const now = new Date().toISOString();
    const user: StoredUser = {
      id: crypto.randomUUID(),
      username,
      fullName,
      department: department || 'Geral',
      contact,
      role: roleRaw,
      active: true,
      mustChangePassword,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: now,
      createdBy: req.authUser!.username,
      lastLoginAt: null,
    };
    store.users.push(user);
    saveStore(store);

    res.status(201).json({
      user: toPublicUser(user),
      credentialSlip: {
        fullName: user.fullName,
        username: user.username,
        temporaryPassword: tempPassword,
        department: user.department,
        role: user.role,
        issuedAt: now,
        mustChangePassword: user.mustChangePassword,
        reason: 'criacao',
      },
    });
  });

  app.patch('/api/users/:id', requireAuth, requireRole(['ti']), (req: AuthedRequest, res) => {
    const user = store.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'Utilizador não encontrado.' });
      return;
    }

    if (typeof req.body?.fullName === 'string') {
      const name = cleanText(req.body.fullName, 100);
      if (!name) {
        res.status(400).json({ error: 'O nome completo não pode ficar vazio.' });
        return;
      }
      user.fullName = name;
    }
    if (typeof req.body?.department === 'string') {
      user.department = cleanText(req.body.department, 100) || 'Geral';
    }
    if (typeof req.body?.contact === 'string') {
      user.contact = cleanText(req.body.contact, 100);
    }
    if (typeof req.body?.role === 'string' && VALID_ROLES.has(req.body.role as UserRole)) {
      if (user.id === req.authUser!.id && req.body.role !== 'ti') {
        res.status(400).json({ error: 'Não pode remover o seu próprio perfil de T.I.' });
        return;
      }
      user.role = req.body.role as UserRole;
    }
    if (typeof req.body?.active === 'boolean') {
      if (user.id === req.authUser!.id && !req.body.active) {
        res.status(400).json({ error: 'Não pode desativar a sua própria conta.' });
        return;
      }
      user.active = req.body.active;
      if (!user.active) {
        revokeUserSessions(user.id);
      }
    }

    saveStore(store);
    res.json({ user: toPublicUser(user) });
  });

  app.post('/api/users/:id/reset-password', requireAuth, requireRole(['ti']), (req, res) => {
    const user = store.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'Utilizador não encontrado.' });
      return;
    }
    const customPassword = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    const tempPassword = customPassword || generateSecureTempPassword();
    if (tempPassword.length < 8) {
      res.status(400).json({ error: 'A palavra-passe temporária deve ter pelo menos 8 caracteres.' });
      return;
    }

    const { salt, hash } = hashPassword(tempPassword);
    user.passwordSalt = salt;
    user.passwordHash = hash;
    user.mustChangePassword = true;
    revokeUserSessions(user.id);
    saveStore(store);

    res.json({
      user: toPublicUser(user),
      credentialSlip: {
        fullName: user.fullName,
        username: user.username,
        temporaryPassword: tempPassword,
        department: user.department,
        role: user.role,
        issuedAt: new Date().toISOString(),
        mustChangePassword: true,
        reason: 'redefinicao',
      },
    });
  });

  app.post('/api/users/:id/revoke-sessions', requireAuth, requireRole(['ti']), (req, res) => {
    const user = store.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'Utilizador não encontrado.' });
      return;
    }
    revokeUserSessions(user.id);
    saveStore(store);
    res.json({ ok: true });
  });

  // -------- IT ADMIN: PASSWORD RESET REQUESTS --------
  app.get('/api/reset-requests', requireAuth, requireRole(['ti']), (_req, res) => {
    res.json({ requests: store.resetRequests });
  });

  app.post('/api/reset-requests/:id/resolve', requireAuth, requireRole(['ti']), (req: AuthedRequest, res) => {
    const reqItem = store.resetRequests.find((r) => r.id === req.params.id);
    if (!reqItem) {
      res.status(404).json({ error: 'Pedido não encontrado.' });
      return;
    }
    const user = store.users.find((u) => u.username === reqItem.username);
    if (!user) {
      res.status(404).json({
        error: 'Não existe nenhuma conta ativa com este nome de utilizador. Pode rejeitar o pedido ou criar a conta.',
      });
      return;
    }

    const tempPassword = generateSecureTempPassword();
    const { salt, hash } = hashPassword(tempPassword);
    user.passwordSalt = salt;
    user.passwordHash = hash;
    user.mustChangePassword = true;
    revokeUserSessions(user.id);

    reqItem.status = 'resolvido';
    reqItem.resolvedAt = new Date().toISOString();
    reqItem.resolvedBy = req.authUser!.username;
    saveStore(store);

    res.json({
      request: reqItem,
      user: toPublicUser(user),
      credentialSlip: {
        fullName: user.fullName,
        username: user.username,
        temporaryPassword: tempPassword,
        department: user.department,
        role: user.role,
        issuedAt: new Date().toISOString(),
        mustChangePassword: true,
        reason: 'redefinicao',
      },
    });
  });

  app.post('/api/reset-requests/:id/dismiss', requireAuth, requireRole(['ti']), (req: AuthedRequest, res) => {
    const reqItem = store.resetRequests.find((r) => r.id === req.params.id);
    if (!reqItem) {
      res.status(404).json({ error: 'Pedido não encontrado.' });
      return;
    }
    reqItem.status = 'rejeitado';
    reqItem.resolvedAt = new Date().toISOString();
    reqItem.resolvedBy = req.authUser!.username;
    saveStore(store);
    res.json({ request: reqItem });
  });

  // Unknown API route handler
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint não encontrado.' });
  });

  // Vite middleware in dev, static dist in prod
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
