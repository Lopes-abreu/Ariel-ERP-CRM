import { useEffect, useState } from 'react';
import { Boxes, ChartNoAxesCombined, MessageCircle, PackageMinus, ReceiptText, Undo2 } from 'lucide-react';
import { apiFetch } from './api';

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export default function Dashboard({ user, onMovements }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { apiFetch('/dashboard').then(setData).catch(e => setError(e.message)); }, []);
  const cards = data && [
    [Boxes, 'Estoque atual', money.format(data.stock_value), data.stock_units + ' unidades · preço de venda'],
    [ReceiptText, 'Vendas no mês', money.format(data.sales), data.sold_units + ' unidades vendidas'],
    [PackageMinus, 'Saídas no mês', money.format(data.outgoing), 'Vendas, brindes e avarias'],
    [Undo2, 'Devoluções no mês', money.format(data.returns), 'Valor registrado em devoluções'],
    [ChartNoAxesCombined, 'Projeção mensal', money.format(data.projection), 'Ritmo das vendas líquidas'],
  ];
  return <section className="mx-auto max-w-6xl space-y-6">
    <header><p className="text-sm font-medium text-[#28736D]">Visão geral</p><h2 className="text-3xl font-bold">Olá, {user.name}</h2>
      <p className="mt-1 text-sm text-[#52686D]">Acompanhe o estoque, as vendas e o atendimento.</p></header>
    {error && <p role="alert" className="text-rose-700">{error}</p>}
    {!data && !error && <p>Carregando métricas...</p>}
    {data && <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(([Icon, label, value, detail]) => <article key={label} className="rounded-2xl border border-[#D8E2E0] bg-white p-5">
          <span className="mb-4 inline-flex rounded-xl bg-[#E3F4F2] p-2.5 text-[#28736D]"><Icon size={20}/></span>
          <p className="text-sm text-[#52686D]">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p>
          <p className="mt-1 text-xs text-[#52686D]">{detail}</p>
        </article>)}
      </div>
      <div className="rounded-2xl border border-[#D8E2E0] bg-white p-5">
        <div className="flex items-center gap-2"><MessageCircle className="text-[#28736D]" size={20}/><h3 className="font-bold">Clientes com mais respostas</h3></div>
        <p className="mt-1 text-sm text-[#52686D]">Respostas enviadas pelo chatbot neste mês.</p>
        {data.clients.length ? <ol className="mt-4 divide-y divide-[#EAF1EF]">{data.clients.map((c, i) =>
          <li key={i} className="flex justify-between py-3 text-sm"><span>{i + 1}. {c.label}</span><strong>{c.replies} respostas</strong></li>)}</ol>
          : <p className="mt-4 rounded-lg bg-[#F1FAF8] p-4 text-sm text-[#52686D]">As respostas enviadas aparecerão aqui.</p>}
      </div>
      <p className="text-xs text-[#52686D]">Projeção baseada nas vendas menos devoluções até hoje, divididas pelos dias corridos e multiplicadas pelos dias do mês.</p>
      <button onClick={onMovements} className="rounded-lg bg-[#5DC1B9] px-4 py-2.5 text-sm font-semibold text-[#173C3B]">Abrir movimentações</button>
    </>}
  </section>;
}
