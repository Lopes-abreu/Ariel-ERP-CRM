import { useEffect, useState } from 'react';
import { Bot, MessageCircle, QrCode } from 'lucide-react';
import { apiFetch } from './api';

const field = 'w-full rounded-lg border border-[#D8E2E0] bg-white px-3 py-2.5 text-sm focus:outline-none focus:border-[#4AA3A1]';
const button = 'rounded-lg bg-[#5DC1B9] px-4 py-2.5 text-sm font-semibold text-[#173C3B] hover:bg-[#4AA3A1] disabled:opacity-50';
const empty = { name: 'Atendimento Ariel', welcome_message: 'Olá! Como posso ajudar você?', instructions: '', is_active: true };

export default function BotSettings() {
  const [bot, setBot] = useState(null);
  const [form, setForm] = useState(empty);
  const [connection, setConnection] = useState('unknown');
  const [qr, setQr] = useState('');
  const [pairing, setPairing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let live = true;
    apiFetch('/bots').then(async bots => {
      const selected = bots.find(b => b.whatsapp_instance) || bots[0];
      if (!live || !selected) return;
      setBot(selected);
      setForm({ name: selected.name, welcome_message: selected.welcome_message || '', instructions: selected.instructions || '', is_active: selected.is_active !== 0 });
      const result = await apiFetch('/bots/' + selected.id + '/connection');
      if (live) setConnection(result.state);
    }).catch(e => live && setError(e.message));
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (!pairing || !bot) return;
    const timer = setInterval(async () => {
      try {
        const result = await apiFetch('/bots/' + bot.id + '/connection');
        setConnection(result.state);
        if (result.state === 'open') { setPairing(false); setQr(''); setNotice('WhatsApp conectado.'); }
      } catch (e) { setError(e.message); }
    }, 4000);
    return () => clearInterval(timer);
  }, [pairing, bot]);
  const change = (key, value) => setForm(f => ({ ...f, [key]: value }));
  const save = async e => {
    e.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const result = await apiFetch(bot ? '/bots/' + bot.id : '/bots', {
        method: bot ? 'PUT' : 'POST',
        body: JSON.stringify({ ...form, is_active: bot ? form.is_active : Number(form.is_active) }),
      });
      if (!bot) setBot({ id: result.id });
      setNotice('Configuração salva.');
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const connect = async () => {
    setBusy(true); setError(''); setNotice(''); setQr('');
    try {
      const result = await apiFetch('/bots/' + bot.id + '/connect', { method: 'POST' });
      const image = result.qrcode || '';
      const url = image.startsWith('data:image/png;base64,') ? image : 'data:image/png;base64,' + image;
      if (/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(url)) setQr(url);
      setPairing(true);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  return <div className="space-y-5">
    <div className="rounded-2xl border border-[#D8E2E0] bg-[#F1FAF8] p-5">
      <div className="flex items-center gap-3"><span className="rounded-xl bg-[#D3EFEB] p-3 text-[#28736D]"><Bot size={22}/></span>
        <div><h3 className="font-bold">Atendimento pelo WhatsApp</h3><p className="text-sm text-[#52686D]">Um chatbot e um número por conta.</p></div></div>
    </div>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-[#E3F4F2] p-3 text-sm text-[#28736D]">{notice}</p>}
    <section className="space-y-3 rounded-xl border border-[#D8E2E0] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h3 className="flex items-center gap-2 font-semibold"><MessageCircle size={18}/> Conexão WhatsApp</h3>
          <p className="mt-1 text-sm text-[#52686D]">{connection === 'open' ? 'Conectado' : 'Aguardando vinculação'}</p></div>
        <button className={button} disabled={!bot || busy} onClick={connect}><QrCode size={16} className="mr-1 inline"/>{connection === 'open' ? 'Gerar novo QR' : 'Vincular WhatsApp'}</button>
      </div>
      {pairing && <div className="space-y-2"><p className="text-sm">No celular, abra WhatsApp → Dispositivos conectados e leia o código.</p>
        {qr && <img src={qr} alt="QR Code do WhatsApp" className="h-56 w-56"/>}
        <button className="text-sm font-medium text-[#28736D]" onClick={connect} disabled={busy}>Atualizar QR Code</button>
        <button className="ml-4 text-sm" onClick={() => { setPairing(false); setQr(''); }}>Fechar</button></div>}
    </section>
    <form onSubmit={save} className="space-y-4 rounded-xl border border-[#D8E2E0] bg-white p-5">
      <h3 className="font-semibold">Configuração do atendimento</h3>
      <label className="block space-y-1 text-sm">Nome<input className={field} required maxLength={120} value={form.name} onChange={e => change('name', e.target.value)}/></label>
      <label className="block space-y-1 text-sm">Boas-vindas<textarea className={field} maxLength={2000} value={form.welcome_message} onChange={e => change('welcome_message', e.target.value)}/></label>
      <label className="block space-y-1 text-sm">Instruções<textarea className={field} rows={5} maxLength={8000} value={form.instructions} onChange={e => change('instructions', e.target.value)} placeholder="Horários, políticas e orientações da loja"/></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_active} onChange={e => change('is_active', e.target.checked)}/> Responder automaticamente</label>
      <button className={button} disabled={busy}>Salvar configuração</button>
    </form>
  </div>;
}
