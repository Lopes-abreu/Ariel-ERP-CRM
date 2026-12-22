import { useEffect, useState } from 'react';
import {
  Bot,
  Box,
  Cpu,
  CreditCard,
  LayoutDashboard,
  Lock,
  LogOut,
  Plus,
  Send,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { apiFetch } from './api';

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('dashboard');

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
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-300">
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
    { id: 'ai', label: 'IA NVIDIA', icon: Cpu, badge: isTopPlan ? 'TOP' : '🔒' },
    { id: 'bots', label: 'Bots', icon: Bot },
    { id: 'products', label: 'Produtos', icon: Box },
    { id: 'orders', label: 'Pedidos', icon: ShoppingBag },
    { id: 'plans', label: 'Planos', icon: CreditCard },
  ];

  return (
    <div className="min-h-screen flex bg-slate-950 text-slate-100">
      <aside className="w-64 border-r border-slate-800 bg-slate-900/60 p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2.5 mb-8">
            <div className="h-9 w-9 rounded-xl bg-[#E3F4F2] border border-[#5DC1B9]/40 flex items-center justify-center text-emerald-400">
              <img src="/ariel-mark.svg" alt="" className="w-7 h-7" />
            </div>
            <div>
              <h1 className="font-bold text-sm leading-tight">Ariel</h1>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                    active
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  {item.badge && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-slate-800">
          <div className="mb-3">
            <p className="text-sm font-medium truncate">{user.name}</p>
            <p className="text-xs text-slate-400 truncate">{user.email}</p>
            <span className="inline-block mt-1.5 text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 uppercase">
              Plano: {user.plan} ({user.plan_status})
            </span>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-rose-400 hover:bg-rose-500/10 transition"
          >
            <LogOut className="w-4 h-4" />
            Sair
          </button>
        </div>
      </aside>

      <main className="flex-1 p-8 overflow-y-auto">
        {tab === 'dashboard' && <DashboardTab user={user} isTopPlan={isTopPlan} onGoPlans={() => setTab('plans')} />}
        {tab === 'ai' && <NvidiaAiTab isTopPlan={isTopPlan} onGoPlans={() => setTab('plans')} />}
        {tab === 'bots' && <BotsTab />}
        {tab === 'products' && <ProductsTab />}
        {tab === 'orders' && <OrdersTab />}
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
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-xl">
        <div className="flex items-center gap-2.5 mb-6">
          <img src="/ariel-mark.svg" alt="" className="w-8 h-8" />
          <h1 className="text-xl font-bold">Ariel</h1>
        </div>
        <h2 className="text-lg font-semibold mb-4">
          {isRegister ? 'Criar conta' : 'Entrar no painel'}
        </h2>
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
            {error}
          </div>
        )}
        <form onSubmit={submit} className="space-y-4">
          {isRegister && (
            <div>
              <label className="block text-xs text-slate-400 mb-1">Nome</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm focus:outline-none focus:border-emerald-500"
              />
            </div>
          )}
          <div>
            <label className="block text-xs text-slate-400 mb-1">E-mail</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Senha</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition"
          >
            {isRegister ? 'Cadastrar' : 'Entrar'}
          </button>
        </form>
        <button
          onClick={() => setIsRegister(!isRegister)}
          className="mt-4 w-full text-center text-xs text-slate-400 hover:text-emerald-400"
        >
          {isRegister ? 'Já tem conta? Entrar' : 'Não tem conta? Cadastre-se'}
        </button>
      </div>
    </div>
  );
}

function DashboardTab({ user, isTopPlan, onGoPlans }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Olá, {user.name}</h2>
        <p className="text-slate-400 text-sm">Painel de gerenciamento em React + Tailwind e Backend Rust (Axum).</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800">
          <p className="text-xs text-slate-400 uppercase">Plano Atual</p>
          <p className="text-xl font-bold mt-1 uppercase text-emerald-400">{user.plan}</p>
          <p className="text-xs text-slate-400 mt-1">Status: {user.plan_status}</p>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800">
          <p className="text-xs text-slate-400 uppercase">IA NVIDIA (NIM)</p>
          <p className="text-xl font-bold mt-1">
            {isTopPlan ? (
              <span className="text-emerald-400">Liberada</span>
            ) : (
              <span className="text-amber-400">Bloqueada</span>
            )}
          </p>
          {!isTopPlan && (
            <button onClick={onGoPlans} className="mt-2 text-xs text-emerald-400 hover:underline">
              Assinar plano Top →
            </button>
          )}
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800">
          <p className="text-xs text-slate-400 uppercase">Backend</p>
          <p className="text-xl font-bold mt-1 text-sky-400">Rust + Axum</p>
          <p className="text-xs text-slate-400 mt-1">SQLite integrado</p>
        </div>
      </div>
    </div>
  );
}

