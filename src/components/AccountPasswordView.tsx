import { useState, type FormEvent } from 'react';
import { apiRequest, ApiError } from '../lib/api';
import { USER_ROLE_LABELS, type PublicUser } from '../types';

interface AccountPasswordViewProps {
  token: string;
  user: PublicUser;
  forced?: boolean;
  onUserUpdated: (user: PublicUser) => void;
  onLogout: () => void;
  onUnauthorized: () => void;
}

export function AccountPasswordView({
  token,
  user,
  forced = false,
  onUserUpdated,
  onLogout,
  onUnauthorized,
}: AccountPasswordViewProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (newPassword.length < 8) {
      setError('A nova palavra-passe deve ter pelo menos 8 caracteres.');
      return;
    }

    setSaving(true);
    try {
      const res = await apiRequest<{ user: PublicUser }>('/api/auth/change-password', {
        method: 'POST',
        token,
        body: {
          currentPassword,
          newPassword,
        },
      });
      setCurrentPassword('');
      setNewPassword('');
      setSuccess('Palavra-passe atualizada com sucesso.');
      onUserUpdated(res.user);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401 && !forced) {
        onUnauthorized();
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Erro ao atualizar a palavra-passe.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={forced ? 'login-backdrop min-h-screen flex items-center justify-center p-4' : 'max-w-xl'}>
      <section className="w-full max-w-md bg-white border border-msc-border rounded-sm p-6 sm:p-7">
        <h2 className="text-lg font-semibold text-msc-ink">
          {forced ? 'Defina a sua palavra-passe pessoal' : 'A minha conta'}
        </h2>
        <p className="mt-1 text-xs text-msc-muted leading-relaxed">
          {forced
            ? 'Entrou com uma palavra-passe temporária emitida pelo T.I. Por segurança, escolha uma palavra-passe privada antes de continuar.'
            : 'Consulte os seus dados de acesso e altere a sua palavra-passe quando necessário.'}
        </p>

        <dl className="mt-5 grid grid-cols-2 gap-3 py-4 border-y border-msc-border text-xs">
          <div>
            <dt className="text-msc-muted">Nome</dt>
            <dd className="mt-0.5 font-medium text-msc-ink">{user.fullName}</dd>
          </div>
          <div>
            <dt className="text-msc-muted">Utilizador</dt>
            <dd className="mt-0.5 font-mono text-msc-navy">{user.username}</dd>
          </div>
          <div>
            <dt className="text-msc-muted">Departamento</dt>
            <dd className="mt-0.5 text-msc-ink">{user.department}</dd>
          </div>
          <div>
            <dt className="text-msc-muted">Perfil</dt>
            <dd className="mt-0.5 text-msc-ink">{USER_ROLE_LABELS[user.role]}</dd>
          </div>
        </dl>

        {user.isEnvAdmin ? (
          <p className="mt-5 text-sm text-msc-muted leading-relaxed">
            A palavra-passe desta conta de administrador é gerida diretamente nas variáveis de
            ambiente do servidor.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div
                role="alert"
                className="border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800 rounded-sm"
              >
                {error}
              </div>
            )}
            {success && (
              <div
                role="status"
                className="border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900 rounded-sm"
              >
                {success}
              </div>
            )}

            {!forced && (
              <div>
                <label htmlFor="pw-current" className="block text-xs font-medium text-msc-muted mb-1.5">
                  Palavra-passe atual
                </label>
                <input
                  id="pw-current"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  className="w-full h-10 px-3 text-sm border border-msc-border rounded-sm focus:outline-none focus:border-msc-indigo"
                  required
                />
              </div>
            )}

            <div>
              <label htmlFor="pw-new" className="block text-xs font-medium text-msc-muted mb-1.5">
                Nova palavra-passe (mín. 8 caracteres)
              </label>
              <input
                id="pw-new"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                minLength={8}
                className="w-full h-10 px-3 text-sm border border-msc-border rounded-sm focus:outline-none focus:border-msc-indigo"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              {forced && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="px-4 py-2 text-xs font-medium text-msc-muted hover:text-msc-ink cursor-pointer"
                >
                  Terminar sessão
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-msc-navy hover:bg-msc-indigo disabled:opacity-65 rounded-sm cursor-pointer"
              >
                {saving ? 'A guardar...' : 'Guardar palavra-passe'}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
