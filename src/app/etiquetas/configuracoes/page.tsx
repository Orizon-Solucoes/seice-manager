"use client";

import { useEffect, useState } from "react";
import EtiquetaVisual from "@/components/EtiquetaVisual";
import { CAMPOS_ETIQUETA, CONFIGURACAO_ETIQUETA_PADRAO, type ConfiguracaoEtiqueta, type CampoEtiquetaId } from "@/lib/etiquetas-config";

const EXEMPLO = {
  id: "EXEMPLO-001", token: "00000000-0000-4000-8000-000000000001",
  patrimonio: "CHROME-001", tipo: "chromebook", fabricante: "SAMSUNG",
  modelo: "XE501C13", unidade: "CE" as const, setor: "COORDENAÇÃO",
};

export default function ConfiguracoesEtiquetasPage() {
  const [configuracao, setConfiguracao] = useState<ConfiguracaoEtiqueta>(CONFIGURACAO_ETIQUETA_PADRAO);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [migracaoPendente, setMigracaoPendente] = useState(false);

  useEffect(() => {
    let ativo = true;
    fetch("/api/etiquetas/configuracao", { cache: "no-store", credentials: "same-origin" })
      .then(async resposta => {
        const dados = await resposta.json();
        if (!resposta.ok) throw new Error(dados.erro || "Não foi possível carregar as configurações.");
        if (ativo) {
          setConfiguracao(dados.configuracao || CONFIGURACAO_ETIQUETA_PADRAO);
          setMigracaoPendente(Boolean(dados.migracaoPendente));
        }
      })
      .catch(e => { if (ativo) setErro(e instanceof Error ? e.message : "Erro ao carregar configurações."); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, []);

  function alternarCampo(id: CampoEtiquetaId, ativo: boolean) {
    setConfiguracao(atual => {
      const campos = ativo ? [...atual.campos, id] : atual.campos.filter(campo => campo !== id);
      return { ...atual, campos: id === "nome" && !ativo ? atual.campos : campos };
    });
    setSucesso("");
  }

  function moverCampo(id: CampoEtiquetaId, direcao: -1 | 1) {
    setConfiguracao(atual => {
      const campos = [...atual.campos];
      const indice = campos.indexOf(id);
      const destino = indice + direcao;
      if (indice < 0 || destino < 0 || destino >= campos.length) return atual;
      [campos[indice], campos[destino]] = [campos[destino], campos[indice]];
      return { ...atual, campos };
    });
    setSucesso("");
  }

  async function salvar() {
    setSalvando(true); setErro(""); setSucesso("");
    try {
      const resposta = await fetch("/api/etiquetas/configuracao", {
        method: "PUT", credentials: "same-origin",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(configuracao),
      });
      const dados = await resposta.json();
      if (!resposta.ok) throw new Error(dados.erro || "Não foi possível salvar.");
      setConfiguracao(dados.configuracao);
      setMigracaoPendente(false);
      setSucesso("Configuração salva. As próximas etiquetas já utilizarão este modelo.");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao salvar configuração.");
    } finally { setSalvando(false); }
  }

  return (
    <main className="min-h-screen bg-[#f3f5f7] px-4 py-6 sm:px-7 sm:py-8 dark:bg-[#20262d]">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[.14em] text-[#64819b] dark:text-[#8da9c4]">Gestão / Etiquetas QR Code</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#172b43] dark:text-[#eef4ed]">Configurações das etiquetas</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Defina quais informações aparecem nas etiquetas de todos os equipamentos.</p>
        </div>
        {migracaoPendente && <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">A tabela de configurações ainda não foi criada. Execute o arquivo <strong>database/migrations/2026-12-14-configuracao-etiquetas.sql</strong> no banco antes de salvar.</div>}
        {erro && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{erro}</p>}
        {sucesso && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{sucesso}</p>}
        <div className="grid gap-5 lg:grid-cols-[1fr_1.05fr]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#394653] dark:bg-[#29333e]">
            <h2 className="text-base font-bold text-[#172b43] dark:text-[#eef4ed]">Informações exibidas</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">O nome do equipamento é obrigatório. Use as setas para mudar a ordem.</p>
            {carregando ? <p className="py-8 text-sm text-slate-500">Carregando configuração...</p> : <div className="mt-4 space-y-2">
              {CAMPOS_ETIQUETA.map(campo => {
                const ativo = configuracao.campos.includes(campo.id);
                const indice = configuracao.campos.indexOf(campo.id);
                return <div key={campo.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-[#465361]">
                  <input type="checkbox" checked={ativo} disabled={campo.id === "nome"} onChange={e => alternarCampo(campo.id, e.target.checked)} className="h-4 w-4 accent-[#315a7d]" />
                  <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{campo.label}</p><p className="text-xs text-slate-500 dark:text-slate-400">{campo.descricao}</p></div>
                  {ativo && <div className="flex gap-1">
                    <button type="button" aria-label={\`Mover \${campo.label} para cima\`} disabled={indice === 0} onClick={() => moverCampo(campo.id, -1)} className="rounded-lg border border-slate-200 p-2 text-slate-600 disabled:opacity-30 dark:border-[#465361] dark:text-slate-200">↑</button>
                    <button type="button" aria-label={\`Mover \${campo.label} para baixo\`} disabled={indice === configuracao.campos.length - 1} onClick={() => moverCampo(campo.id, 1)} className="rounded-lg border border-slate-200 p-2 text-slate-600 disabled:opacity-30 dark:border-[#465361] dark:text-slate-200">↓</button>
                  </div>}
                </div>;
              })}
            </div>}
            <div className="mt-5">
              <label htmlFor="rodape-etiqueta" className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200">Texto do rodapé</label>
              <input id="rodape-etiqueta" maxLength={70} value={configuracao.rodape} onChange={e => { setConfiguracao(atual => ({ ...atual, rodape: e.target.value })); setSucesso(""); }} className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-[#64819b] dark:border-[#465361] dark:bg-[#202a34] dark:text-white" />
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{configuracao.rodape.length}/70 caracteres</p>
            </div>
            <button type="button" onClick={salvar} disabled={carregando || salvando || migracaoPendente} className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#173b5e] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#0b2545] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#dce8f2] dark:text-[#10253b]">{salvando ? "Salvando..." : "Salvar configuração"}</button>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#394653] dark:bg-[#29333e]">
            <h2 className="text-base font-bold text-[#172b43] dark:text-[#eef4ed]">Prévia em tempo real</h2>
            <p className="mt-1 mb-4 text-sm text-slate-500 dark:text-slate-400">Modelo aproximado no tamanho físico de 7 × 4 cm.</p>
            <div className="rounded-xl bg-slate-100 p-3 dark:bg-[#202a34]"><EtiquetaVisual item={EXEMPLO} configuracao={configuracao} /></div>
            <div className="mt-4 space-y-2 text-xs text-slate-500 dark:text-slate-400">
              <p>• Fundo branco e textos pretos para economizar tinta.</p>
              <p>• A unidade permanece no cabeçalho.</p>
              <p>• IP, MAC, número de série, observações e dados de manutenção nunca são impressos.</p>
            </div>
          </section>
        </div>
      </div>
      <style jsx global>{\`
        .etiqueta { box-sizing: border-box; width: 100%; max-width: 700px; aspect-ratio: 7 / 4; padding: 1.7%; overflow: hidden; display: flex; flex-direction: column; background: #fff; color: #000; font-family: Arial, sans-serif; }
        .etiqueta-cabecalho { display: flex; justify-content: space-between; align-items: center; flex: 0 0 auto; background: #e8edf2; padding: 1.1% 1.6%; font-size: clamp(8px, 1.1vw, 15px); color: #172b43; }
        .etiqueta-cabecalho span { color: #f2c300; font-weight: 800; }
        .etiqueta-corpo { display: flex; align-items: center; gap: 2%; flex: 1 1 auto; min-height: 0; padding: 1% 0; }
        .etiqueta-qr { display: block; width: 35%; aspect-ratio: 1; flex: 0 0 35%; background: #fff; padding: 1%; object-fit: contain; }
        .etiqueta-dados { min-width: 0; align-self: stretch; display: flex; flex-direction: column; justify-content: flex-start; align-items: flex-start; gap: 1.3%; padding: 1% 0; overflow-wrap: anywhere; color: #000; font-size: clamp(7px, 1vw, 14px); line-height: 1.15; }
        .etiqueta-dados > * { font-size: inherit; line-height: inherit; font-weight: 400; }
        .etiqueta-dados .etiqueta-nome { font-weight: 700; }
        .etiqueta footer { flex: 0 0 auto; border-top: .25mm solid #cbd5df; padding-top: .8%; color: #000; font-size: clamp(6px, .8vw, 11px); font-weight: 800; text-align: center; }
      \`}</style>
    </main>
  );
}
