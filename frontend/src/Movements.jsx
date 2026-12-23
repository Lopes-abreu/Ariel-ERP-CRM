import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Plus } from 'lucide-react';
import { apiFetch } from './api';

const types = {
  sale: ['Venda', 'out'], gift_out: ['Brinde enviado', 'out'], damage: ['Avaria', 'out'],
  purchase: ['Compra de estoque', 'in'], gift_in: ['Brinde recebido', 'in'],
  donation: ['Doação recebida', 'in'], return: ['Devolução de venda', 'in'], initial: ['Saldo inicial', 'in'],
};
const field = 'w-full rounded-lg border border-[#D8E2E0] bg-white px-3 py-2.5 text-sm focus:outline-none focus:border-[#4AA3A1]';
const button = 'rounded-lg bg-[#5DC1B9] px-4 py-2.5 text-sm font-semibold text-[#173C3B] hover:bg-[#4AA3A1] disabled:opacity-50';
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const date = value => new Date(value.replace(' ', 'T') + 'Z').toLocaleString('pt-BR');

export default function Movements({ initialProduct }) {
  const [products, setProducts] = useState([]);
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState(initialProduct ? { product_id: String(initialProduct), kind: 'purchase', quantity: '1', unit_value: '', note: '' } : null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => {
    try {
      const [p, m] = await Promise.all([apiFetch('/products'), apiFetch('/movements')]);
      setProducts(p); setRows(m);
    } catch (e) { setError(e.message); }
  };
  useEffect(() => { load(); }, []);
  const change = (key, value) => setForm(f => {
    const next = { ...f, [key]: value };
    if (key === 'product_id' || key === 'kind') {
      const product = products.find(p => String(p.id) === String(next.product_id));
      next.unit_value = types[next.kind]?.[1] === 'out' || next.kind === 'return' ? String(product?.price ?? '') : '';
    }
    return next;
  });
  const save = async e => {
    e.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      await apiFetch('/movements', { method: 'POST', body: JSON.stringify({
        ...form, product_id: Number(form.product_id), quantity: Number(form.quantity), unit_value: Number(form.unit_value),
      }) });
      setForm(null); setNotice('Movimentação registrada e estoque atualizado.'); await load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const visible = rows.filter(r => filter === 'all' || types[r.kind]?.[1] === filter);
  return <section className="mx-auto max-w-6xl space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-sm font-medium text-[#28736D]">Gestão</p><h2 className="text-3xl font-bold">Movimentações</h2>
        <p className="mt-1 text-sm text-[#52686D]">Extrato de entradas, saídas e devoluções do estoque.</p></div>
      <button className={button} onClick={() => { setError(''); setNotice(''); setForm({ product_id: '', kind: 'sale', quantity: '1', unit_value: '', note: '' }); }}><Plus className="mr-1 inline" size={17}/> Registrar movimento</button>
    </header>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-[#E3F4F2] p-3 text-sm">{notice}</p>}
    {form && <form onSubmit={save} className="space-y-4 rounded-2xl border border-[#D8E2E0] bg-white p-5">
      <h3 className="font-bold">Novo movimento</h3>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="space-y-1 text-sm">Tipo<select className={field} value={form.kind} onChange={e => change('kind', e.target.value)}>
          <optgroup label="Saídas">{Object.entries(types).filter(([,t]) => t[1] === 'out').map(([k,t]) => <option key={k} value={k}>{t[0]}</option>)}</optgroup>
          <optgroup label="Entradas">{Object.entries(types).filter(([k,t]) => t[1] === 'in' && k !== 'initial').map(([k,t]) => <option key={k} value={k}>{t[0]}</option>)}</optgroup>
        </select></label>
        <label className="space-y-1 text-sm">Produto<select className={field} required value={form.product_id} onChange={e => change('product_id', e.target.value)}>
          <option value="">Selecione um produto</option>{products.map(p => <option key={p.id} value={p.id}>{p.name} · {p.stock} em estoque</option>)}
        </select></label>
        <label className="space-y-1 text-sm">Quantidade<input className={field} type="number" min="1" max="1000000" required value={form.quantity} onChange={e => change('quantity', e.target.value)}/></label>
        <label className="space-y-1 text-sm">Valor unitário (R$)<input className={field} type="number" min="0" step="0.01" required value={form.unit_value} onChange={e => change('unit_value', e.target.value)}/></label>
      </div>
      <label className="block space-y-1 text-sm">Observação<textarea className={field} maxLength={2000} value={form.note} onChange={e => change('note', e.target.value)}/></label>
      <div className="flex gap-2"><button className={button} disabled={busy}>Salvar movimento</button><button type="button" onClick={() => setForm(null)} className="rounded-lg border px-4 text-sm">Cancelar</button></div>
    </form>}
    <div className="rounded-2xl border border-[#D8E2E0] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-bold">Extrato</h3>
        <select aria-label="Filtrar movimentações" className={field + ' sm:w-44'} value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="all">Todos</option><option value="in">Entradas</option><option value="out">Saídas</option>
        </select></div>
      {!visible.length ? <p className="py-8 text-center text-sm text-[#52686D]">Nenhuma movimentação encontrada.</p> :
        <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm">
          <thead className="border-b text-[#52686D]"><tr>{['Data','Tipo','Produto','Qtd.','Total'].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead>
          <tbody>{visible.map(r => <tr key={r.id} className="border-b border-[#EAF1EF]">
            <td className="whitespace-nowrap p-2">{date(r.created_at)}</td>
            <td className="p-2"><span className={'inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs ' + (types[r.kind]?.[1] === 'in' ? 'bg-[#E3F4F2] text-[#28736D]' : 'bg-amber-50 text-amber-800')}>
              {types[r.kind]?.[1] === 'in' ? <ArrowDownLeft size={13}/> : <ArrowUpRight size={13}/>} {types[r.kind]?.[0] || r.kind}</span></td>
            <td className="p-2">{r.product_name}{r.note && <p className="text-xs text-[#52686D]">{r.note}</p>}</td>
            <td className="p-2">{r.quantity}</td><td className="whitespace-nowrap p-2">{r.kind === 'initial' ? '—' : money.format(r.quantity * r.unit_value)}</td>
          </tr>)}</tbody></table></div>}
    </div>
  </section>;
}
