import { useState } from 'react';
import { apiFetch } from './api';

const field = 'w-full rounded-lg border border-[#D8E2E0] bg-white px-3 py-2.5 text-sm focus:outline-none focus:border-[#4AA3A1]';

function formatWhatsapp(value) {
  const digits = value.replace(/\D/g, '').slice(0, 15);
  if (!digits) return '';
  const hasCountryCode = digits.startsWith('55') && digits.length > 11;
  const local = hasCountryCode ? digits.slice(2) : digits;
  if (local.length > 11) return '+' + digits;
  const area = local.slice(0, 2);
  const number = local.slice(2);
  const split = number.length > 8 ? 5 : 4;
  const formatted = area.length < 2 ? area : '(' + area + ') ' + number.slice(0, split)
    + (number.length > split ? '-' + number.slice(split) : '');
  return (hasCountryCode ? '+55 ' : '') + formatted;
}

export default function AccountSettings({ user, onSaved }) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [whatsapp, setWhatsapp] = useState(() => formatWhatsapp(user.whatsapp || ''));
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const sensitiveChange = email.trim().toLowerCase() !== user.email.toLowerCase() || Boolean(newPassword);

  const save = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (newPassword !== confirmation) {
      setError('As novas senhas não coincidem.');
      return;
    }
    setBusy(true);
    try {
      const data = await apiFetch('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name, email, whatsapp, current_password: currentPassword, new_password: newPassword }),
      });
      localStorage.setItem('token', data.token);
      onSaved(data.user);
      setName(data.user.name);
      setEmail(data.user.email);
      setWhatsapp(formatWhatsapp(data.user.whatsapp));
      setCurrentPassword('');
      setNewPassword('');
      setConfirmation('');
      setMessage('Dados da conta salvos.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <header><h2 className="text-2xl font-bold">Configurações</h2><p className="mt-1 text-sm text-[#52686D]">Gerencie os dados da sua conta.</p></header>
      <form onSubmit={save} className="space-y-5 rounded-xl border border-[#D8E2E0] bg-white p-6">
        <h3 className="font-semibold">Dados pessoais</h3>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-1 text-sm">Nome<input className={field} required maxLength={120} value={name} onChange={e => setName(e.target.value)} autoComplete="name" /></label>
          <label className="space-y-1 text-sm">E-mail<input className={field} type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" /></label>
          <label className="space-y-1 text-sm">WhatsApp com DDD<input className={field} type="tel" inputMode="tel" placeholder="(31) 99999-9999" value={whatsapp} onChange={e => setWhatsapp(formatWhatsapp(e.target.value))} autoComplete="tel" /></label>
        </div>
        <div className="space-y-4 border-t border-[#D8E2E0] pt-5">
          <h3 className="font-semibold">Alterar senha</h3>
          <p className="text-sm text-[#52686D]">Preencha apenas se quiser trocar a senha.</p>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1 text-sm">Nova senha<input className={field} type="password" minLength={8} value={newPassword} onChange={e => setNewPassword(e.target.value)} autoComplete="new-password" /></label>
            <label className="space-y-1 text-sm">Confirmar nova senha<input className={field} type="password" required={Boolean(newPassword)} value={confirmation} onChange={e => setConfirmation(e.target.value)} autoComplete="new-password" /></label>
          </div>
          {sensitiveChange && <label className="block space-y-1 text-sm">Senha atual<input className={field} type="password" required value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} autoComplete="current-password" /></label>}
        </div>
        {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
        {message && <p role="status" className="rounded-lg bg-[#E3F4F2] p-3 text-sm text-[#28736D]">{message}</p>}
        <button disabled={busy} className="rounded-lg bg-[#5DC1B9] px-5 py-2.5 text-sm font-semibold text-[#173C3B] hover:bg-[#4AA3A1] disabled:opacity-50">{busy ? 'Salvando...' : 'Salvar alterações'}</button>
      </form>
    </section>
  );
}
