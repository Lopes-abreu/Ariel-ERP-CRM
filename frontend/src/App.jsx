import { useEffect, useState } from 'react';
import {
  Box,
  CreditCard,
  LayoutDashboard,
  LogOut,
  ArrowLeftRight,
  Settings,
} from 'lucide-react';
import { apiFetch } from './api';
import ProductsTab from './ProductsTab';
import AccountSettings from './AccountSettings';
import BotSettings from './BotSettings';
import Dashboard from './Dashboard';
import Movements from './Movements';

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('dashboard');
  const [movementProduct, setMovementProduct] = useState(null);
  const openMovements = (id = null) => { setMovementProduct(id); setTab('movements'); };

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setLoading(false);
      return;
    }
    apiFetch('/auth/me')
      .then(setUser)
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false));
  }, []);

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white text-[#465D62]">
        Carregando...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuth={setUser} />;
  }

  const isTopPlan = user.plan === 'top' && user.plan_status === 'active';

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },

    { id: 'products', label: 'Produtos', icon: Box },
    { id: 'movements', label: 'Movimentações', icon: ArrowLeftRight },
    { id: 'plans', label: 'Planos', icon: CreditCard },
    { id: 'settings', label: 'Configurações', icon: Settings },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FBFA] text-[#2C3E50] md:flex-row">
      <aside className="border-b border-[#D8E2E0] bg-[#F1FAF8] p-4 md:sticky md:top-0 md:h-screen md:w-64 md:shrink-0 md:border-r md:border-b-0 md:p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2.5 mb-8">
            <div className="h-9 w-9 rounded-xl bg-[#E3F4F2] border border-[#5DC1B9]/40 flex items-center justify-center text-[#28736D]">
              <img src="/ariel-mark.svg" alt="" className="w-7 h-7" />
            </div>
            <div>
              <h1 className="font-bold text-sm leading-tight">Ariel</h1>
            </div>
          </div>

          <nav className="flex flex-wrap gap-1 md:block md:space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => { setMovementProduct(null); setTab(item.id); }}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition md:w-full ${
                    active
                      ? 'bg-[#E3F4F2] text-[#28736D] border border-[#5DC1B9]/50'
                      : 'text-[#52686D] hover:text-[#344B50] hover:bg-[#E3F4F2]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  {item.badge && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F0F6F5] text-[#465D62]">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-3 border-t border-[#D8E2E0] pt-4">
          <div className="mb-3">
            <p className="text-sm font-medium truncate">{user.name}</p>
            <p className="text-xs text-[#52686D] truncate">{user.email}</p>
            <span className="inline-block mt-1.5 text-[11px] px-2 py-0.5 rounded-full bg-[#E3F4F2] text-[#28736D] border border-[#5DC1B9]/50 uppercase">
              Plano: {user.plan} ({user.plan_status})
            </span>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-[#A52D3C] hover:bg-rose-500/10 transition"
          >
            <LogOut className="w-4 h-4" />
            Sair
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-4 md:p-8">
        {tab === 'dashboard' && <Dashboard user={user} onMovements={() => openMovements()} />}

        {tab === 'products' && <ProductsTab onMovements={openMovements} />}
        {tab === 'settings' && <SettingsHub user={user} onSaved={setUser} />}
        {tab === 'movements' && <Movements initialProduct={movementProduct} />}
        {tab === 'plans' && <PlansTab user={user} onPlanUpdated={(p) => setUser({ ...user, ...p })} />}
      </main>
    </div>
  );
}

