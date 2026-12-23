import { useState, type FormEvent } from 'react';
import { ArrowLeft, Check, Eye, EyeOff, Lock, ShieldCheck, User } from 'lucide-react';
import { apiRequest, ApiError } from '../lib/api';
import type { LoginResponse } from '../types';

interface LoginViewProps {
  needsBootstrap: boolean;
  initialScope?: 'user' | 'ti';
  onAuthenticated: (token: string, user: LoginResponse['user'], openAdminPanel?: boolean) => void;
  onBootstrapCompleted: () => void;
  onBackToSite?: () => void;
}

const REMEMBERED_USER_KEY = 'msc_last_username';

function readRememberedUsername(): string {
  try {
    return window.localStorage.getItem(REMEMBERED_USER_KEY) || '';
  } catch {
    return '';
  }
}

export function LoginView({
  needsBootstrap,
  initialScope = 'user',
  onAuthenticated,
  onBootstrapCompleted,
  onBackToSite,
}: LoginViewProps) {
  const initialSaved = readRememberedUsername();
  const [mode, setMode] = useState<'login' | 'bootstrap' | 'forgot'>(
    needsBootstrap ? 'bootstrap' : 'login',
  );
  const [loginScope, setLoginScope] = useState<'user' | 'ti'>(initialScope);

  // Login state
  const [username, setUsername] = useState(initialSaved);
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(Boolean(initialSaved));
  const [showPassword, setShowPassword] = useState(false);

  // Bootstrap state (first-run T.I. admin claim)
  const [adminFullName, setAdminFullName] = useState('');
  const [adminUsername, setAdminUsername] = useState('ti.admin');
  const [adminDepartment, setAdminDepartment] = useState('Tecnologias de Informação');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  // Forgot password state
  const [resetUsername, setResetUsername] = useState(initialSaved);
  const [resetDepartment, setResetDepartment] = useState('');
  const [resetNote, setResetNote] = useState('');
  const [resetSubmitted, setResetSubmitted] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError('Indique o utilizador e a palavra-passe.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<LoginResponse>('/api/auth/login', {
        method: 'POST',
        body: { username: username.trim(), password },
      });
      if (loginScope === 'ti' && res.user.role !== 'ti') {
        try {
          await apiRequest('/api/auth/logout', { method: 'POST', token: res.token });
        } catch {
          // Ignore logout errors
        }
        setError('Esta conta não tem perfil de Administrador T.I. Utilize o acesso de Utilizador.');
        return;
      }
      try {
        if (rememberMe) {
          window.localStorage.setItem(REMEMBERED_USER_KEY, res.user.username);
        } else {
          window.localStorage.removeItem(REMEMBERED_USER_KEY);
        }
      } catch {
        // Ignore storage restrictions
      }
      onAuthenticated(res.token, res.user, loginScope === 'ti');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao iniciar sessão.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleBootstrap(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (adminFullName.trim().length < 2) {
      setError('Indique o nome completo do responsável de T.I.');
      return;
    }
    if (adminPassword.length < 8) {
      setError('A palavra-passe inicial deve ter pelo menos 8 caracteres.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<LoginResponse>('/api/auth/bootstrap', {
        method: 'POST',
        body: {
          fullName: adminFullName.trim(),
          username: adminUsername.trim(),
          department: adminDepartment.trim(),
          password: adminPassword,
        },
      });
      onBootstrapCompleted();
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível concluir a configuração.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetRequest(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!resetUsername.trim()) {
      setError('Indique o seu nome de utilizador.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>('/api/auth/reset-request', {
        method: 'POST',
        body: {
          username: resetUsername.trim(),
          department: resetDepartment.trim(),
          note: resetNote.trim(),
        },
      });
      setResetSubmitted(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao enviar o pedido.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-backdrop relative min-h-screen w-full flex flex-col items-center justify-center px-4 py-10 overflow-hidden">
      {onBackToSite && (
        <button
          type="button"
          onClick={onBackToSite}
          className="absolute top-5 left-5 z-20 inline-flex items-center gap-1.5 text-xs font-medium text-white/85 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar ao site</span>
        </button>
      )}
      <div className="relative z-10 mb-6 flex flex-col items-center text-center text-white/95">
        <img
          src="/assets/aistudio/logo-iasd-preto__2__afde1eee.webp"
          alt="Igreja Adventista do Sétimo Dia"
          referrerPolicy="no-referrer"
          className="w-16 h-16 object-contain brightness-0 invert mb-2 drop-shadow-sm"
        />
        <p className="text-xs tracking-[0.14em] uppercase text-white/80 font-medium">
          Igreja Adventista do Sétimo Dia
        </p>
        <p className="mt-0.5 text-base sm:text-lg font-semibold tracking-tight text-white">
          Missão Sul de Luanda e Cabinda
        </p>
      </div>

      <section
        aria-label="Acesso à plataforma"
        className="login-glass-card relative z-10 w-full max-w-[440px] rounded-[20px] px-7 sm:px-10 pt-9 pb-9 overflow-hidden"
      >
        {/* Diagonal glass sheen mirroring the reference login card */}
        <div
          aria-hidden="true"
          className="login-glass-sheen pointer-events-none absolute inset-0 rounded-[20px]"
        />

        <div className="relative z-10">
          {/* Circular silhouette avatar */}
          <div className="flex justify-center mb-6">
            <div className="w-28 h-28 rounded-full bg-white/18 flex items-end justify-center overflow-hidden shadow-inner">
              {mode === 'bootstrap' || (mode === 'login' && loginScope === 'ti') ? (
                <div className="w-full h-full flex items-center justify-center text-white/85">
                  <ShieldCheck className="w-12 h-12" strokeWidth={1.6} />
                </div>
              ) : (
                <svg
                  viewBox="0 0 120 120"
                  className="w-full h-full text-white/65"
                  aria-hidden="true"
                >
                  <circle cx="60" cy="43" r="21" fill="currentColor" />
                  <path
                    d="M18 118c3-24 19-39 42-39s39 15 42 39"
                    fill="currentColor"
                  />
                </svg>
              )}
            </div>
          </div>

          {mode === 'login' && (
            <div
              role="tablist"
              aria-label="Tipo de acesso"
              className="grid grid-cols-2 border-b border-white/25 mb-5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={loginScope === 'user'}
                onClick={() => {
                  setError(null);
                  setLoginScope('user');
                }}
                className={`pb-2.5 text-xs font-semibold tracking-[0.06em] uppercase border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  loginScope === 'user'
                    ? 'border-white text-white'
                    : 'border-transparent text-white/65 hover:text-white/90'
                }`}
              >
                Utilizador
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={loginScope === 'ti'}
                onClick={() => {
                  setError(null);
                  setLoginScope('ti');
                  if (!username.trim()) {
                    setUsername('ti.admin');
                  }
                }}
                className={`pb-2.5 text-xs font-semibold tracking-[0.06em] uppercase border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  loginScope === 'ti'
                    ? 'border-white text-white'
                    : 'border-transparent text-white/65 hover:text-white/90'
                }`}
              >
                Administrador T.I.
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-sm bg-[#2b0933]/70 border border-rose-300/40 px-3.5 py-2.5 text-sm text-rose-100"
            >
              {error}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-username" className="sr-only">
                  Utilizador
                </label>
                <div className="flex h-12 w-full shadow-sm">
                  <div className="w-12 shrink-0 bg-white flex items-center justify-center text-[#5b5e73]">
                    <User className="w-5 h-5" fill="currentColor" strokeWidth={1.6} />
                  </div>
                  <input
                    id="login-username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    placeholder={loginScope === 'ti' ? 'Utilizador T.I. (ex: ti.admin)' : 'Utilizador'}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full bg-[#e5e7ee]/95 px-4 text-[15px] text-[#1c1f33] placeholder:text-[#6e7389] focus:outline-none focus:bg-white transition-colors"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="sr-only">
                  Palavra-passe
                </label>
                <div className="relative flex h-12 w-full shadow-sm">
                  <div className="w-12 shrink-0 bg-white flex items-center justify-center text-[#5b5e73]">
                    <Lock className="w-5 h-5" fill="currentColor" strokeWidth={1.6} />
                  </div>
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Palavra-passe"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-[#e5e7ee]/95 pl-4 pr-11 text-[15px] text-[#1c1f33] placeholder:text-[#6e7389] focus:outline-none focus:bg-white transition-colors"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
                    className="absolute right-0 top-0 h-12 w-10 flex items-center justify-center text-[#5b5e73] hover:text-[#14172a] transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1 pb-2 text-[13px] text-white/95">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="sr-only"
                  />
                  <span
                    className={`w-4 h-4 flex items-center justify-center transition-colors ${
                      rememberMe ? 'bg-[#46495c] text-white' : 'bg-white/80 text-transparent'
                    }`}
                  >
                    <Check className="w-3 h-3" strokeWidth={3} />
                  </span>
                  <span>Lembrar utilizador</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setResetSubmitted(null);
                    setResetUsername(username);
                    setMode('forgot');
                  }}
                  className="italic text-white/90 hover:text-white underline-offset-4 hover:underline transition-colors cursor-pointer"
                >
                  Esqueceu a palavra-passe?
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 bg-[#05044d] hover:bg-[#0d0a70] disabled:opacity-65 text-white text-sm font-semibold tracking-[0.16em] uppercase transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {submitting
                  ? 'A validar...'
                  : loginScope === 'ti'
                    ? 'ENTRAR NO T.I.'
                    : 'ENTRAR'}
              </button>

              {needsBootstrap && (
                <div className="pt-3 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setMode('bootstrap');
                    }}
                    className="text-xs text-white/85 hover:text-white underline underline-offset-4 cursor-pointer"
                  >
                    Configurar acesso inicial do T.I.
                  </button>
                </div>
              )}
            </form>
          )}

          {mode === 'bootstrap' && (
            <form onSubmit={handleBootstrap} className="space-y-3.5">
              <div className="text-center mb-3">
                <h1 className="text-base font-semibold text-white tracking-tight">
                  Configuração inicial de acesso T.I.
                </h1>
                <p className="mt-1 text-xs text-white/80 leading-relaxed">
                  Defina o primeiro administrador de T.I. para criar e atribuir credenciais aos
                  restantes utilizadores.
                </p>
              </div>

              <input
                type="text"
                placeholder="Nome completo do responsável T.I."
                value={adminFullName}
                onChange={(e) => setAdminFullName(e.target.value)}
                className="w-full h-11 bg-[#e5e7ee]/95 px-3.5 text-sm text-[#1c1f33] placeholder:text-[#6e7389] focus:outline-none focus:bg-white"
                required
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Utilizador (ex: ti.admin)"
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  className="w-full h-11 bg-[#e5e7ee]/95 px-3.5 text-sm text-[#1c1f33] placeholder:text-[#6e7389] focus:outline-none focus:bg-white font-mono"
                  required
                />
                <input
                  type="text"
                  placeholder="Departamento"
                  value={adminDepartment}
                  onChange={(e) => setAdminDepartment(e.target.value)}
                  className="w-full h-11 bg-[#e5e7ee]/95 px-3.5 text-sm text-[#1c1f33] placeholder:text-[#6e7389] focus:outline-none focus:bg-white"
                />
              </div>

              <div className="relative">
                <input
                  type={showAdminPassword ? 'text' : 'password'}
                  placeholder="Palavra-passe inicial (mín. 8 caracteres)"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  autoComplete="new-password"
                  className="w-full h-11 bg-[#e5e7ee]/95 pl-3.5 pr-11 text-sm text-[#1c1f33] placeholder:text-[#6e7389] focus:outline-none focus:bg-white"
                  required
                  minLength={8}
                />
                <button
                  type="button"
                  onClick={() => setShowAdminPassword((s) => !s)}
                  aria-label={showAdminPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
                  className="absolute right-0 top-0 h-11 w-10 flex items-center justify-center text-[#5b5e73] hover:text-[#14172a] transition-colors cursor-pointer"
                >
                  {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 mt-1 bg-[#05044d] hover:bg-[#0d0a70] disabled:opacity-65 text-white text-sm font-semibold tracking-[0.12em] uppercase transition-colors cursor-pointer"
              >
                {submitting ? 'A criar acesso...' : 'ATIVAR ACESSO T.I.'}
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode('login');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs text-white/85 hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Já tenho credenciais</span>
                </button>
              </div>
            </form>
          )}

          {mode === 'forgot' && (
            <div className="space-y-4">
              <div className="text-center">
                <h1 className="text-base font-semibold text-white">
                  Solicitar recuperação ao T.I.
                </h1>
                <p className="mt-1 text-xs text-white/80 leading-relaxed">
                  As credenciais são geridas exclusivamente pelo departamento de T.I. Envie o seu
                  pedido abaixo.
                </p>
              </div>

              {resetSubmitted ? (
                <div className="space-y-4">
                  <div className="rounded-sm bg-[#05044d]/60 border border-white/30 px-4 py-3 text-sm text-white leading-relaxed">
                    {resetSubmitted}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setResetSubmitted(null);
                      setMode('login');
                    }}
                    className="w-full h-12 bg-[#05044d] hover:bg-[#0d0a70] text-white text-sm font-semibold tracking-[0.14em] uppercase transition-colors cursor-pointer"
                  >
                    VOLTAR AO ACESSO
                  </button>
                </div>
              ) : (
                <form onSubmit={handleResetRequest} className="space-y-3.5">
                  <input
                    type="text"
                    placeholder="Nome de utilizador"
                    value={resetUsername}
                    onChange={(e) => setResetUsername(e.target.value)}
                    className="w-full h-11 bg-[#e5e7ee]/95 px-3.5 text-sm text-[#1c1f33] placeholder:text-[#6e7389] focus:outline-none focus:bg-white"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Departamento (opcional)"
                    value={resetDepartment}
                    onChange={(e) => setResetDepartment(e.target.value)}
                    className="w-full h-11 bg-[#e5e7ee]/95 px-3.5 text-sm text-[#1c1f33] placeholder:text-[#6e7389] focus:outline-none focus:bg-white"
                  />
                  <textarea
                    placeholder="Observação para o técnico de T.I. (opcional)"
                    value={resetNote}
                    onChange={(e) => setResetNote(e.target.value)}
                    rows={2}
                    className="w-full bg-[#e5e7ee]/95 px-3.5 py-2.5 text-sm text-[#1c1f33] placeholder:text-[#6e7389] focus:outline-none focus:bg-white resize-none"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-12 bg-[#05044d] hover:bg-[#0d0a70] disabled:opacity-65 text-white text-sm font-semibold tracking-[0.12em] uppercase transition-colors cursor-pointer"
                  >
                    {submitting ? 'A enviar...' : 'ENVIAR PEDIDO'}
                  </button>
                  <div className="pt-1 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setMode('login');
                      }}
                      className="inline-flex items-center gap-1.5 text-xs text-white/85 hover:text-white cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Voltar ao login</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </section>

      <p className="relative z-10 mt-6 text-xs text-white/60 text-center">
        Registo de Património · Acesso reservado a utilizadores autorizados pelo T.I.
      </p>
    </main>
  );
}
