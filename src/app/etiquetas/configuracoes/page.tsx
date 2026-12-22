"use client";

import { useEffect, useMemo, useState } from "react";
import EtiquetaVisual from "@/components/EtiquetaVisual";
import { CAMPOS_ETIQUETA, CONFIGURACAO_ETIQUETA_PADRAO, nomeTipoEtiqueta, type ConfiguracaoEtiqueta, type CampoEtiquetaId } from "@/lib/etiquetas-config";

const EXEMPLOS_POR_TIPO: Record<string, {
  patrimonio: string; numeroEtiqueta: string; numeroSerie: string; mac: string;
  fabricante: string; modelo: string; setor: string;
}> = {
  chromebook: { patrimonio: "CHROME-CE-001", numeroEtiqueta: "001", numeroSerie: "SAMSUNG-001", mac: "00:1A:2B:3C:4D:5E", fabricante: "SAMSUNG", modelo: "XE501C13", setor: "SALA DE AULA" },
  notebook: { patrimonio: "NOTE-CE-001", numeroEtiqueta: "001", numeroSerie: "DELL-3420-001", mac: "A4:BB:6D:12:34:56", fabricante: "DELL", modelo: "LATITUDE 3420", setor: "ADMINISTRAÇÃO" },
  "access-point": { patrimonio: "AP-CE-001", numeroEtiqueta: "001", numeroSerie: "UBNT-U6-001", mac: "24:5A:4C:12:34:56", fabricante: "UBIQUITI", modelo: "UNIFI U6-LR", setor: "CORREDOR - BLOCO A" },
  impressora: { patrimonio: "IMPRE-CE-001", numeroEtiqueta: "001", numeroSerie: "HP-M404-001", mac: "10:FE:ED:12:34:56", fabricante: "HP", modelo: "LASERJET PRO M404DN", setor: "SECRETARIA" },
  projetor: { patrimonio: "PROJ-CE-001", numeroEtiqueta: "001", numeroSerie: "EPSON-X41-001", mac: "", fabricante: "EPSON", modelo: "POWERLITE X41+", setor: "SALA MULTIMÍDIA" },
  catraca: { patrimonio: "CATRACA-CE-001", numeroEtiqueta: "001", numeroSerie: "HENRY-001", mac: "00:18:7D:12:34:56", fabricante: "HENRY", modelo: "PRISMA SF", setor: "ENTRADA PRINCIPAL" },
};

const EXEMPLO_BASE = {
  id: "EXEMPLO-001",
  token: "00000000-0000-4000-8000-000000000001",
  unidade: "CE" as const,
};

type TipoEquipamento = { id: string; nome: string };

