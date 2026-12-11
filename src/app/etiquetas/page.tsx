"use client";

import { useEffect, useMemo, useState } from "react";
import { useUnidade } from "@/components/UnidadeProvider";

type Etiqueta = {
  id: string; token: string; patrimonio: string; tipo: string;
  fabricante: string; modelo: string; mac: string; unidade: "CE" | "JP";
  setor: string; bloco: string; busca: string;
};

const nomeTipo: Record<string, string> = {
  chromebook: "CHROMEBOOK", notebook: "NOTEBOOK", projetor: "PROJETOR",
  catraca: "CATRACA", impressora: "IMPRESSORA", "access-point": "ACCESS POINT",
};

function nomeEquipamento(item: Etiqueta) {
  return [nomeTipo[item.tipo] ?? item.tipo.toUpperCase(), item.fabricante, item.modelo]
    .filter(Boolean).join(" ").toUpperCase();
}

function urlQr(token: string) {
  const destino = `${window.location.origin}/q/${encodeURIComponent(token)}`;
  return `https://api.qrserver.com/v1/create-qr-code/?size=420x420&format=png&margin=8&data=${encodeURIComponent(destino)}`;
}

export default function EtiquetasPage() {
  const { unidadeAtiva, unidadeCarregada } = useUnidade();
  const [itens, setItens] = useState<Etiqueta[]>([]);
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [busca, setBusca] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!unidadeCarregada) return;
    let ativo = true;
    async function carregar() {
      setCarregando(true); setErro("");
      try {
        const resposta = await fetch(`/api/etiquetas?unidade=${unidadeAtiva}`, { cache: "no-store" });
        const dados = await resposta.json();
        if (!resposta.ok) throw new Error(dados.erro || "Falha ao carregar equipamentos.");
        if (ativo) setItens(dados);
      } catch (e) {
        if (ativo) setErro(e instanceof Error ? e.message : "Erro ao carregar etiquetas.");
      } finally { if (ativo) setCarregando(false); }
    }
    void carregar();
    return () => { ativo = false; };
  }, [unidadeAtiva, unidadeCarregada]);

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    return itens.filter(i => !termo || i.busca.toLocaleLowerCase("pt-BR").includes(termo));
  }, [itens, busca]);

  const todosVisiveisSelecionados = filtrados.length > 0 && filtrados.every(i => selecionados.includes(i.id));

  function alternar(id: string) {
    setSelecionados(atual => atual.includes(id) ? atual.filter(x => x !== id) : [...atual, id]);
  }
  function alternarTodos() {
    const idsVisiveis = filtrados.map(i => i.id);
    setSelecionados(atual => todosVisiveisSelecionados
      ? atual.filter(id => !idsVisiveis.includes(id))
      : [...new Set([...atual, ...idsVisiveis])]);
  }
  function imprimir() {
    if (selecionados.length) window.print();
  }

  const paraImprimir = itens.filter(i => selecionados.includes(i.id));

  return (
    <main className="min-h-screen bg-[#f3f5f7] px-4 py-6 sm:px-7 sm:py-8 dark:bg-[#20262d]">
      <div className="mx-auto max-w-5xl print:hidden">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[.14em] text-[#64819b] dark:text-[#8da9c4]">Patrimônio / Unidade {unidadeAtiva}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#172b43] dark:text-[#eef4ed]">Etiquetas QR Code</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Encontre os equipamentos e selecione os que deseja imprimir.</p>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-[#394653] dark:bg-[#29333e]">
          <div className="relative">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.2 4.2" />
            </svg>
            <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar por nome, ID, patrimônio, MAC, setor..."
              className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#64819b] focus:bg-white focus:ring-2 focus:ring-[#8da9c4]/30 dark:border-[#465361] dark:bg-[#202a34] dark:text-white dark:focus:bg-[#202a34]" />
            {busca && <button type="button" onClick={() => setBusca("")} aria-label="Limpar pesquisa" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-[#394653]">Limpar</button>}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1">
            <div className="text-sm text-slate-500 dark:text-slate-400">
              <strong className="font-semibold text-slate-800 dark:text-slate-100">{filtrados.length}</strong> equipamentos
              <span className="mx-2 text-slate-300 dark:text-slate-600">·</span>
              <strong className="font-semibold text-slate-800 dark:text-slate-100">{selecionados.length}</strong> selecionados
            </div>
            <div className="flex items-center gap-3">
              <button type="button" onClick={alternarTodos} disabled={!filtrados.length} className="text-sm font-semibold text-[#315a7d] hover:underline disabled:opacity-40 dark:text-[#a9c5df]">
                {todosVisiveisSelecionados ? "Desmarcar resultados" : "Selecionar resultados"}
              </button>
              {selecionados.length > 0 && <button type="button" onClick={() => setSelecionados([])} className="text-sm font-medium text-slate-500 hover:text-red-600 dark:text-slate-400">Limpar seleção</button>}
            </div>
          </div>
        </section>

        {erro && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{erro}</p>}

        <section className="mt-4">
          {carregando ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-[#394653] dark:bg-[#29333e] dark:text-slate-300">Carregando equipamentos...</div>
          ) : filtrados.length ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {filtrados.map(item => {
                const marcado = selecionados.includes(item.id);
                return (
                  <label key={item.id} className={`flex min-h-[76px] cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition ${marcado
                    ? "border-[#527b9e] bg-[#eaf1f7] shadow-sm dark:border-[#7799b8] dark:bg-[#304456]"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-[#394653] dark:bg-[#29333e] dark:hover:bg-[#303c48]"}`}>
                    <input type="checkbox" checked={marcado} onChange={() => alternar(item.id)} className="h-[18px] w-[18px] shrink-0 accent-[#315a7d]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-[#1b2e43] dark:text-[#eef4ed]">{nomeEquipamento(item)}</span>
                      <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">ID {item.id}{item.patrimonio ? ` · Patrimônio ${item.patrimonio}` : ""}</span>
                    </span>
                    {marcado && <span className="shrink-0 rounded-md bg-[#d4e3ef] px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-[#315a7d] dark:bg-[#425d74] dark:text-[#e6f0f7]">Selecionado</span>}
                  </label>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center dark:border-[#465361] dark:bg-[#29333e]">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Nenhum equipamento encontrado</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Tente pesquisar por outro termo.</p>
            </div>
          )}
        </section>

        {selecionados.length > 0 && (
          <div className="sticky bottom-4 z-10 mt-5 flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur dark:border-[#465361] dark:bg-[#29333e]/95">
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{selecionados.length} etiqueta(s) pronta(s)</span>
            <button type="button" onClick={imprimir} className="rounded-xl bg-[#173b5e] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#24547f] dark:bg-[#8da9c4] dark:text-[#10253b] dark:hover:bg-[#a9c0d5]">
              Imprimir etiquetas
            </button>
          </div>
        )}
      </div>

      <section className="etiquetas-impressao">
        {paraImprimir.map(item => (
          <article className="etiqueta" key={item.id}>
            <header className="etiqueta-cabecalho">
              <strong>SEICE MANAGER</strong><span>UNIDADE {item.unidade}</span>
            </header>
            <div className="etiqueta-corpo">
              <img className="etiqueta-qr" src={urlQr(item.token)} alt={`QR Code de ${item.patrimonio}`} />
              <div className="etiqueta-dados">
                <strong className="etiqueta-nome">{nomeEquipamento(item)}</strong>
                <b className="etiqueta-patrimonio">PATRIMÔNIO: {item.patrimonio || "NÃO INFORMADO"}</b>
                <span>SETOR: {item.setor || "NÃO INFORMADO"}</span>
                {item.mac && <small>MAC: {item.mac}</small>}
              </div>
            </div>
            <footer>EQUIPE DE TECNOLOGIA • COLÉGIO SEICE</footer>
          </article>
        ))}
      </section>

      <style jsx global>{`
        .etiquetas-impressao { display: none; }
        @media print {
          @page { size: A4 portrait; margin: 8mm; }
          html, body { background: #fff !important; }
          body * { visibility: hidden !important; }
          .etiquetas-impressao, .etiquetas-impressao * { visibility: visible !important; }
          .etiquetas-impressao { display: grid !important; grid-template-columns: repeat(2, 70mm); grid-auto-rows: 40mm; gap: 4mm; justify-content: center; }
          .etiqueta { width: 70mm; height: 40mm; overflow: hidden; display: flex; flex-direction: column; padding: 1.7mm; background: #25282d !important; color: #fff !important; break-inside: avoid; print-color-adjust: exact; -webkit-print-color-adjust: exact; font-family: Arial, sans-serif; }
          .etiqueta-cabecalho { display: flex; justify-content: space-between; align-items: center; background: #171a20 !important; padding: 1.1mm 1.6mm; font-size: 7.5pt; color: #fff !important; }
          .etiqueta-cabecalho span { color: #f2c300 !important; font-weight: 800; font-size: 6.5pt; }
          .etiqueta-corpo { display: flex; align-items: center; gap: 2mm; flex: 1; min-height: 0; padding: 1mm 0; }
          .etiqueta-qr { width: 21mm; height: 21mm; flex: 0 0 21mm; background: #fff !important; padding: .8mm; object-fit: contain; }
          .etiqueta-dados { min-width: 0; display: flex; flex-direction: column; gap: .9mm; font-size: 6pt; line-height: 1.1; overflow-wrap: anywhere; }
          .etiqueta-nome { font-size: 6.8pt; line-height: 1.08; }
          .etiqueta-patrimonio { color: #f2c300 !important; font-size: 6.5pt; }
          .etiqueta-dados small { font-size: 5pt; }
          .etiqueta footer { border-top: .25mm solid #55585d; padding-top: .8mm; color: #f2c300 !important; font-size: 5.5pt; font-weight: 800; text-align: center; }
        }
      `}</style>
    </main>
  );
}
