import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { KeyRound, RefreshCw, UserCheck, UserPlus, UserX, X } from 'lucide-react';
import { apiRequest, ApiError } from '../lib/api';
import { formatDateTimePt, generateClientPassword, slugifyUsername } from '../lib/format';
import {
  USER_ROLE_LABELS,
  type CredentialSlip,
  type PublicUser,
  type ResetRequestRecord,
  type UserRole,
} from '../types';
import { CredentialSlipModal } from './CredentialSlipModal';

interface ItAdminViewProps {
  token: string;
  currentUserId: string;
  onUnauthorized: () => void;
}

export function ItAdminView({ token, currentUserId, onUnauthorized }: ItAdminViewProps) {
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [requests, setRequests] = useState<ResetRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create user form
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameEdited, setUsernameEdited] = useState(false);
  const [department, setDepartment] = useState('');
  const [contact, setContact] = useState('');
  const [role, setRole] = useState<UserRole>('gestor');
  const [password, setPassword] = useState(() => generateClientPassword());
  const [mustChangePassword, setMustChangePassword] = useState(true);
  const [creating, setCreating] = useState(false);

  const [slip, setSlip] = useState<CredentialSlip | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [usersRes, reqRes] = await Promise.all([
        apiRequest<{ users: PublicUser[] }>('/api/users', { token }),
        apiRequest<{ requests: ResetRequestRecord[] }>('/api/reset-requests', { token }),
      ]);
      setUsers(usersRes.users);
      setRequests(reqRes.requests);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Erro ao carregar dados do T.I.');
    } finally {
      setLoading(false);
    }
  }, [token, onUnauthorized]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setCreating(true);

    try {
      const res = await apiRequest<{ user: PublicUser; credentialSlip: CredentialSlip }>(
        '/api/users',
        {
          method: 'POST',
          token,
          body: {
            fullName: fullName.trim(),
            username: username.trim(),
            department: department.trim() || 'Geral',
            contact: contact.trim(),
            role,
            password: password.trim(),
            mustChangePassword,
          },
        },
      );
      setUsers((prev) =>
        [...prev, res.user].sort((a, b) => a.fullName.localeCompare(b.fullName, 'pt')),
      );
      setSlip(res.credentialSlip);
      setFeedback(`Credenciais criadas para ${res.user.fullName} (${res.user.username}).`);
      setFullName('');
      setUsername('');
      setUsernameEdited(false);
      setDepartment('');
      setContact('');
      setRole('gestor');
      setPassword(generateClientPassword());
      setMustChangePassword(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Não foi possível criar o utilizador.');
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleActive(user: PublicUser) {
    setBusyUserId(user.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ user: PublicUser }>(`/api/users/${user.id}`, {
        method: 'PATCH',
        token,
        body: { active: !user.active },
      });
      setUsers((prev) => prev.map((u) => (u.id === user.id ? res.user : u)));
      setFeedback(
        res.user.active
          ? `Conta ${res.user.username} reativada.`
          : `Conta ${res.user.username} desativada e sessões encerradas.`,
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Não foi possível atualizar a conta.');
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleRoleChange(user: PublicUser, nextRole: UserRole) {
    setBusyUserId(user.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ user: PublicUser }>(`/api/users/${user.id}`, {
        method: 'PATCH',
        token,
        body: { role: nextRole },
      });
      setUsers((prev) => prev.map((u) => (u.id === user.id ? res.user : u)));
      setFeedback(`Perfil de ${res.user.username} alterado para ${USER_ROLE_LABELS[nextRole]}.`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Não foi possível alterar o perfil.');
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleResetPassword(user: PublicUser) {
    setBusyUserId(user.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ user: PublicUser; credentialSlip: CredentialSlip }>(
        `/api/users/${user.id}/reset-password`,
        {
          method: 'POST',
          token,
          body: {},
        },
      );
      setUsers((prev) => prev.map((u) => (u.id === user.id ? res.user : u)));
      setSlip(res.credentialSlip);
      setFeedback(`Nova palavra-passe temporária gerada para ${user.username}.`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Erro ao redefinir palavra-passe.');
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleResolveRequest(item: ResetRequestRecord) {
    setBusyRequestId(item.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{
        request: ResetRequestRecord;
        user: PublicUser;
        credentialSlip: CredentialSlip;
      }>(`/api/reset-requests/${item.id}/resolve`, {
        method: 'POST',
        token,
      });
      setRequests((prev) => prev.map((r) => (r.id === item.id ? res.request : r)));
      setUsers((prev) => prev.map((u) => (u.id === res.user.id ? res.user : u)));
      setSlip(res.credentialSlip);
      setFeedback(`Pedido resolvido para ${item.username}. Entregue a nova senha temporária.`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Não foi possível resolver o pedido.');
    } finally {
      setBusyRequestId(null);
    }
  }

  async function handleDismissRequest(item: ResetRequestRecord) {
    setBusyRequestId(item.id);
    setError(null);
    try {
      const res = await apiRequest<{ request: ResetRequestRecord }>(
        `/api/reset-requests/${item.id}/dismiss`,
        {
          method: 'POST',
          token,
        },
      );
      setRequests((prev) => prev.map((r) => (r.id === item.id ? res.request : r)));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Não foi possível rejeitar o pedido.');
    } finally {
      setBusyRequestId(null);
    }
  }

  const pendingRequests = requests.filter((r) => r.status === 'pendente');

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-msc-border pb-4">
        <div>
          <h2 className="text-lg font-semibold text-msc-ink">
            Gestão de acessos e credenciais (T.I.)
          </h2>
          <p className="mt-0.5 text-xs text-msc-muted">
            Crie contas, atribua perfis de acesso e emita palavras-passe temporárias para os
            utilizadores da Missão Sul de Luanda e Cabinda.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-msc-ink bg-white border border-msc-border hover:bg-msc-canvas rounded-sm cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Atualizar</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-4 border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 rounded-sm"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dispensar erro"
            className="cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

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
            className="cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Create New User Form */}
      <section
        aria-label="Emitir novas credenciais"
        className="bg-white border border-msc-border rounded-sm p-6"
      >
        <div className="pb-4 mb-5 border-b border-msc-border">
          <h3 className="text-base font-semibold text-msc-ink">Atribuir acesso a utilizador</h3>
          <p className="mt-0.5 text-xs text-msc-muted">
            Ao criar a conta será exibido um comprovativo único com o utilizador e a palavra-passe
            temporária para entrega ao colaborador.
          </p>
        </div>

        <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label htmlFor="u-fullname" className="block text-xs font-medium text-msc-muted mb-1.5">
              Nome completo
            </label>
            <input
              id="u-fullname"
              type="text"
              placeholder="Ex.: Ana Paula Mendes"
              value={fullName}
              onChange={(e) => {
                const next = e.target.value;
                setFullName(next);
                if (!usernameEdited) {
                  setUsername(slugifyUsername(next));
                }
              }}
              maxLength={100}
              className="w-full h-10 px-3 text-sm bg-white border border-msc-border rounded-sm text-msc-ink placeholder:text-[#8b90a8] focus:outline-none focus:border-msc-indigo"
              required
            />
          </div>

          <div>
            <label htmlFor="u-username" className="block text-xs font-medium text-msc-muted mb-1.5">
              Nome de utilizador
            </label>
            <input
              id="u-username"
              type="text"
              placeholder="ex: ana.mendes"
              value={username}
              onChange={(e) => {
                setUsernameEdited(true);
                setUsername(e.target.value.toLowerCase().replace(/\s+/g, '.'));
              }}
              maxLength={40}
              className="w-full h-10 px-3 text-sm font-mono bg-white border border-msc-border rounded-sm text-msc-ink placeholder:text-[#8b90a8] focus:outline-none focus:border-msc-indigo"
              required
            />
          </div>

          <div>
            <label htmlFor="u-department" className="block text-xs font-medium text-msc-muted mb-1.5">
              Departamento
            </label>
            <input
              id="u-department"
              type="text"
              placeholder="Ex.: Secretaria, Tesouraria, Património"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              maxLength={100}
              className="w-full h-10 px-3 text-sm bg-white border border-msc-border rounded-sm text-msc-ink placeholder:text-[#8b90a8] focus:outline-none focus:border-msc-indigo"
            />
          </div>

          <div>
            <label htmlFor="u-contact" className="block text-xs font-medium text-msc-muted mb-1.5">
              Contacto interno (opcional)
            </label>
            <input
              id="u-contact"
              type="text"
              placeholder="E-mail ou telefone"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              maxLength={100}
              className="w-full h-10 px-3 text-sm bg-white border border-msc-border rounded-sm text-msc-ink placeholder:text-[#8b90a8] focus:outline-none focus:border-msc-indigo"
            />
          </div>

          <div>
            <label htmlFor="u-role" className="block text-xs font-medium text-msc-muted mb-1.5">
              Perfil de acesso
            </label>
            <select
              id="u-role"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full h-10 px-3 text-sm bg-white border border-msc-border rounded-sm text-msc-ink focus:outline-none focus:border-msc-indigo"
            >
              <option value="gestor">{USER_ROLE_LABELS.gestor}</option>
              <option value="consulta">{USER_ROLE_LABELS.consulta}</option>
              <option value="ti">{USER_ROLE_LABELS.ti}</option>
            </select>
          </div>

          <div>
            <label htmlFor="u-password" className="block text-xs font-medium text-msc-muted mb-1.5">
              Palavra-passe temporária
            </label>
            <div className="flex gap-2">
              <input
                id="u-password"
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-msc-border rounded-sm text-msc-ink focus:outline-none focus:border-msc-indigo"
                required
              />
              <button
                type="button"
                onClick={() => setPassword(generateClientPassword())}
                title="Gerar palavra-passe aleatória"
                className="h-10 px-3 text-xs font-medium text-msc-ink bg-msc-canvas border border-msc-border hover:bg-[#e9ecf5] rounded-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                Gerar
              </button>
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <label className="inline-flex items-center gap-2 text-xs text-msc-ink cursor-pointer">
              <input
                type="checkbox"
                checked={mustChangePassword}
                onChange={(e) => setMustChangePassword(e.target.checked)}
                className="w-4 h-4 accent-[#05044d]"
              />
              <span>Exigir alteração de palavra-passe no primeiro acesso</span>
            </label>

            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-msc-navy hover:bg-msc-indigo disabled:opacity-65 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{creating ? 'A emitir...' : 'Criar utilizador e gerar credenciais'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Pending Password Recovery Requests */}
      {pendingRequests.length > 0 && (
        <section aria-label="Pedidos de recuperação pendentes" className="space-y-3">
          <h3 className="text-base font-semibold text-msc-ink">
            Pedidos de recuperação pendentes ({pendingRequests.length})
          </h3>
          <div className="bg-white border border-msc-border rounded-sm overflow-x-auto">
            <table className="w-full min-w-[680px] text-left border-collapse">
              <thead>
                <tr className="border-b border-msc-border text-xs font-medium text-msc-muted bg-[#fafbfe]">
                  <th className="py-3 px-4">Utilizador</th>
                  <th className="py-3 px-4">Departamento</th>
                  <th className="py-3 px-4">Observação</th>
                  <th className="py-3 px-4 whitespace-nowrap">Data do pedido</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-msc-border text-sm">
                {pendingRequests.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 px-4 font-mono text-[13px] font-medium text-msc-navy">
                      {item.username}
                    </td>
                    <td className="py-3 px-4 text-[13px] text-msc-ink">
                      {item.department || '—'}
                    </td>
                    <td className="py-3 px-4 text-[13px] text-msc-muted">
                      {item.note || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-msc-muted whitespace-nowrap">
                      {formatDateTimePt(item.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyRequestId === item.id}
                          onClick={() => handleResolveRequest(item)}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-msc-navy hover:bg-msc-indigo disabled:opacity-60 rounded-sm cursor-pointer"
                        >
                          Gerar nova senha
                        </button>
                        <button
                          type="button"
                          disabled={busyRequestId === item.id}
                          onClick={() => handleDismissRequest(item)}
                          className="px-2.5 py-1.5 text-xs font-medium text-msc-muted hover:text-rose-700 cursor-pointer"
                        >
                          Rejeitar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Users Table */}
      <section aria-label="Utilizadores registados" className="space-y-3">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="text-base font-semibold text-msc-ink">
            Utilizadores com acesso ({users.length})
          </h3>
        </div>

        <div className="bg-white border border-msc-border rounded-sm overflow-x-auto">
          {loading ? (
            <div className="divide-y divide-msc-border">
              {[0, 1].map((i) => (
                <div key={i} className="px-5 py-4 flex items-center justify-between animate-pulse">
                  <div className="h-4 w-44 bg-slate-200 rounded-sm" />
                  <div className="h-4 w-28 bg-slate-200 rounded-sm" />
                  <div className="h-4 w-24 bg-slate-200 rounded-sm" />
                </div>
              ))}
            </div>
          ) : (
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead>
                <tr className="border-b border-msc-border text-xs font-medium text-msc-muted bg-[#fafbfe]">
                  <th className="py-3 px-4">Nome / Utilizador</th>
                  <th className="py-3 px-4">Departamento</th>
                  <th className="py-3 px-4">Perfil</th>
                  <th className="py-3 px-4 whitespace-nowrap">Estado</th>
                  <th className="py-3 px-4 whitespace-nowrap">Último acesso</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Gestão</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-msc-border text-sm">
                {users.map((u) => {
                  const isSelf = u.id === currentUserId;
                  const isBusy = busyUserId === u.id;
                  return (
                    <tr key={u.id} className="hover:bg-[#f8f9fd] transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-medium text-msc-ink">{u.fullName}</p>
                        <p className="text-xs text-msc-muted font-mono">
                          {u.username}
                          {u.contact ? ` · ${u.contact}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-[13px] text-msc-ink">{u.department}</td>
                      <td className="py-3 px-4">
                        {u.isEnvAdmin || isSelf ? (
                          <span className="text-[13px] text-msc-ink">
                            {USER_ROLE_LABELS[u.role]}
                          </span>
                        ) : (
                          <select
                            value={u.role}
                            disabled={isBusy}
                            aria-label={`Perfil de ${u.fullName}`}
                            onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                            className="h-8 px-2 text-xs bg-white border border-msc-border rounded-sm text-msc-ink"
                          >
                            <option value="gestor">{USER_ROLE_LABELS.gestor}</option>
                            <option value="consulta">{USER_ROLE_LABELS.consulta}</option>
                            <option value="ti">{USER_ROLE_LABELS.ti}</option>
                          </select>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[13px] whitespace-nowrap">
                        {!u.active ? (
                          <span className="text-rose-700 font-medium">Desativado</span>
                        ) : u.mustChangePassword ? (
                          <span className="text-amber-700 font-medium">Senha temporária</span>
                        ) : (
                          <span className="text-emerald-700 font-medium">Ativo</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-msc-muted whitespace-nowrap">
                        {formatDateTimePt(u.lastLoginAt)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {u.isEnvAdmin ? (
                          <span className="text-xs text-msc-muted">Gerido por ambiente</span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleResetPassword(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-msc-navy border border-msc-border bg-white hover:bg-msc-canvas rounded-sm cursor-pointer disabled:opacity-60"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              <span>Redefinir senha</span>
                            </button>
                            {!isSelf && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleToggleActive(u)}
                                aria-label={u.active ? `Desativar ${u.username}` : `Ativar ${u.username}`}
                                title={u.active ? 'Desativar conta' : 'Ativar conta'}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-msc-border bg-white hover:bg-msc-canvas rounded-sm cursor-pointer disabled:opacity-60 ${
                                  u.active ? 'text-rose-700' : 'text-emerald-700'
                                }`}
                              >
                                {u.active ? (
                                  <>
                                    <UserX className="w-3.5 h-3.5" />
                                    <span>Desativar</span>
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="w-3.5 h-3.5" />
                                    <span>Ativar</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {slip && <CredentialSlipModal slip={slip} onClose={() => setSlip(null)} />}
    </div>
  );
}
