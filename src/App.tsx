import { useCallback, useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { AccountPasswordView } from './components/AccountPasswordView';
import { AssetRegistryView } from './components/AssetRegistryView';
import { ItAdminView } from './components/ItAdminView';
import { LabelsBatchView } from './components/LabelsBatchView';
import { LoginView } from './components/LoginView';
import { PublicSiteView } from './components/PublicSiteView';
import { apiRequest, ApiError } from './lib/api';
import { USER_ROLE_LABELS, type AssetRecord, type AuthStatusResponse, type PublicUser } from './types';

type ActiveTab = 'patrimonio' | 'etiquetas' | 'acessos' | 'conta';

function readTabFromHash(): ActiveTab {
  const hash = window.location.hash.replace('#', '').toLowerCase();
  if (hash === 'patrimonio' || hash === 'etiquetas' || hash === 'acessos' || hash === 'conta') {
    return hash;
  }
  return 'patrimonio';
}

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authScreen, setAuthScreen] = useState<'site' | 'login'>(() => {
    const hash = window.location.hash.replace('#', '').toLowerCase();
    return hash === 'login' || hash === 'acessos' || hash === 'ti' ? 'login' : 'site';
  });
  const [loginScope, setLoginScope] = useState<'user' | 'ti'>(() => {
    const hash = window.location.hash.replace('#', '').toLowerCase();
    return hash === 'acessos' || hash === 'ti' ? 'ti' : 'user';
  });
  const [activeTab, setActiveTabState] = useState<ActiveTab>(readTabFromHash);

  const setActiveTab = useCallback((tab: ActiveTab) => {
    setActiveTabState(tab);
    if (window.location.hash !== `#${tab}`) {
      window.history.replaceState(null, '', `#${tab}`);
    }
  }, []);

  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [assetsLoading, setAssetsLoading] = useState(false);

  const fetchAuthStatus = useCallback(async () => {
    try {
      const res = await apiRequest<AuthStatusResponse>('/api/auth/status');
      setAuthStatus(res);
    } catch {
      setAuthStatus({ needsBootstrap: false });
    }
  }, []);

  useEffect(() => {
    fetchAuthStatus();
  }, [fetchAuthStatus]);

  const handleLogout = useCallback(async () => {
    const activeToken = token;
    setToken(null);
    setUser(null);
    setAssets([]);
    setActiveTab('patrimonio');
    setAuthScreen('site');
    window.history.replaceState(null, '', window.location.pathname);
    if (activeToken) {
      try {
        await apiRequest('/api/auth/logout', { method: 'POST', token: activeToken });
      } catch {
        // Session already cleared locally
      }
    }
    fetchAuthStatus();
  }, [token, fetchAuthStatus]);

  const loadAssets = useCallback(
    async (sessionToken: string) => {
      setAssetsLoading(true);
      try {
        const res = await apiRequest<{ assets: AssetRecord[] }>('/api/assets', {
          token: sessionToken,
        });
        setAssets(res.assets);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          handleLogout();
        }
      } finally {
        setAssetsLoading(false);
      }
    },
    [handleLogout],
  );

  function handleAuthenticated(
    newToken: string,
    loggedUser: PublicUser,
    openAdminPanel = false,
  ) {
    setToken(newToken);
    setUser(loggedUser);
    const requested = readTabFromHash();
    let nextTab: ActiveTab = requested;
    if (openAdminPanel && loggedUser.role === 'ti') {
      nextTab = 'acessos';
    } else if (requested === 'acessos' && loggedUser.role !== 'ti') {
      nextTab = 'patrimonio';
    }
    setActiveTab(nextTab);
    if (!loggedUser.mustChangePassword) {
      loadAssets(newToken);
    }
  }

  function handleUserUpdated(updated: PublicUser) {
    const wasForced = user?.mustChangePassword;
    setUser(updated);
    if (wasForced && !updated.mustChangePassword && token) {
      loadAssets(token);
    }
  }

  // Initial check loading screen
  if (authStatus === null) {
    return (
      <div className="login-backdrop min-h-screen flex items-center justify-center px-4">
        <p className="text-sm text-white/80 tracking-wide">A carregar plataforma...</p>
      </div>
    );
  }

  // Unauthenticated -> Institutional website home or glassmorphic login / first-run T.I. setup
  if (!token || !user) {
    if (authScreen === 'site') {
      return (
        <PublicSiteView
          onOpenLogin={(scope) => {
            setLoginScope(scope);
            setAuthScreen('login');
            window.scrollTo({ top: 0 });
          }}
        />
      );
    }

    return (
      <LoginView
        needsBootstrap={authStatus.needsBootstrap}
        initialScope={loginScope}
        onAuthenticated={handleAuthenticated}
        onBootstrapCompleted={() =>
          setAuthStatus((prev) => (prev ? { ...prev, needsBootstrap: false } : prev))
        }
        onBackToSite={() => {
          setAuthScreen('site');
          window.history.replaceState(null, '', window.location.pathname);
        }}
      />
    );
  }

  // Mandatory first-login password change when using a T.I.-issued temporary password
  if (user.mustChangePassword) {
    return (
      <AccountPasswordView
        token={token}
        user={user}
        forced
        onUserUpdated={handleUserUpdated}
        onLogout={handleLogout}
        onUnauthorized={handleLogout}
      />
    );
  }

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'patrimonio', label: 'Património' },
    { id: 'etiquetas', label: 'Etiquetas' },
    ...(user.role === 'ti' ? [{ id: 'acessos' as ActiveTab, label: 'Acessos T.I.' }] : []),
    { id: 'conta', label: 'Minha conta' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-msc-canvas text-msc-ink">
      {/* Clean 3-zone Top Navigation Bar */}
      <header className="no-print sticky top-0 z-30 bg-white border-b border-msc-border">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('patrimonio')}
            className="inline-flex items-center gap-2.5 text-base font-bold tracking-tight text-msc-navy whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src="/assets/aistudio/logo-iasd-preto__2__afde1eee.webp"
              alt="Igreja Adventista do Sétimo Dia"
              referrerPolicy="no-referrer"
              className="w-9 h-9 object-contain shrink-0"
            />
            <span>MSC Património</span>
          </button>

          <nav
            aria-label="Navegação principal"
            className="flex items-center gap-5 sm:gap-7 overflow-x-auto h-full"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`h-full inline-flex items-center text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-msc-navy text-msc-navy'
                      : 'border-transparent text-msc-muted hover:text-msc-ink'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden xl:inline text-xs text-msc-muted whitespace-nowrap">
              {user.username} · {user.role === 'ti' ? 'T.I.' : USER_ROLE_LABELS[user.role]}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-msc-navy hover:bg-msc-indigo rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Terminar sessão</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
        {/* Contextual Institutional Heading */}
        <div className="no-print mb-7">
          <p className="text-xs font-medium text-msc-muted">
            Igreja Adventista do Sétimo Dia · Missão Sul de Luanda e Cabinda
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-msc-ink">
            Registo de Património
          </h1>
        </div>

        {activeTab === 'patrimonio' && (
          <AssetRegistryView
            token={token}
            userRole={user.role}
            assets={assets}
            loading={assetsLoading}
            onAssetsChange={setAssets}
            onUnauthorized={handleLogout}
          />
        )}

        {activeTab === 'etiquetas' && (
          <LabelsBatchView token={token} assets={assets} onUnauthorized={handleLogout} />
        )}

        {activeTab === 'acessos' && user.role === 'ti' && (
          <ItAdminView
            token={token}
            currentUserId={user.id}
            onUnauthorized={handleLogout}
          />
        )}

        {activeTab === 'conta' && (
          <AccountPasswordView
            token={token}
            user={user}
            onUserUpdated={handleUserUpdated}
            onLogout={handleLogout}
            onUnauthorized={handleLogout}
          />
        )}
      </main>

      <footer className="no-print border-t border-msc-border bg-white py-4 px-4 sm:px-6">
        <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-msc-muted">
          <span>Igreja Adventista do Sétimo Dia · Missão Sul de Luanda e Cabinda</span>
          <span>Gestão de acessos assegurada pelo Departamento de T.I.</span>
        </div>
      </footer>
    </div>
  );
}
