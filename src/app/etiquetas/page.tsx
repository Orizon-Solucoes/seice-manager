"use client";

import { useEffect, useMemo, useState } from "react";
import { useUnidade } from "@/components/UnidadeProvider";

type Etiqueta = {
  id: string; token: string; patrimonio: string; tipo: string;
  fabricante: string; modelo: string; mac: string; unidade: "CE" | "JP";
  setor: string; bloco: string;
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
  const [setor, setSetor] = useState("todos");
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

  const setores = useMemo(() => Array.from(new Set(itens.map(i => i.setor).filter(Boolean))).sort(), [itens]);
  const filtrados = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    return itens.filter(i =>
      (setor === "todos" || i.setor === setor) &&
      (!termo || [i.patrimonio, i.fabricante, i.modelo, i.tipo, i.setor, i.mac].join(" ").toLocaleLowerCase("pt-BR").includes(termo))
    );
  }, [itens, busca, setor]);

  function alternar(id: string) {
    setSelecionados(atual => atual.includes(id) ? atual.filter(x => x !== id) : [...atual, id]);
  }
  function imprimir() {
    if (!selecionados.length) return;
    window.print();
  }

  const paraImprimir = itens.filter(i => selecionados.includes(i.id));

  return (
    <main className="min-h-screen bg-gray-100 p-4 sm:p-7 dark:bg-[#171916]">
      <div className="mx-auto max-w-7xl print:hidden">
        <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#956515]">Patrimônio · {unidadeAtiva}</p>
            <h1 className="mt-1 text-3xl font-black tracking-tight">Etiquetas QR Code</h1>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">Selecione os equipamentos e gere uma folha A4 com as etiquetas.</p>
          </div>
          <button type="button" onClick={imprimir} disabled={!selecionados.length}
            className="rounded-xl bg-[#252620] px-5 py-3 text-sm font-bold text-white disabled:opacity-40 dark:bg-[#f5cf24] dark:text-[#242318]">
            Imprimir / salvar PDF ({selecionados.length})
          </button>
        </header>

        <section className="mb-4 grid gap-3 rounded-2xl border bg-white p-4 shadow-sm sm:grid-cols-[1fr_240px] dark:border-[#3b4038] dark:bg-[#22251f]">
          <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar patrimônio, equipamento, MAC ou setor..."
            className="min-h-11 rounded-xl border border-gray-300 bg-white px-4 text-sm text-gray-900 dark:border-[#51574d] dark:bg-[#30342d] dark:text-white" />
          <select value={setor} onChange={e => setSetor(e.target.value)}
            className="min-h-11 rounded-xl border border-gray-300 bg-white px-4 text-sm text-gray-900 dark:border-[#51574d] dark:bg-[#30342d] dark:text-white">
            <option value="todos">Todos os setores</option>
            {setores.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </section>

        <section className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-3 dark:border-[#3b4038] dark:bg-[#22251f]">
          <p className="text-sm text-gray-600 dark:text-gray-300">{filtrados.length} equipamento(s) encontrados</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setSelecionados(filtrados.map(i => i.id))}
              className="rounded-lg border px-3 py-2 text-xs font-semibold">Selecionar filtrados</button>
            <button type="button" onClick={() => setSelecionados([])}
              className="rounded-lg border px-3 py-2 text-xs font-semibold">Limpar seleção</button>
          </div>
        </section>

        {erro && <p role="alert" className="mb-4 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800">{erro}</p>}
        {carregando ? <p className="rounded-xl bg-white p-8 text-sm dark:bg-[#22251f]">Carregando equipamentos...</p> :
          <section className="overflow-hidden rounded-2xl border bg-white dark:border-[#3b4038] dark:bg-[#22251f]">
            {filtrados.map(item => <label key={item.id} className="flex cursor-pointer items-center gap-3 border-b p-4 last:border-0 dark:border-[#3b4038]">
              <input type="checkbox" checked={selecionados.includes(item.id)} onChange={() => alternar(item.id)} className="h-4 w-4 accent-[#b89500]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{nomeEquipamento(item)}</span>
                <span className="mt-1 block text-xs text-gray-500">{item.patrimonio || "Sem patrimônio"} · {item.setor || "Setor não informado"} · Unidade {item.unidade}</span>
              </span>
              {selecionados.includes(item.id) && <span className="text-xs font-semibold text-green-700">Selecionado</span>}
            </label>)}
            {!filtrados.length && <p className="p-8 text-center text-sm text-gray-500">Nenhum equipamento encontrado.</p>}
          </section>}
        <p className="mt-4 text-xs text-gray-500">A medida inicial será 7 × 5 cm. Ajustaremos após o primeiro teste físico de impressão.</p>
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
          .etiquetas-impressao { display: grid !important; grid-template-columns: repeat(2, 70mm); grid-auto-rows: 50mm; gap: 4mm; justify-content: center; }
          .etiqueta { width: 70mm; height: 50mm; overflow: hidden; display: flex; flex-direction: column; padding: 2mm; background: #25282d !important; color: #fff !important; break-inside: avoid; print-color-adjust: exact; -webkit-print-color-adjust: exact; font-family: Arial, sans-serif; }
          .etiqueta-cabecalho { display: flex; justify-content: space-between; align-items: center; background: #171a20 !important; padding: 1.4mm 1.8mm; font-size: 8pt; color: #fff !important; }
          .etiqueta-cabecalho span { color: #f2c300 !important; font-weight: 800; font-size: 7pt; }
          .etiqueta-corpo { display: flex; align-items: center; gap: 2mm; flex: 1; min-height: 0; padding: 1.5mm 0; }
          .etiqueta-qr { width: 24mm; height: 24mm; flex: 0 0 24mm; background: #fff !important; padding: 1mm; object-fit: contain; }
          .etiqueta-dados { min-width: 0; display: flex; flex-direction: column; gap: 1.2mm; font-size: 6.5pt; line-height: 1.15; overflow-wrap: anywhere; }
          .etiqueta-nome { font-size: 7.2pt; line-height: 1.1; }
          .etiqueta-patrimonio { color: #f2c300 !important; font-size: 7pt; }
          .etiqueta-dados small { font-size: 5.5pt; }
          .etiqueta footer { border-top: .25mm solid #55585d; padding-top: 1mm; color: #f2c300 !important; font-size: 6pt; font-weight: 800; text-align: center; }
        }
      `}</style>
    </main>
  );
}