export default function ConfiguracoesEtiquetasPage() {
  const [padrao, setPadrao] = useState<ConfiguracaoEtiqueta>(CONFIGURACAO_ETIQUETA_PADRAO);
  const [tipos, setTipos] = useState<TipoEquipamento[]>([]);
  const [tipoSelecionado, setTipoSelecionado] = useState("");
  const [configuracoes, setConfiguracoes] = useState<Record<string, CampoEtiquetaId[]>>({});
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
        if (!ativo) return;
        setPadrao(dados.configuracao || CONFIGURACAO_ETIQUETA_PADRAO);
        setTipos(dados.tipos || []);
        setConfiguracoes(Object.fromEntries(Object.entries(dados.configuracoesPorTipo || {}).map(([tipo, valor]) => [tipo, (valor as { campos: CampoEtiquetaId[] }).campos])));
        setTipoSelecionado(dados.tipos?.[0]?.id || "");
        setMigracaoPendente(Boolean(dados.migracaoPendente));
      })
      .catch(e => { if (ativo) setErro(e instanceof Error ? e.message : "Erro ao carregar configurações."); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, []);

  const camposAtivos = configuracoes[tipoSelecionado] || padrao.campos;
  const tipoNome = tipos.find(tipo => tipo.id === tipoSelecionado)?.nome || tipoSelecionado;

  function alternarCampo(id: CampoEtiquetaId, ativo: boolean) {
    setConfiguracoes(atual => {
      const campos = ativo ? [...(atual[tipoSelecionado] || padrao.campos), id] : camposAtivos.filter(campo => campo !== id);
      return { ...atual, [tipoSelecionado]: id === "nome" && !ativo ? camposAtivos : campos };
    });
    setSucesso("");
  }

  function moverCampo(id: CampoEtiquetaId, direcao: -1 | 1) {
    const campos = [...camposAtivos];
    const indice = campos.indexOf(id);
    const destino = indice + direcao;
    if (indice < 0 || destino < 0 || destino >= campos.length) return;
    [campos[indice], campos[destino]] = [campos[destino], campos[indice]];
    setConfiguracoes(atual => ({ ...atual, [tipoSelecionado]: campos }));
    setSucesso("");
  }

  async function salvar() {
    if (!tipoSelecionado) return;
    setSalvando(true); setErro(""); setSucesso("");
    try {
      const resposta = await fetch("/api/etiquetas/configuracao", {
        method: "PUT", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tipo: tipoSelecionado, campos: camposAtivos }),
      });
      const dados = await resposta.json();
      if (!resposta.ok) throw new Error(dados.erro || "Não foi possível salvar.");
      setConfiguracoes(atual => ({ ...atual, [tipoSelecionado]: dados.campos }));
      setSucesso("Modelo de " + tipoNome + " salvo. As próximas etiquetas desse tipo utilizarão esses campos.");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao salvar configuração.");
    } finally { setSalvando(false); }
  }

  const exemplo = useMemo(() => {
    const tipo = tipoSelecionado || "chromebook";
    const dados = EXEMPLOS_POR_TIPO[tipo] || {
      patrimonio: tipo.toUpperCase() + "-CE-001",
      numeroEtiqueta: "001",
      numeroSerie: "SERIE-EXEMPLO-001",
      mac: "",
      fabricante: "FABRICANTE",
      modelo: nomeTipoEtiqueta(tipo).toUpperCase(),
      setor: "LOCAL DE EXEMPLO",
    };
    return { ...EXEMPLO_BASE, ...dados, tipo };
  }, [tipoSelecionado]);

  return (
    <main className="min-h-screen bg-[#f3f5f7] px-4 py-6 sm:px-7 sm:py-8 dark:bg-[#20262d]">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[.14em] text-[#64819b] dark:text-[#8da9c4]">Gestão / Etiquetas QR Code</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#172b43] dark:text-[#eef4ed]">Modelos de etiquetas</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Configure os campos de cada tipo. O sistema aplica o modelo automaticamente aos equipamentos correspondentes.</p>
        </div>
        {migracaoPendente && <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">Execute a migração <strong>2026-12-14-etiquetas-por-tipo.sql</strong> no banco do SEICE Manager.</div>}
        {erro && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{erro}</p>}
        {sucesso && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{sucesso}</p>}
        {carregando ? <p className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500 dark:border-[#394653] dark:bg-[#29333e]">Carregando tipos de equipamento...</p> : !tipos.length ? <p className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500 dark:border-[#394653] dark:bg-[#29333e]">Não há tipos de equipamento cadastrados para configurar.</p> : <>
          <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#394653] dark:bg-[#29333e]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#172b43] dark:text-[#eef4ed]">Tipo de equipamento</h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">A prévia acompanha esta seleção</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {tipos.map(tipo => {
                const ativo = tipoSelecionado === tipo.id;
                const personalizado = Boolean(configuracoes[tipo.id]);
                return <button key={tipo.id} type="button" onClick={() => { setTipoSelecionado(tipo.id); setSucesso(""); }} aria-pressed={ativo} className={`rounded-xl border px-4 py-2.5 text-left transition ${ativo ? "border-[#527b9e] bg-[#eaf1f7] dark:border-[#7799b8] dark:bg-[#304456]" : "border-slate-200 hover:bg-slate-50 dark:border-[#465361] dark:hover:bg-[#303c48]"}`}>
                  <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">{nomeTipoEtiqueta(tipo.nome)}</span>
                  <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">{personalizado ? "Personalizado" : "Padrão geral"}</span>
                </button>;
              })}
            </div>
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Tipos são identificados pelos cadastros existentes. Novos tipos aparecem aqui automaticamente.</p>
          </section>
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(360px,.9fr)]">
            <section className="order-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#394653] dark:bg-[#29333e] lg:order-1">
              <h2 className="text-base font-bold text-[#172b43] dark:text-[#eef4ed]">Campos da etiqueta · {nomeTipoEtiqueta(tipoNome)}</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">O nome é obrigatório. Você pode ativar todos os campos disponíveis e usar as setas para mudar a ordem de impressão.</p>
              <div className="mt-4 space-y-2">
                {CAMPOS_ETIQUETA.map(campo => {
                  const ativo = camposAtivos.includes(campo.id);
                  const indice = camposAtivos.indexOf(campo.id);
                  return <div key={campo.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-[#465361]">
                    <input type="checkbox" checked={ativo} disabled={campo.id === "nome"} onChange={e => alternarCampo(campo.id, e.target.checked)} className="h-4 w-4 accent-[#315a7d]" />
                    <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{campo.label}</p><p className="text-xs text-slate-500 dark:text-slate-400">{campo.descricao}</p></div>
                    {ativo && <div className="flex gap-1">
                      <button type="button" aria-label={`Mover ${campo.label} para cima`} disabled={indice === 0} onClick={() => moverCampo(campo.id, -1)} className="rounded-lg border border-slate-200 p-2 text-slate-600 disabled:opacity-30 dark:border-[#465361] dark:text-slate-200">↑</button>
                      <button type="button" aria-label={`Mover ${campo.label} para baixo`} disabled={indice === camposAtivos.length - 1} onClick={() => moverCampo(campo.id, 1)} className="rounded-lg border border-slate-200 p-2 text-slate-600 disabled:opacity-30 dark:border-[#465361] dark:text-slate-200">↓</button>
                    </div>}
                  </div>;
                })}
              </div>
              <button type="button" onClick={salvar} disabled={salvando || migracaoPendente} className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#173b5e] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#0b2545] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#dce8f2] dark:text-[#10253b]">{salvando ? "Salvando..." : "Salvar modelo deste tipo"}</button>
            </section>
            <section className="order-1 h-fit rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#394653] dark:bg-[#29333e] lg:sticky lg:top-5 lg:order-2">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[#172b43] dark:text-[#eef4ed]">Prévia em tempo real</h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{nomeTipoEtiqueta(tipoNome)} · exemplo ilustrativo</p>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">Ao vivo</span>
              </div>
              <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">Formato proporcional à etiqueta física de 63,5 × 38,1 mm.</p>
              <div className="rounded-xl bg-slate-100 p-2 sm:p-3 dark:bg-[#202a34]"><EtiquetaVisual item={exemplo} configuracao={{ ...padrao, campos: camposAtivos }} /></div>
              <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                <p>Os dados de exemplo mudam conforme o tipo selecionado.</p>
                <p>Alterações nos campos e na ordem aparecem imediatamente.</p>
              </div>
            </section>
          </div>
        </>}
      </div>
      <style jsx global>{`
        .etiqueta { box-sizing: border-box; width: 100%; max-width: 700px; aspect-ratio: 7 / 4; padding: 1.7%; overflow: hidden; display: flex; flex-direction: column; background: #fff; color: #000; font-family: Arial, sans-serif; }
        .etiqueta-cabecalho { display: flex; justify-content: space-between; align-items: center; flex: 0 0 auto; background: #e8edf2; padding: 1.1% 1.6%; font-size: clamp(8px, 1.1vw, 15px); color: #172b43; }
        .etiqueta-cabecalho span { color: #f2c300; font-weight: 800; }
        .etiqueta-corpo { display: flex; align-items: center; gap: 2%; flex: 1 1 auto; min-height: 0; padding: 1% 0; }
        .etiqueta-qr { display: block; width: 35%; aspect-ratio: 1; flex: 0 0 35%; background: #fff; padding: 1%; object-fit: contain; }
        .etiqueta-dados { min-width: 0; align-self: stretch; display: flex; flex-direction: column; justify-content: flex-start; align-items: flex-start; gap: 1.3%; padding: 1% 0; overflow-wrap: anywhere; color: #000; font-size: clamp(7px, 1vw, 14px); line-height: 1.15; }
        .etiqueta-dados > * { font-size: inherit; line-height: inherit; font-weight: 400; }
        .etiqueta-dados .etiqueta-nome { font-weight: 700; }
        .etiqueta footer { flex: 0 0 auto; border-top: .25mm solid #cbd5df; padding-top: .8%; color: #000; font-size: clamp(6px, .8vw, 11px); font-weight: 800; text-align: center; }
      `}</style>
    </main>
  );
}
