"use client";

import { useEffect, useMemo, useState } from "react";
import EtiquetaVisual from "@/components/EtiquetaVisual";
import { CAMPOS_ETIQUETA, CONFIGURACAO_ETIQUETA_PADRAO, nomeTipoEtiqueta, type ConfiguracaoEtiqueta, type CampoEtiquetaId, type DadosEtiqueta } from "@/lib/etiquetas-config";

type TipoEquipamento = { id: string; nome: string };
type EquipamentoCadastro = { id: string; idInterno: number; patrimonio: string; tipo: string; fabricante: string; modelo: string; numeroSerie: string; localizacao: string; mac: string; unidadeId: "CE" | "JP"; detalhes: Record<string, unknown> };
type CampoDisponivel = { id: CampoEtiquetaId; label: string; descricao: string };
const CAMPOS_ESPECIFICOS_POR_TIPO: Record<string, CampoDisponivel[]> = {
  chromebook: [{ id: "numeroEtiqueta", label: "Número da etiqueta (número físico)", descricao: "Número físico identificado no Chromebook." }, { id: "mac", label: "Endereço MAC", descricao: "Identificador de rede do Chromebook." }, { id: "detalhes.saudeBateria", label: "Saúde da bateria", descricao: "Percentual de saúde da bateria." }],
  notebook: [{ id: "numeroEtiqueta", label: "Número da etiqueta", descricao: "Número físico de identificação." }, { id: "detalhes.processador", label: "Processador", descricao: "Modelo do processador instalado." }, { id: "detalhes.memoriaRam", label: "Memória RAM", descricao: "Capacidade e tipo de memória RAM." }, { id: "detalhes.armazenamento", label: "Armazenamento", descricao: "Tipo e capacidade do armazenamento." }, { id: "detalhes.sistemaOperacional", label: "Sistema operacional", descricao: "Sistema operacional instalado." }, { id: "detalhes.codigoModelo", label: "Código do modelo", descricao: "Código específico do fabricante." }, { id: "mac", label: "Endereço MAC", descricao: "Identificador de rede." }],
  computador: [{ id: "numeroEtiqueta", label: "Número da etiqueta", descricao: "Número físico de identificação." }, { id: "detalhes.processador", label: "Processador", descricao: "Modelo do processador instalado." }, { id: "detalhes.memoriaRam", label: "Memória RAM", descricao: "Capacidade e tipo de memória RAM." }, { id: "detalhes.armazenamento", label: "Armazenamento", descricao: "Tipo e capacidade do armazenamento." }, { id: "detalhes.placaMae", label: "Placa-mãe", descricao: "Fabricante e modelo da placa-mãe." }, { id: "detalhes.placaVideo", label: "Placa de vídeo", descricao: "Vídeo integrado ou dedicado." }, { id: "detalhes.sistemaOperacional", label: "Sistema operacional", descricao: "Sistema operacional instalado." }, { id: "mac", label: "Endereço MAC", descricao: "Identificador de rede." }, { id: "detalhes.nomeHost", label: "Nome do computador (hostname)", descricao: "Nome do computador na rede." }],
  projetor: [{ id: "numeroEtiqueta", label: "Número da etiqueta", descricao: "Número físico de identificação." }, { id: "detalhes.tecnologia", label: "Tecnologia", descricao: "Tecnologia de projeção: DLP, LCD, LED etc." }, { id: "detalhes.conexoes", label: "Conexões", descricao: "Entradas e conexões disponíveis." }],
  catraca: [{ id: "numeroEtiqueta", label: "Número da etiqueta", descricao: "Número físico de identificação." }, { id: "detalhes.tipoControle", label: "Tipo de controle", descricao: "Biometria, cartão, facial etc." }, { id: "detalhes.fabricanteControladora", label: "Fabricante/controladora", descricao: "Fabricante do sistema de controle." }],
  impressora: [{ id: "numeroEtiqueta", label: "Número da etiqueta", descricao: "Número físico de identificação." }, { id: "detalhes.tecnologiaImpressao", label: "Tecnologia de impressão", descricao: "Laser, jato de tinta etc." }, { id: "detalhes.conexao", label: "Conexão / rede", descricao: "Tipo de conexão ou identificação da rede." }, { id: "detalhes.enderecoIp", label: "Endereço IP", descricao: "Endereço IP configurado." }, { id: "mac", label: "Endereço MAC", descricao: "Identificador de rede." }, { id: "detalhes.paginasImpressas", label: "Páginas impressas", descricao: "Contador de páginas." }, { id: "detalhes.dataInstalacao", label: "Data de instalação", descricao: "Data em que foi instalada." }],
  "access-point": [{ id: "numeroEtiqueta", label: "Número da etiqueta", descricao: "Número físico de identificação." }, { id: "detalhes.bloco", label: "Bloco / setor", descricao: "Bloco ou setor de instalação." }, { id: "detalhes.macAddress", label: "MAC Address", descricao: "Identificador físico de rede." }, { id: "detalhes.potenciaDbm", label: "Potência (dBm)", descricao: "Potência de transmissão configurada." }],
};
const TOKEN_PREVIA = "00000000-0000-4000-8000-000000000001";
function textoCampo(valor: unknown): string { return valor === null || valor === undefined || typeof valor === "object" ? "" : String(valor).trim(); }
function chaveNormalizada(chave: string): string { return chave.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/([a-z0-9])([A-Z])/g, "$1$2").replace(/[^a-zA-Z0-9]/g, "").toLowerCase(); }
function rotuloDetalhe(chave: string): string { return chave.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]/g, " ").replace(/\s+/g, " ").trim().replace(/\b\w/g, letra => letra.toUpperCase()); }
function campoDetalheIgnorado(chave: string): boolean {
  const normalizada = chaveNormalizada(chave);
  // Metadados de importação/diagnóstico não são informações de identificação física.
  return normalizada.includes("original") ||
    normalizada.startsWith("idinventario") ||
    normalizada.includes("saudebateria") ||
    normalizada === "bateria" ||
    normalizada.startsWith("statusinterno") ||
    normalizada.startsWith("idlegado");
}
const CAMPOS_PADRAO_EQUIVALENTES: Record<string, string> = {
  nome: "nome", nomeequipamento: "nome", patrimonio: "patrimonio", numeropatrimonio: "patrimonio",
  numeroetiqueta: "numeroEtiqueta", numerochromebook: "numeroEtiqueta",
  numeroserie: "numeroSerie", serial: "numeroSerie",
  mac: "mac", macaddress: "mac", enderecomac: "mac",
  setor: "setor", localizacao: "setor", local: "setor",
  fabricante: "fabricante", marca: "fabricante", modelo: "modelo",
  id: "identificador", idinterno: "identificador",
};