function NvidiaAiTab({ isTopPlan, onGoPlans }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  if (!isTopPlan) {
    return (
      <div className="max-w-xl mx-auto mt-12 p-8 rounded-2xl bg-slate-900 border border-amber-500/30 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold">IA NVIDIA exclusiva do Plano Top</h2>
        <p className="text-sm text-slate-400">
          O uso da inteligência artificial da NVIDIA só está disponível para contas com o plano <strong>Top</strong> ativo.
        </p>
        <button
          onClick={onGoPlans}
          className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition"
        >
          Fazer upgrade para o Plano Top
        </button>
      </div>
    );
  }

  const send = async (e) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const userMsg = { role: 'user', content: input };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);
    setError('');
    try {
      const data = await apiFetch('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message: userMsg.content, history: messages }),
      });
      setMessages([...nextHistory, { role: 'assistant', content: data.reply }]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto flex flex-col h-[calc(100vh-6rem)]">
      <div className="mb-4">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Cpu className="w-6 h-6 text-emerald-400" />
          IA NVIDIA (Plano Top)
        </h2>
        <p className="text-sm text-slate-400">Converse com o modelo NVIDIA configurado no servidor.</p>
      </div>

      {error && (
        <div className="mb-3 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
          {error}
        </div>
      )}

      <div className="flex-1 overflow-y-auto space-y-3 p-4 rounded-xl bg-slate-900 border border-slate-800 mb-4">
        {messages.length === 0 && (
          <p className="text-sm text-slate-500 text-center mt-10">Envie uma mensagem para testar a IA da NVIDIA.</p>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={`p-3 rounded-xl max-w-[80%] text-sm whitespace-pre-wrap ${
              m.role === 'user'
                ? 'ml-auto bg-emerald-500/20 border border-emerald-500/30 text-emerald-100'
                : 'bg-slate-800 text-slate-200'
            }`}
          >
            {m.content}
          </div>
        ))}
      </div>

      <form onSubmit={send} className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Digite sua mensagem..."
          className="flex-1 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm focus:outline-none focus:border-emerald-500"
        />
        <button
          type="submit"
          disabled={sending}
          className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm flex items-center gap-2"
        >
          <Send className="w-4 h-4" />
          {sending ? 'Enviando...' : 'Enviar'}
        </button>
      </form>
    </div>
  );
}

function BotsTab() {
  const [bots, setBots] = useState([]);
  const [name, setName] = useState('');

  const load = () => apiFetch('/bots').then(setBots);
  useEffect(() => {
    load();
  }, []);

  const create = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    await apiFetch('/bots', {
      method: 'POST',
      body: JSON.stringify({ name, model_provider: 'nvidia' }),
    });
    setName('');
    load();
  };

  const remove = async (id) => {
    await apiFetch(`/bots/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Bots</h2>
      <form onSubmit={create} className="flex gap-2 max-w-md">
        <input
          type="text"
          placeholder="Nome do bot"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="flex-1 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-sm"
        />
        <button className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm flex items-center gap-1">
          <Plus className="w-4 h-4" /> Criar
        </button>
      </form>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {bots.map((b) => (
          <div key={b.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex justify-between items-center">
            <div>
              <p className="font-semibold">{b.name}</p>
              <p className="text-xs text-slate-400">Provider: {b.model_provider}</p>
            </div>
            <button onClick={() => remove(b.id)} className="text-rose-400 hover:text-rose-300">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function ProductsTab() {
  const [products, setProducts] = useState([]);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');

  const load = () => apiFetch('/products').then(setProducts);
  useEffect(() => {
    load();
  }, []);

  const create = async (e) => {
    e.preventDefault();
    await apiFetch('/products', {
      method: 'POST',
      body: JSON.stringify({
        name,
        price: parseFloat(price) || 0,
        stock: parseInt(stock, 10) || 0,
      }),
    });
    setName('');
    setPrice('');
    setStock('');
    load();
  };

  const remove = async (id) => {
    await apiFetch(`/products/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Produtos</h2>
      <form onSubmit={create} className="flex flex-wrap gap-2">
        <input
          type="text"
          required
          placeholder="Nome"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-sm"
        />
        <input
          type="number"
          step="0.01"
          required
          placeholder="Preço"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className="w-28 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-sm"
        />
        <input
          type="number"
          required
          placeholder="Estoque"
          value={stock}
          onChange={(e) => setStock(e.target.value)}
          className="w-28 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-sm"
        />
        <button className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm flex items-center gap-1">
          <Plus className="w-4 h-4" /> Adicionar
        </button>
      </form>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {products.map((p) => (
          <div key={p.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex justify-between items-center">
            <div>
              <p className="font-semibold">{p.name}</p>
              <p className="text-xs text-slate-400">
                R$ {Number(p.price).toFixed(2)} • Estoque: {p.stock}
              </p>
            </div>
            <button onClick={() => remove(p.id)} className="text-rose-400 hover:text-rose-300">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function OrdersTab() {
  const [orders, setOrders] = useState([]);
  useEffect(() => {
    apiFetch('/orders').then(setOrders);
  }, []);

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">Pedidos</h2>
      {orders.length === 0 ? (
        <p className="text-sm text-slate-400">Nenhum pedido registrado.</p>
      ) : (
        <div className="space-y-2">
          {orders.map((o) => (
            <div key={o.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex justify-between">
              <div>
                <p className="font-semibold">{o.customer_name || 'Cliente'}</p>
                <p className="text-xs text-slate-400">
                  {o.product_name} × {o.quantity}
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-emerald-400">R$ {Number(o.total_value).toFixed(2)}</p>
                <p className="text-xs text-slate-400 uppercase">{o.status}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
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
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm">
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
                  ? 'bg-slate-900 border-emerald-500/50 shadow-lg shadow-emerald-500/10'
                  : 'bg-slate-900 border-slate-800'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold">{p.name}</h3>
                  {p.highlight && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-bold">
                      IA NVIDIA
                    </span>
                  )}
                </div>
                <p className="text-2xl font-bold mt-2">
                  R$ {Number(p.price).toFixed(2)}
                  <span className="text-xs text-slate-400 font-normal">/mês</span>
                </p>
                <ul className="mt-4 space-y-2 text-sm text-slate-300">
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
                    ? 'bg-slate-800 text-slate-400 cursor-default'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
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
