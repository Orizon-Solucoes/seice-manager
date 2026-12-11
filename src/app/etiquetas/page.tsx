"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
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

function baixarArquivo(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function gerarPng(item: Etiqueta) {
  const resposta = await fetch(urlQr(item.token));
  if (!resposta.ok) throw new Error("Não foi possível gerar o QR Code.");
  const qrBlob = await resposta.blob();
  const qrImagem = await createImageBitmap(qrBlob);
  const canvas = document.createElement("canvas");
  canvas.width = 1400;
  canvas.height = 800;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Seu navegador não conseguiu preparar a imagem.");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#e8edf2";
  ctx.fillRect(0, 0, canvas.width, 112);

  ctx.fillStyle = "#172b43";
  ctx.font = "bold 43px Arial";
  ctx.textBaseline = "middle";
  ctx.fillText("SEICE MANAGER", 42, 56);
  ctx.textAlign = "right";
  ctx.fillStyle = "#8a6b00";
  ctx.font = "bold 36px Arial";
  ctx.fillText(`UNIDADE ${item.unidade}`, 1358, 56);
  ctx.textAlign = "left";

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(42, 148, 500, 500);
  ctx.drawImage(qrImagem, 72, 178, 440, 440);
  qrImagem.close();

  const x = 590;
  const maxWidth = 765;
  const lineHeight = 43;
  const topoDados = 165;
  const fimDados = 665;
  ctx.font = "30px Arial";
  ctx.textBaseline = "top";

  const campos = [
    { texto: nomeEquipamento(item), cor: "#172b43" },
    { texto: `PATRIMÔNIO: ${item.patrimonio || "NÃO INFORMADO"}`, cor: "#8a6b00" },
    { texto: `SETOR: ${item.setor || "NÃO INFORMADO"}`, cor: "#172b43" },
  ].map(campo => {
    const linhas: string[] = [];
    const palavras = campo.texto.split(" ");
    let linha = "";
    for (const palavra of palavras) {
      const teste = linha ? `${linha} ${palavra}` : palavra;
      if (ctx.measureText(teste).width > maxWidth && linha) {
        linhas.push(linha);
        linha = palavra;
      } else {
        linha = teste;
      }
    }
    if (linha) linhas.push(linha);
    return { ...campo, linhas };
  });

  const espacoEntreCampos = 9;
  const totalAlturaTexto = campos.reduce((total, campo) => total + campo.linhas.length * lineHeight, 0)
    + espacoEntreCampos * (campos.length - 1);
  // Mantém os três campos agrupados, como um único bloco de texto.
  let y = topoDados;

  for (const [indice, campo] of campos.entries()) {
    ctx.fillStyle = campo.cor;
    for (const linha of campo.linhas) {
      ctx.fillText(linha, x, y);
      y += lineHeight;
    }
    if (indice < campos.length - 1) y += espacoEntreCampos;
  }

  ctx.fillStyle = "#cbd5df";
  ctx.fillRect(42, 690, 1316, 2);
  ctx.fillStyle = "#f2c300";
  ctx.font = "bold 27px Arial";
  ctx.textAlign = "center";
  ctx.fillText("EQUIPE DE TECNOLOGIA • COLÉGIO SEICE", 700, 750);

  const png = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Falha ao exportar PNG.")), "image/png"),
  );
  const patrimonio = (item.patrimonio || item.id).replace(/[^a-zA-Z0-9_-]/g, "-");
  baixarArquivo(png, `etiqueta-${patrimonio}.png`);
}