function AuthScreen({ onAuth }) {
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const endpoint = isRegister ? '/auth/register' : '/auth/login';
      const body = isRegister ? { name, email, password } : { email, password };
      const data = await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      localStorage.setItem('token', data.token);
      onAuth(data.user);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F1FAF8] p-4">
      <div className="w-full max-w-md bg-white border border-[#D8E2E0] rounded-2xl p-8 shadow-xl">
        <div className="flex items-center gap-2.5 mb-6">
          <img src="/ariel-mark.svg" alt="" className="w-8 h-8" />
          <h1 className="text-xl font-bold">Ariel</h1>
        </div>
        <h2 className="text-lg font-semibold mb-4">
          {isRegister ? 'Criar conta' : 'Entrar no painel'}
        </h2>
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[#A52D3C] text-sm">
            {error}
          </div>
        )}
        <form onSubmit={submit} className="space-y-4">
          {isRegister && (
            <div>
              <label className="block text-xs text-[#52686D] mb-1">Nome</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#D8E2E0] text-sm focus:outline-none focus:border-[#4AA3A1]"
              />
            </div>
          )}
          <div>
            <label className="block text-xs text-[#52686D] mb-1">E-mail</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-white border border-[#D8E2E0] text-sm focus:outline-none focus:border-[#4AA3A1]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#52686D] mb-1">Senha</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-white border border-[#D8E2E0] text-sm focus:outline-none focus:border-[#4AA3A1]"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#5DC1B9] hover:bg-[#4AA3A1] text-[#173C3B] font-semibold text-sm transition"
          >
            {isRegister ? 'Cadastrar' : 'Entrar'}
          </button>
        </form>
        <button
          onClick={() => setIsRegister(!isRegister)}
          className="mt-4 w-full text-center text-xs text-[#52686D] hover:text-[#28736D]"
        >
          {isRegister ? 'Já tem conta? Entrar' : 'Não tem conta? Cadastre-se'}
        </button>
      </div>
    </div>
  );
}

function SettingsHub({ user, onSaved }) {
  const [section, setSection] = useState('account');
  return <section className="mx-auto max-w-4xl space-y-5">
    <header><h2 className="text-3xl font-bold">Configurações</h2>
      <p className="mt-1 text-sm text-[#52686D]">Gerencie sua conta e o atendimento.</p></header>
    <div className="flex gap-2 border-b border-[#D8E2E0]" role="tablist" aria-label="Configurações">
      {[['account', 'Minha conta'], ['bot', 'Chatbot e WhatsApp']].map(([id, label]) =>
        <button key={id} role="tab" aria-selected={section === id} onClick={() => setSection(id)}
          className={'border-b-2 px-4 py-3 text-sm font-semibold ' + (section === id ? 'border-[#4AA3A1] text-[#28736D]' : 'border-transparent text-[#52686D]')}>{label}</button>)}
    </div>
    <div role="tabpanel">{section === 'account' ? <AccountSettings user={user} onSaved={onSaved}/> : <BotSettings/>}</div>
  </section>;
}

function PlansTab({ user, onPlanUpdated }) {
  const [plans, setPlans] = useState([]);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    apiFetch('/plans').then(setPlans);
  }, []);

  const subscribe = async (planId) => {
    const res = await apiFetch('/plans/subscribe', {
      method: 'POST',
      body: JSON.stringify({ plan: planId }),
    });
    setMsg(res.message);
    onPlanUpdated({ plan: res.plan, plan_status: res.plan_status });
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Planos</h2>
      {msg && (
        <div className="p-3 rounded-lg bg-[#EAF7F5] border border-[#5DC1B9]/50 text-[#276D68] text-sm">
          {msg}
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((p) => {
          const current = user.plan === p.id;
          return (
            <div
              key={p.id}
              className={`p-6 rounded-2xl border flex flex-col justify-between ${
                p.highlight
                  ? 'bg-white border-[#5DC1B9] shadow-lg shadow-[#5DC1B9]/10'
                  : 'bg-white border-[#D8E2E0]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold">{p.name}</h3>
                  {p.highlight && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#5DC1B9] text-[#173C3B] font-bold">
                      IA integrada
                    </span>
                  )}
                </div>
                <p className="text-2xl font-bold mt-2">
                  R$ {Number(p.price).toFixed(2)}
                  <span className="text-xs text-[#52686D] font-normal">/mês</span>
                </p>
                <ul className="mt-4 space-y-2 text-sm text-[#465D62]">
                  {p.features.map((f, idx) => (
                    <li key={idx}>• {f}</li>
                  ))}
                </ul>
              </div>
              <button
                onClick={() => subscribe(p.id)}
                disabled={current}
                className={`mt-6 w-full py-2.5 rounded-lg text-sm font-semibold transition ${
                  current
                    ? 'bg-[#F0F6F5] text-[#52686D] cursor-default'
                    : 'bg-[#5DC1B9] hover:bg-[#4AA3A1] text-[#173C3B]'
                }`}
              >
                {current ? 'Plano Atual' : `Selecionar ${p.name}`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
