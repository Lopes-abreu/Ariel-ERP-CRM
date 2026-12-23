import { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { apiFetch } from './api';

const emptyProduct = { name: '', description: '', category: '', price: '', stock: '', is_active: 1 };
const field = 'w-full rounded-lg border border-[#D8E2E0] bg-white px-3 py-2.5 text-sm focus:outline-none focus:border-[#4AA3A1]';
const primary = 'rounded-lg bg-[#5DC1B9] px-4 py-2.5 text-sm font-semibold text-[#173C3B] hover:bg-[#4AA3A1] disabled:opacity-50';
const secondary = 'rounded-lg border border-[#D8E2E0] bg-white px-3 py-2 text-sm font-medium hover:bg-[#E3F4F2]';
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export default function ProductsTab({ onMovements }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [form, setForm] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(null);

  const load = async () => {
    try {
      setProducts(await apiFetch('/products'));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const categories = useMemo(() => [...new Set(products.map(p => p.category).filter(Boolean))].sort(), [products]);
  const filtered = products.filter(p => {
    const matchesText = (p.name + ' ' + (p.category || '')).toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR'));
    return matchesText && (status === 'all' || (status === 'active' ? p.is_active !== 0 : p.is_active === 0))
      && (category === 'all' || p.category === category);
  });

  const open = (product = null) => {
    setError('');
    setEditingId(product?.id ?? null);
    setForm(product ? { ...emptyProduct, ...product, price: String(product.price), stock: String(product.stock) } : { ...emptyProduct });
  };
  const change = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload = { ...form, name: form.name.trim(), price: Number(form.price), stock: Number(form.stock) };
      await apiFetch(editingId ? `/products/${editingId}` : '/products', {
        method: editingId ? 'PUT' : 'POST', body: JSON.stringify(payload),
      });
      setForm(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const toggle = async (product) => {
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/products/${product.id}`, {
        method: 'PUT', body: JSON.stringify({ ...product, is_active: product.is_active === 0 ? 1 : 0 }),
      });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/products/${deleting.id}`, { method: 'DELETE' });
      setDeleting(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Produtos</h2>
          <p className="mt-1 text-sm text-[#52686D]">Gerencie seu catálogo e estoque.</p>
        </div>
        <button className={primary} onClick={() => open()}><Plus className="mr-1 inline h-4 w-4" /> Novo produto</button>
      </header>
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {form && (
        <form onSubmit={save} className="space-y-4 rounded-xl border border-[#D8E2E0] bg-white p-5">
          <h3 className="font-semibold">{editingId ? 'Editar produto' : 'Cadastrar produto'}</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1 text-sm">Nome<input className={field} required maxLength={120} value={form.name} onChange={e => change('name', e.target.value)} /></label>
            <label className="space-y-1 text-sm">Categoria<input className={field} value={form.category || ''} onChange={e => change('category', e.target.value)} /></label>
            <label className="space-y-1 text-sm">Preço (R$)<input className={field} type="number" min="0" step="0.01" required value={form.price} onChange={e => change('price', e.target.value)} /></label>
            <label className="space-y-1 text-sm">{editingId ? 'Estoque atual' : 'Estoque inicial'}<input className={field} type="number" min="0" step="1" required readOnly={!!editingId} value={form.stock} onChange={e => change('stock', e.target.value)} />
              {editingId && <span className="text-xs text-[#52686D]">Altere a quantidade em Movimentações.</span>}</label>
          </div>
          <label className="block space-y-1 text-sm">Descrição<textarea className={field} value={form.description || ''} onChange={e => change('description', e.target.value)} /></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_active !== 0} onChange={e => change('is_active', e.target.checked ? 1 : 0)} /> Produto ativo</label>
          <div className="flex gap-2">
            <button className={primary} disabled={busy}>Salvar</button>
            <button type="button" className={secondary} onClick={() => setForm(null)}>Cancelar</button>
          </div>
        </form>
      )}
      <div className="rounded-xl border border-[#D8E2E0] bg-white p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_160px_180px]">
          <label className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-[#52686D]" /><input aria-label="Buscar produtos" className={field + ' pl-9'} placeholder="Buscar por nome ou categoria" value={query} onChange={e => setQuery(e.target.value)} /></label>
          <select aria-label="Filtrar por status" className={field} value={status} onChange={e => setStatus(e.target.value)}>
            <option value="all">Todos os status</option><option value="active">Ativos</option><option value="inactive">Inativos</option>
          </select>
          <select aria-label="Filtrar por categoria" className={field} value={category} onChange={e => setCategory(e.target.value)}>
            <option value="all">Todas as categorias</option>{categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <p className="mt-4 text-xs text-[#52686D]">{filtered.length} produto(s)</p>
        {loading ? <p className="py-6 text-sm">Carregando...</p> : filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#52686D]">Nenhum produto encontrado.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#D8E2E0] text-[#52686D]"><tr>{['Produto', 'Categoria', 'Preço', 'Estoque', 'Status', 'Ações'].map(h => <th key={h} className="px-2 py-3">{h}</th>)}</tr></thead>
              <tbody>{filtered.map(p => (
                <tr key={p.id} className="border-b border-[#EAF1EF] last:border-0">
                  <td className="px-2 py-3 font-semibold">{p.name}</td><td className="px-2 py-3">{p.category || '—'}</td>
                  <td className="px-2 py-3">{currency.format(p.price)}</td><td className="px-2 py-3">{p.stock}</td>
                  <td className="px-2 py-3"><span className={'rounded-full px-2 py-1 text-xs ' + (p.is_active === 0 ? 'bg-gray-100 text-gray-700' : 'bg-[#E3F4F2] text-[#28736D]')}>{p.is_active === 0 ? 'Inativo' : 'Ativo'}</span></td>
                  <td className="px-2 py-3"><div className="flex flex-wrap gap-2">
                    <button className={secondary} onClick={() => open(p)}><Pencil className="mr-1 inline h-3.5 w-3.5" />Editar</button>
                    <button className={secondary} onClick={() => onMovements(p.id)}>Movimentar</button>
                    <button className={secondary} disabled={busy} onClick={() => toggle(p)}>{p.is_active === 0 ? 'Ativar' : 'Desativar'}</button>
                    <button className={secondary + ' text-[#A52D3C]'} onClick={() => setDeleting(p)}><Trash2 className="mr-1 inline h-3.5 w-3.5" />Excluir</button>
                  </div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>
      {deleting && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
        <div role="dialog" aria-modal="true" aria-label="Excluir produto" className="max-w-sm space-y-4 rounded-xl bg-white p-6 shadow-lg">
          <h3 className="font-bold">Excluir produto?</h3><p className="text-sm">O produto “{deleting.name}” será excluído permanentemente.</p>
          <div className="flex gap-2"><button className={secondary} onClick={() => setDeleting(null)}>Cancelar</button><button disabled={busy} className="rounded-lg bg-[#A52D3C] px-4 py-2 text-white" onClick={remove}>Excluir</button></div>
        </div>
      </div>}
    </section>
  );
}
