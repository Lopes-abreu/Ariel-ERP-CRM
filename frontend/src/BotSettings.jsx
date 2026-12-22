import { useEffect, useState } from 'react';
import { apiFetch } from './api';

const field = 'w-full rounded-lg border border-[#D8E2E0] bg-white px-3 py-2.5 text-sm focus:outline-none focus:border-[#4AA3A1]';
const primary = 'rounded-lg bg-[#5DC1B9] px-4 py-2.5 text-sm font-semibold text-[#173C3B] hover:bg-[#4AA3A1] disabled:opacity-50';
const secondary = 'rounded-lg border border-[#D8E2E0] bg-white px-3 py-2 text-sm hover:bg-[#E3F4F2] disabled:opacity-50';
const empty = { name: '', welcome_message: 'Olá! Como posso ajudar você?', instructions: '', is_active: true };

export default function BotSettings() {
  const [bots, setBots] = useState([]);
  const [config, setConfig] = useState(null);
  const [form, setForm] = useState(null);
  const [editing, setEditing] = useState(null);
  const [pairing, setPairing] = useState(null);
  const [qr, setQr] = useState('');
  const [state, setState] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const load = async () => {
    try { setBots(await apiFetch('/bots')); } catch (err) { setError(err.message); }
  };
  useEffect(() => {
    load();
    apiFetch('/whatsapp/evolution/status').then(setConfig).catch(err => setError(err.message));
  }, []);
  useEffect(() => {
    if (!pairing) return;
    const poll = async () => {
      try {
        const result = await apiFetch(`/bots/${pairing}/connection`);
        setState(result.state);
        if (result.state === 'open') setQr('');
      } catch (err) { setError(err.message); }
    };
    poll();
    const timer = setInterval(poll, 5000);
    return () => clearInterval(timer);
  }, [pairing]);

  const open = (bot = null) => {
    setError('');
    setEditing(bot?.id ?? null);
    setForm(bot ? {
      name: bot.name, welcome_message: bot.welcome_message || '',
      instructions: bot.instructions || '', is_active: bot.is_active !== 0,
    } : { ...empty });
  };
  const change = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const save = async e => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await apiFetch(editing ? `/bots/${editing}` : '/bots', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify({ ...form, name: form.name.trim(), is_active: form.is_active ? 1 : 0 }),
      });
      setForm(null); await load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const connect = async id => {
    setBusy(true); setError(''); setQr(''); setState(''); setPairing(id);
    try {
      const result = await apiFetch(`/bots/${id}/connect`, { method: 'POST' });
      if (result.qrcode) {
        const image = result.qrcode.startsWith('data:image/png;base64,')
          ? result.qrcode : 'data:image/png;base64,' + result.qrcode;
        if (/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(image)) setQr(image);
      }
      await load();
    } catch (err) { setError(err.message); setPairing(null); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true); setError('');
    try {
      await apiFetch(`/bots/${deleting}`, { method: 'DELETE' });
      if (pairing === deleting) setPairing(null);
      setDeleting(null); await load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-2xl font-bold">Chatbots</h2><p className="mt-1 text-sm text-[#52686D]">Configure o atendimento e vincule o WhatsApp pela Evolution API.</p></div>
        <button className={primary} onClick={() => open()}>Novo chatbot</button>
      </header>
      {config && (!config.configured || !config.ai_configured) && <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        {!config.configured && <p>A conexão Evolution aguarda a configuração do servidor.</p>}
        {!config.ai_configured && <p>A IA aguarda a chave NVIDIA no servidor para responder mensagens.</p>}
      </div>}
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {form && <form onSubmit={save} className="space-y-4 rounded-xl border border-[#D8E2E0] bg-white p-5">
        <h3 className="font-semibold">{editing ? 'Editar chatbot' : 'Cadastrar chatbot'}</h3>
        <label className="block space-y-1 text-sm">Nome do chatbot<input className={field} required maxLength={120} value={form.name} onChange={e => change('name', e.target.value)} /></label>
        <label className="block space-y-1 text-sm">Mensagem de boas-vindas<textarea className={field} maxLength={2000} value={form.welcome_message} onChange={e => change('welcome_message', e.target.value)} /></label>
        <label className="block space-y-1 text-sm">Instruções de atendimento<textarea className={field} rows={4} maxLength={8000} placeholder="Ex. Informe os horários da loja e consulte o catálogo para preços." value={form.instructions} onChange={e => change('instructions', e.target.value)} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_active} onChange={e => change('is_active', e.target.checked)} /> Responder automaticamente</label>
        <div className="flex gap-2"><button className={primary} disabled={busy}>Salvar</button><button className={secondary} type="button" onClick={() => setForm(null)}>Cancelar</button></div>
      </form>}
      {!bots.length && !form && <p className="rounded-xl border border-[#D8E2E0] bg-white p-6 text-sm text-[#52686D]">Cadastre um chatbot para vincular seu WhatsApp.</p>}
      {bots.map(bot => <article key={bot.id} className="space-y-3 rounded-xl border border-[#D8E2E0] bg-white p-5">
        <h3 className="font-semibold">{bot.name}</h3>
        <p className="text-sm text-[#52686D]">{bot.is_active === 0 ? 'Respostas pausadas' : 'Respostas habilitadas'} · {bot.whatsapp_instance ? 'Instância cadastrada' : 'WhatsApp não vinculado'}</p>
        <div className="flex flex-wrap gap-2">
          <button className={primary} disabled={busy || !config?.configured || !config?.ai_configured} onClick={() => connect(bot.id)}>Vincular WhatsApp</button>
          <button className={secondary} onClick={() => open(bot)}>Editar</button>
          <button className={secondary + ' text-[#A52D3C]'} onClick={() => setDeleting(bot.id)}>Excluir</button>
        </div>
      </article>)}
      {pairing && <div className="space-y-3 rounded-xl border border-[#5DC1B9] bg-white p-5">
        <h3 className="font-semibold">Conexão WhatsApp</h3>
        {state === 'open' ? <p className="text-[#28736D]">WhatsApp conectado.</p> : <>
          <p className="text-sm">No WhatsApp, abra Dispositivos conectados e leia o QR Code.</p>
          {qr && <img src={qr} alt="QR Code de vinculação do WhatsApp" className="h-56 w-56" />}
          <p className="text-sm text-[#52686D]">Se o código expirar, gere outro.</p>
          <button className={secondary} disabled={busy} onClick={() => connect(pairing)}>Atualizar QR Code</button>
        </>}
        <button className={secondary} onClick={() => { setPairing(null); setQr(''); }}>Fechar</button>
      </div>}
      {deleting && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
        <div role="dialog" aria-modal="true" aria-label="Excluir chatbot" className="max-w-sm space-y-4 rounded-xl bg-white p-6">
          <h3 className="font-bold">Excluir chatbot?</h3><p className="text-sm">O cadastro será excluído. A instância na Evolution deverá ser removida no servidor.</p>
          <div className="flex gap-2"><button className={secondary} onClick={() => setDeleting(null)}>Cancelar</button><button className="rounded-lg bg-[#A52D3C] px-4 py-2 text-white" disabled={busy} onClick={remove}>Excluir</button></div>
        </div>
      </div>}
    </section>
  );
}