export default function EtiquetasPage() {
  const { unidadeAtiva, unidadeCarregada } = useUnidade();
  const searchParams = useSearchParams();
  const equipamentoInicial = searchParams.get("equipamento");
  const [itens, setItens] = useState<Etiqueta[]>([]);
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [busca, setBusca] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [salvandoPng, setSalvandoPng] = useState(false);

  useEffect(() => {
    if (!unidadeCarregada) return;
    let ativo = true;
    async function carregar() {
      setCarregando(true); setErro("");
      try {
        const resposta = await fetch(`/api/etiquetas?unidade=${unidadeAtiva}`, { cache: "no-store" });
        const dados = await resposta.json();
        if (!resposta.ok) throw new Error(dados.erro || "Falha ao carregar equipamentos.");
        if (ativo) {
          setItens(dados);
          if (equipamentoInicial && dados.some((item: Etiqueta) => item.id === equipamentoInicial)) setSelecionados([equipamentoInicial]);
        }
      } catch (e) {
        if (ativo) setErro(e instanceof Error ? e.message : "Erro ao carregar etiquetas.");
      } finally { if (ativo) setCarregando(false); }
    }
    void carregar();
    return () => { ativo = false; };
  }, [unidadeAtiva, unidadeCarregada, equipamentoInicial]);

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
  async function salvarPngSelecionadas() {
    if (!paraImprimir.length || salvandoPng) return;
    setSalvandoPng(true);
    setErro("");
    try {
      for (const item of paraImprimir) await gerarPng(item);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível salvar as imagens PNG.");
    } finally {
      setSalvandoPng(false);
    }
  }

  const paraImprimir = itens.filter(i => selecionados.includes(i.id));

  return (
    <main className="min-h-screen bg-[#f3f5f7] px-4 py-6 sm:px-7 sm:py-8 dark:bg-[#20262d]">
      <div className="mx-auto max-w-5xl print:hidden">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[.14em] text-[#64819b] dark:text-[#8da9c4]">Patrimônio / Unidade {unidadeAtiva}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#172b43] dark:text-[#eef4ed]">Etiquetas QR Code</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Encontre os equipamentos e selecione os que deseja exportar.</p>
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
          <div className="sticky bottom-4 z-10 mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur dark:border-[#465361] dark:bg-[#29333e]/95">
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{selecionados.length} etiqueta(s) selecionada(s)</span>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={salvarPngSelecionadas} disabled={salvandoPng} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#173b5e] bg-white px-4 py-2.5 text-sm font-bold text-[#173b5e] shadow-sm transition hover:bg-[#edf3f8] disabled:cursor-wait disabled:opacity-60 dark:border-[#a9c5df] dark:bg-[#202a34] dark:text-[#d9e8f5] dark:hover:bg-[#34485b]">
                {salvandoPng ? "Gerando PNG..." : "Salvar PNG"}
              </button>
              <button type="button" onClick={imprimir} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#173b5e] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#0b2545] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#64819b] focus-visible:ring-offset-2 dark:bg-[#dce8f2] dark:text-[#10253b] dark:hover:bg-white">
                Imprimir / Salvar PDF
              </button>
            </div>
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
              </div>
            </div>
            <footer>EQUIPE DE TECNOLOGIA • COLÉGIO SEICE</footer>
          </article>
        ))}
      </section>

      <style jsx global>{`
        .etiquetas-impressao { display: none; }
        @media print {
          @page { size: A4 portrait; margin: 10mm; }
          html, body { width: 190mm; min-height: 277mm; margin: 0 !important; padding: 0 !important; background: #fff !important; }
          body * { visibility: hidden !important; }
          .etiquetas-impressao, .etiquetas-impressao * { visibility: visible !important; }
          .etiquetas-impressao {
            display: grid !important;
            width: 144mm !important;
            margin: 0 auto !important;
            padding: 0 !important;
            grid-template-columns: repeat(2, 70mm) !important;
            grid-auto-rows: 40mm !important;
            column-gap: 4mm !important;
            row-gap: 4mm !important;
            justify-content: center !important;
            align-content: start !important;
          }
          .etiqueta {
            box-sizing: border-box !important;
            width: 70mm !important;
            height: 40mm !important;
            min-width: 70mm !important;
            max-width: 70mm !important;
            margin: 0 !important;
            overflow: hidden !important;
            display: flex !important;
            flex-direction: column !important;
            padding: 1.7mm !important;
            background: #fff !important;
            color: #172b43 !important;
            break-inside: avoid !important;
            page-break-inside: avoid !important;
            print-color-adjust: exact !important;
            -webkit-print-color-adjust: exact !important;
            font-family: Arial, sans-serif !important;
          }
          .etiqueta-cabecalho {
            display: flex !important;
            justify-content: space-between !important;
            align-items: center !important;
            flex: 0 0 auto !important;
            background: #e8edf2 !important;
            padding: 1.1mm 1.6mm !important;
            font-size: 7.5pt !important;
            color: #172b43 !important;
          }
          .etiqueta-cabecalho span { color: #8a6b00 !important; font-weight: 800 !important; font-size: 6.5pt !important; }
          .etiqueta-corpo { display: flex !important; align-items: center !important; gap: 2mm !important; flex: 1 1 auto !important; min-height: 0 !important; padding: 1mm 0 !important; }
          .etiqueta-qr { display: block !important; width: 21mm !important; height: 21mm !important; flex: 0 0 21mm !important; background: #fff !important; padding: .8mm !important; object-fit: contain !important; }
          .etiqueta-dados { min-width: 0 !important; align-self: stretch !important; display: flex !important; flex-direction: column !important; justify-content: flex-start !important; align-items: flex-start !important; gap: 1mm !important; padding: 1mm 0 !important; font-size: 6pt !important; line-height: 1.1 !important; overflow-wrap: anywhere !important; color: #fff !important; }
          .etiqueta-dados > * { font-size: 6pt !important; line-height: 1.1 !important; font-weight: 400 !important; }
          .etiqueta-dados .etiqueta-nome { font-weight: 700 !important; }
          .etiqueta-dados .etiqueta-patrimonio { color: #f2c300 !important; font-weight: 700 !important; }
          .etiqueta footer { flex: 0 0 auto !important; border-top: .25mm solid #cbd5df !important; padding-top: .8mm !important; color: #f2c300 !important; font-size: 5.5pt !important; font-weight: 800 !important; text-align: center !important; }
        }
      `}</style>
    </main>
  );
}
