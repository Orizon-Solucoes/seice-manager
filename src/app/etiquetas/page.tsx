"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useUnidade } from "@/components/UnidadeProvider";
import EtiquetaVisual from "@/components/EtiquetaVisual";
import { CONFIGURACAO_ETIQUETA_PADRAO, normalizarTipoEtiqueta, nomeCompletoEquipamento, obterCamposEtiqueta, urlQrEtiqueta, type ConfiguracaoEtiqueta, type DadosEtiqueta } from "@/lib/etiquetas-config";

type Etiqueta = DadosEtiqueta & { idInterno: number | null; mac: string; bloco: string; busca: string };

const nomeEquipamento = nomeCompletoEquipamento;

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

async function gerarPng(item: Etiqueta, configuracao: ConfiguracaoEtiqueta) {
  const resposta = await fetch(urlQrEtiqueta(item.token));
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
  ctx.font = "bold 48px Arial";
  ctx.textBaseline = "middle";
  ctx.fillText("SEICE MANAGER", 42, 56);
  ctx.textAlign = "right";
  ctx.fillStyle = "#f2c300";
  ctx.font = "bold 36px Arial";
  ctx.fillText(`UNIDADE ${item.unidade}`, 1358, 56);
  ctx.textAlign = "left";

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(42, 162, 500, 500);
  ctx.drawImage(qrImagem, 72, 192, 440, 440);
  qrImagem.close();

  const x = 590;
  const maxWidth = 765;
  const lineHeight = configuracao.campos.length > 4 ? 34 : 43;
  const topoDados = 202;
  ctx.font = "30px Arial";
  ctx.textBaseline = "top";
  const campos = obterCamposEtiqueta(item, configuracao).map(campo => {
    const linhas: string[] = [];
    let linha = "";
    for (const palavra of campo.texto.split(" ")) {
      const teste = linha ? linha + " " + palavra : palavra;
      if (ctx.measureText(teste).width > maxWidth && linha) { linhas.push(linha); linha = palavra; }
      else linha = teste;
    }
    if (linha) linhas.push(linha);
    return linhas;
  });
  let y = topoDados;
  for (const linhas of campos) {
    ctx.fillStyle = "#000000";
    for (const linha of linhas) { ctx.fillText(linha, x, y); y += lineHeight; }
    y += 9;
  }
  ctx.fillStyle = "#cbd5df";
  ctx.fillRect(42, 690, 1316, 2);
  ctx.fillStyle = "#000000";
  ctx.font = "bold 27px Arial";
  ctx.textAlign = "center";
  ctx.fillText(configuracao.rodape, 700, 750);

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
  const [configuracoesPorTipo, setConfiguracoesPorTipo] = useState<Record<string, ConfiguracaoEtiqueta>>({});
  const [configuracaoPadrao, setConfiguracaoPadrao] = useState<ConfiguracaoEtiqueta>(CONFIGURACAO_ETIQUETA_PADRAO);

  useEffect(() => {
    if (!unidadeCarregada) return;
    let ativo = true;
    async function carregar() {
      setCarregando(true); setErro(""); setSelecionados([]); setItens([]);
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

  useEffect(() => {
    let ativo = true;
    fetch("/api/etiquetas/configuracao", { cache: "no-store", credentials: "same-origin" })
      .then(async resposta => {
        if (!resposta.ok) return;
        const dados = await resposta.json();
        if (ativo) { const padrao = dados.configuracao || CONFIGURACAO_ETIQUETA_PADRAO; setConfiguracaoPadrao(padrao); const mapa = Object.fromEntries(Object.entries(dados.configuracoesPorTipo || {}).map(([tipo, valor]) => [tipo, { ...padrao, campos: (valor as { campos: string[] }).campos }])); setConfiguracoesPorTipo(mapa); }
      })
      .catch(() => { /* Mantém o modelo padrão se a configuração não estiver disponível. */ });
    return () => { ativo = false; };
  }, []);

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
  async function imprimir() {
    if (!selecionados.length) return;
    setErro("");
    try {
      const imagens = Array.from(document.querySelectorAll<HTMLImageElement>(".etiquetas-impressao .etiqueta-qr"));
      await Promise.all(imagens.map(async imagem => {
        if (!imagem.complete) {
          await new Promise<void>((resolve, reject) => {
            imagem.addEventListener("load", () => resolve(), { once: true });
            imagem.addEventListener("error", () => reject(new Error("Um ou mais QR Codes não puderam ser carregados. Confira sua conexão e tente imprimir novamente.")), { once: true });
          });
        }
        if (!imagem.naturalWidth) {
          throw new Error("Um ou mais QR Codes não puderam ser carregados. Confira sua conexão e tente imprimir novamente.");
        }
        if (typeof imagem.decode === "function") await imagem.decode();
      }));
      window.print();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível preparar os QR Codes para impressão.");
    }
  }
  async function salvarPngSelecionadas() {
    if (!paraImprimir.length || salvandoPng) return;
    setSalvandoPng(true);
    setErro("");
    try {
      for (const item of paraImprimir) await gerarPng(item, obterConfiguracao(item));
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível salvar as imagens PNG.");
    } finally {
      setSalvandoPng(false);
    }
  }

  const paraImprimir = itens.filter(i => selecionados.includes(i.id));
  function obterConfiguracao(item: Etiqueta): ConfiguracaoEtiqueta { return configuracoesPorTipo[normalizarTipoEtiqueta(item.tipo)] || configuracaoPadrao; }

  return (
    <main className="etiquetas-page min-h-screen px-4 py-6 sm:px-7 sm:py-8">
      <div className="etiquetas-content mx-auto max-w-6xl print:hidden">
        <header className="etiquetas-header mb-6">
          <p className="text-xs font-bold uppercase tracking-[.14em] text-[#64819b] dark:text-[#8da9c4]">Patrimônio / Unidade {unidadeAtiva}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#172b43] dark:text-[#eef4ed]">Etiquetas QR Code</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Encontre os equipamentos e selecione os que deseja exportar.</p>
        </header>

        <section className="etiquetas-panel rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-[#394653] dark:bg-[#29333e]">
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
                      <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{item.patrimonio ? `Patrimônio ${item.patrimonio}` : "Sem patrimônio"}{item.numeroEtiqueta ? ` · Nº etiqueta ${item.numeroEtiqueta}` : ""}</span>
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
        {Array.from({ length: Math.ceil(paraImprimir.length / 21) }, (_, folha) => (
          <div className="etiqueta-folha" key={folha}>
            {paraImprimir.slice(folha * 21, (folha + 1) * 21).map(item => (
              <EtiquetaVisual key={item.id} item={item} configuracao={obterConfiguracao(item)} />
            ))}
          </div>
        ))}
      </section>

      <style jsx global>{`
        .etiquetas-impressao { display: none; }
        @media print {
          @page { size: A4 portrait; margin: 0; }
          html, body {
            width: 210mm !important;
            min-width: 210mm !important;
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #fff !important;
          }
          body > main,
          main {
            box-sizing: border-box !important;
            width: 210mm !important;
            min-width: 210mm !important;
            min-height: 0 !important;
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: visible !important;
          }
          body * { visibility: hidden !important; }
          .etiquetas-impressao, .etiquetas-impressao * { visibility: visible !important; }
          .etiquetas-impressao {
            display: block !important;
            position: static !important;
            width: 210mm !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .etiqueta-folha {
            box-sizing: border-box !important;
            display: grid !important;
            position: relative !important;
            width: 210mm !important;
            height: 297mm !important;
            margin: 0 !important;
            padding: 15.2mm 7.2mm 15.1mm !important;
            grid-template-columns: repeat(3, 63.5mm) !important;
            grid-template-rows: repeat(7, 38.1mm) !important;
            grid-auto-flow: row !important;
            column-gap: 2.6mm !important;
            row-gap: 0 !important;
            justify-content: start !important;
            align-content: start !important;
            overflow: hidden !important;
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          .etiqueta-folha + .etiqueta-folha {
            break-before: page !important;
            page-break-before: always !important;
          }
          .etiqueta-folha > .etiqueta {
            box-sizing: border-box !important;
            width: 63.5mm !important;
            height: 38.1mm !important;
            min-width: 63.5mm !important;
            max-width: 63.5mm !important;
            min-height: 38.1mm !important;
            max-height: 38.1mm !important;
            aspect-ratio: auto !important;
            margin: 0 !important;
            overflow: hidden !important;
            display: flex !important;
            flex-direction: column !important;
            padding: 1.3mm !important;
            border: 0 !important;
            outline: 0 !important;
            box-shadow: none !important;
            filter: none !important;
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
            padding: .8mm 1.1mm !important;
            font-size: 7pt !important;
            line-height: 1 !important;
            color: #172b43 !important;
          }
          .etiqueta-cabecalho strong {
            color: #172b43 !important;
            font-size: 7pt !important;
            font-weight: 800 !important;
            opacity: 1 !important;
            visibility: visible !important;
          }
          .etiqueta-cabecalho span {
            color: #8a6d00 !important;
            font-weight: 800 !important;
            font-size: 5.5pt !important;
          }
          .etiqueta-corpo {
            display: flex !important;
            align-items: flex-start !important;
            gap: 1.2mm !important;
            flex: 1 1 auto !important;
            min-height: 0 !important;
            padding: 1.8mm 0 .6mm !important;
          }
          .etiqueta-qr {
            display: block !important;
            width: 19mm !important;
            height: 19mm !important;
            flex: 0 0 19mm !important;
            background: #fff !important;
            padding: .4mm !important;
            object-fit: contain !important;
          }
          .etiqueta-dados {
            min-width: 0 !important;
            align-self: stretch !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: flex-start !important;
            align-items: flex-start !important;
            gap: .7mm !important;
            padding: 1.2mm 0 0 !important;
            font-size: 5.5pt !important;
            line-height: 1.05 !important;
            overflow-wrap: anywhere !important;
            color: #000 !important;
          }
          .etiqueta-dados > * {
            max-width: 100% !important;
            font-size: 5.5pt !important;
            line-height: 1.05 !important;
            font-weight: 400 !important;
          }
          .etiqueta-dados .etiqueta-nome { font-weight: 700 !important; }
          .etiqueta footer {
            flex: 0 0 auto !important;
            border-top: .2mm solid #cbd5df !important;
            padding-top: .5mm !important;
            color: #000 !important;
            font-size: 4.8pt !important;
            line-height: 1 !important;
            font-weight: 800 !important;
            text-align: center !important;
          }
        }
      `}</style>
    </main>
  );
}