export default function ConfiguracoesEtiquetasPage() {
  const [padrao, setPadrao] = useState<ConfiguracaoEtiqueta>(CONFIGURACAO_ETIQUETA_PADRAO);
  const [tipos, setTipos] = useState<TipoEquipamento[]>([]);
  const [equipamentos, setEquipamentos] = useState<EquipamentoCadastro[]>([]);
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

  useEffect(() => {
    let ativo = true;
    fetch("/api/equipamentos", { cache: "no-store", credentials: "same-origin" })
      .then(async resposta => {
        const dados = await resposta.json();
        if (!resposta.ok) throw new Error(dados.erro || "Não foi possível consultar os equipamentos.");
        if (ativo) setEquipamentos(Array.isArray(dados) ? dados : []);
      })
      .catch(e => { if (ativo) setErro(e instanceof Error ? e.message : "Erro ao consultar equipamentos."); });
    return () => { ativo = false; };
  }, []);

  const equipamentosTipo = useMemo(() => equipamentos.filter(item => item.tipo === tipoSelecionado), [equipamentos, tipoSelecionado]);
  const camposDisponiveis = useMemo<CampoDisponivel[]>(() => {
    const camposEspecificos = CAMPOS_ESPECIFICOS_POR_TIPO[tipoSelecionado] || [];
    const fixos = CAMPOS_ETIQUETA.filter(campo => {
      if (["nome", "patrimonio", "identificador", "fabricante", "modelo", "numeroEtiqueta"].includes(campo.id)) return true;
      if (campo.id === "numeroSerie") return equipamentosTipo.some(item => Boolean(item.numeroSerie));
      if (campo.id === "mac") return equipamentosTipo.some(item => Boolean(item.mac || item.detalhes.mac || item.detalhes.macAddress || item.detalhes.mac_address || item.detalhes.enderecoMac)) || camposEspecificos.some(item => item.id === "mac");
      if (campo.id === "setor") return equipamentosTipo.some(item => Boolean(item.detalhes.setor || item.localizacao));
      return false;
    }).map(campo => ({ id: campo.id, label: campo.label, descricao: campo.descricao }));
    const chaves = new Set<string>();
    equipamentosTipo.forEach(item => Object.keys(item.detalhes || {}).forEach(chave => chaves.add(chave)));
    const idsConhecidos = new Set([...fixos, ...camposEspecificos].map(campo => campo.id));
    const dinamicos = Array.from(chaves).filter(chave => !campoDetalheIgnorado(chave)).map(chave => "detalhes." + chave)
      .filter(id => !idsConhecidos.has(id) && !CAMPOS_PADRAO_EQUIVALENTES[chaveNormalizada(id.slice(9))])
      .sort((a, b) => a.localeCompare(b, "pt-BR"))
      .map(id => ({ id, label: rotuloDetalhe(id.slice(9)), descricao: "Campo adicional encontrado nos cadastros deste tipo." }));
    return [...fixos, ...camposEspecificos.filter(campo => !fixos.some(fixo => fixo.id === campo.id)), ...dinamicos];
  }, [equipamentosTipo, tipoSelecionado]);
  const idsDisponiveis = useMemo(() => new Set(camposDisponiveis.map(campo => campo.id)), [camposDisponiveis]);
  const camposAtivos = (configuracoes[tipoSelecionado] || padrao.campos).filter(id => idsDisponiveis.has(id));
  const tipoNome = tipos.find(tipo => tipo.id === tipoSelecionado)?.nome || tipoSelecionado;

  function alternarCampo(id: CampoEtiquetaId, ativo: boolean) {
    setConfiguracoes(atual => {
      const campos = ativo ? [...camposAtivos, id] : camposAtivos.filter(campo => campo !== id);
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

  const exemplo = useMemo<DadosEtiqueta>(() => {
    const item = equipamentosTipo[0];
    if (!item) return {
      id: "EXEMPLO-001", token: TOKEN_PREVIA, patrimonio: tipoSelecionado.toUpperCase() + "-CE-001",
      numeroEtiqueta: "001", numeroSerie: "SÉRIE DE EXEMPLO", mac: "", tipo: tipoSelecionado,
      fabricante: "FABRICANTE", modelo: nomeTipoEtiqueta(tipoSelecionado), unidade: "CE",
      setor: "LOCAL DE EXEMPLO", detalhes: {},
    };
    return {
      id: String(item.idInterno || item.id), token: TOKEN_PREVIA, patrimonio: item.patrimonio,
      numeroEtiqueta: textoCampo(item.detalhes.numeroEtiqueta ?? item.detalhes.numeroChromebook),
      numeroSerie: item.numeroSerie, mac: item.mac || textoCampo(item.detalhes.macAddress ?? item.detalhes.mac),
      tipo: item.tipo, fabricante: item.fabricante, modelo: item.modelo, unidade: item.unidadeId,
      setor: textoCampo(item.detalhes.setor) || item.localizacao, detalhes: item.detalhes,
    };
  }, [equipamentosTipo, tipoSelecionado]);

  return (
    <main className="etiquetas-modelos-page min-h-screen px-4 py-6 sm:px-7 sm:py-8">
      <div className="etiquetas-content mx-auto max-w-6xl">
        <header className="etiquetas-header mb-6">
          <p className="text-xs font-bold uppercase tracking-[.14em] text-[#64819b] dark:text-[#8da9c4]">Gestão / Etiquetas QR Code</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#172b43] dark:text-[#eef4ed]">Modelos de etiquetas</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Configure os campos de cada tipo. O sistema aplica o modelo automaticamente aos equipamentos correspondentes.</p>
        </header>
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
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Os campos são identificados nos equipamentos cadastrados deste tipo. Marque os que deseja imprimir e ajuste a ordem. A prévia usa um equipamento real como referência.</p>
              <div className="mt-4 space-y-2">
                {camposDisponiveis.map(campo => {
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
                <p>{equipamentosTipo.length ? "Exibindo dados de " + (exemplo.patrimonio || "um equipamento cadastrado") + "." : "Ainda não há equipamento cadastrado deste tipo; exibindo dados ilustrativos."}</p>
                <p>Alterações nos campos e na ordem aparecem imediatamente.</p>
              </div>
            </section>
          </div>
        </>}
      </div>
      <style jsx global>{`
        /* A prévia representa uma etiqueta física e deve permanecer branca em qualquer tema. */
        main.etiquetas-modelos-page article.etiqueta {
          background: #ffffff !important;
          background-color: #ffffff !important;
          color: #000000 !important;
          box-shadow: none !important;
          filter: none !important;
        }
        main.etiquetas-modelos-page article.etiqueta .etiqueta-corpo,
        main.etiquetas-modelos-page article.etiqueta .etiqueta-dados,
        main.etiquetas-modelos-page article.etiqueta footer {
          background: transparent !important;
          color: #000000 !important;
        }
        main.etiquetas-modelos-page article.etiqueta .etiqueta-dados * {
          color: #000000 !important;
        }
        main.etiquetas-modelos-page article.etiqueta .etiqueta-cabecalho {
          background: #e8edf2 !important;
          color: #172b43 !important;
        }
        main.etiquetas-modelos-page article.etiqueta .etiqueta-cabecalho strong {
          color: #172b43 !important;
        }
        main.etiquetas-modelos-page article.etiqueta .etiqueta-cabecalho span {
          color: #8a6d00 !important;
        }
      .etiqueta { box-sizing: border-box; width: 100%; max-width: 700px; aspect-ratio: 63.5 / 38.1; padding: 1.7%; overflow: hidden; display: flex; flex-direction: column; background: #fff; color: #000; font-family: Arial, sans-serif; }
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
