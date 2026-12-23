"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useUnidade } from "@/components/UnidadeProvider";
import { normalizarStatusEquipamento } from "@/lib/status-equipamentos";
import EtiquetaVisual from "@/components/EtiquetaVisual";
import { CONFIGURACAO_ETIQUETA_PADRAO, normalizarConfiguracaoEtiqueta, type ConfiguracaoEtiqueta, type DadosEtiqueta } from "@/lib/etiquetas-config";

type Equipamento = {
  id: string; patrimonio: string; tipo: string; fabricante: string; modelo: string;
  numeroSerie: string; localizacao: string; status: string; observacoes: string;
  detalhes: Record<string, unknown>;
  unidadeId: "CE" | "JP";
  ultimaLimpeza?: string | null;
};

const nomes: Record<string, string> = {
  chromebook: "Chromebook", notebook: "Notebook", projetor: "Projetor",
  catraca: "Catraca", impressora: "Impressora", computador: "Computador", "access-point": "Access Point",
};
const statusNomes: Record<string, string> = {
  "em-uso": "Em uso", disponivel: "Disponível", reserva: "Reserva", "para-descarte": "Para descarte",
};
const statusClasses: Record<string, string> = {
  "em-uso": "border-green-300 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-950/40 dark:text-green-300",
  disponivel: "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300",
  reserva: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  "para-descarte": "border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300",
};

type RegistroLimpeza = { id: string; data: string; quemRealizou: string; observacao: string; categoria: string; tipo: string };

function formatarData(valor?: string | null) {
  if (!valor) return "—";
  const partes = valor.slice(0, 10).split("-");
  return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : valor;
}

export default function DetalhesEquipamentoPage() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const { unidadeAtiva, unidadeCarregada } = useUnidade();
  const [equipamento, setEquipamento] = useState<Equipamento | null>(null);
  const [erro, setErro] = useState("");
  const [limpezas, setLimpezas] = useState<RegistroLimpeza[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [etiqueta, setEtiqueta] = useState<DadosEtiqueta | null>(null);
  const [configuracaoEtiqueta, setConfiguracaoEtiqueta] = useState<ConfiguracaoEtiqueta>(CONFIGURACAO_ETIQUETA_PADRAO);
  const returnTo = search.get("returnTo");
  const voltar = returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/equipamentos";
  const editarUrl = useMemo(() => `/cadastros/equipamentos/${encodeURIComponent(params.id)}/editar?returnTo=${encodeURIComponent(voltar)}`, [params.id, voltar]);

  useEffect(() => {
    if (!unidadeCarregada) return;
    let ativo = true;
    async function carregar() {
      setCarregando(true);
      setErro("");
      try {
        const resposta = await fetch(`/api/equipamentos?unidade=${encodeURIComponent(unidadeAtiva)}`, { cache: "no-store", credentials: "same-origin" });
        const dados = await resposta.json().catch(() => []);
        if (!resposta.ok) throw new Error(dados.erro || "Não foi possível carregar o equipamento.");
        const encontrado = (Array.isArray(dados) ? dados : []).find((item: Equipamento) => item.id === params.id);
        if (!encontrado) throw new Error("Equipamento não encontrado nesta unidade ou sem permissão de acesso.");
        if (ativo) setEquipamento(encontrado);
      } catch (e) {
        if (ativo) setErro(e instanceof Error ? e.message : "Erro ao carregar equipamento.");
      } finally {
        if (ativo) setCarregando(false);
      }
    }
    void carregar();
    return () => { ativo = false; };
  }, [params.id, unidadeAtiva, unidadeCarregada]);

  useEffect(() => {
    let ativo = true;
    fetch("/api/etiquetas/configuracao", { cache: "no-store", credentials: "same-origin" })
      .then(async resposta => {
        if (!resposta.ok) return;
        const dados = await resposta.json();
        if (ativo) setConfiguracaoEtiqueta(normalizarConfiguracaoEtiqueta(dados.configuracao || CONFIGURACAO_ETIQUETA_PADRAO));
      })
      .catch(() => { /* Usa o modelo padrão se a configuração não estiver disponível. */ });
    return () => { ativo = false; };
  }, []);

  useEffect(() => {
    if (!equipamento?.unidadeId) return;
    let ativo = true;
    fetch(`/api/etiquetas?unidade=${encodeURIComponent(equipamento.unidadeId)}`, {
      cache: "no-store",
      credentials: "same-origin",
    })
      .then(async resposta => {
        if (!resposta.ok) return;
        const dados = await resposta.json();
        const encontrada = Array.isArray(dados)
          ? dados.find((item: DadosEtiqueta) => item.id === equipamento.id)
          : null;
        if (ativo && encontrada) setEtiqueta(encontrada);
      })
      .catch(() => { /* A etiqueta não bloqueia a consulta dos dados do equipamento. */ });
    return () => { ativo = false; };
  }, [equipamento?.id, equipamento?.unidadeId]);

  useEffect(() => {
    if (equipamento?.tipo !== "computador") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLimpezas([]);
      return;
    }
    let ativo = true;
    fetch(`/api/historico-equipamentos?equipamentoId=${encodeURIComponent(equipamento.id)}&tipoEquipamento=computador`, { cache: "no-store", credentials: "same-origin" })
      .then(async resposta => {
        if (!resposta.ok) return;
        const dados = await resposta.json();
        if (ativo) setLimpezas((Array.isArray(dados) ? dados : []).filter((item: RegistroLimpeza) => item.tipo === "manutencao" && item.categoria === "limpeza"));
      })
      .catch(() => { /* O histórico detalhado permanece restrito a administradores. */ });
    return () => { ativo = false; };
  }, [equipamento?.id, equipamento?.tipo]);

  const status = equipamento ? normalizarStatusEquipamento(equipamento.status) : "disponivel";
  const campos = equipamento ? [
    ["Patrimônio", equipamento.patrimonio],
    ["Tipo", nomes[equipamento.tipo] || equipamento.tipo],
    ["Fabricante", equipamento.fabricante],
    ["Modelo", equipamento.modelo],
    ["Número de série", equipamento.numeroSerie],
    ["Localização", equipamento.localizacao],
  ].filter(([, valor]) => Boolean(valor)) : [];

  return (
    <main className="min-h-screen bg-gray-100 p-4 sm:p-7 xl:p-9 dark:bg-[#3a3a3f]">
      <div className="mx-auto max-w-5xl space-y-5">
        <header className="equipment-details-header flex min-h-[104px] flex-wrap items-center justify-between gap-4 overflow-visible rounded-xl border border-gray-200 px-5 py-4 dark:border-[#505057] sm:px-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-700 dark:text-teal-300">Inventário · Detalhes</p>
            <h1 className="mt-1 text-3xl font-black tracking-tight text-slate-950 dark:text-white">{equipamento?.patrimonio || "Detalhes do equipamento"}</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{equipamento ? nomes[equipamento.tipo] || equipamento.tipo : "Consulte as informações cadastradas."}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Link href={voltar} className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:bg-[#333338] dark:text-gray-200">Voltar</Link>
            {equipamento && <Link href={editarUrl} className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-lg bg-[#173b5e] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b2545]">Editar equipamento</Link>}
          </div>
        </header>
        {carregando && <section className="rounded-2xl border border-gray-200 bg-white p-8 text-sm text-gray-500 shadow-sm dark:border-[#505057] dark:bg-[#1c2a33]">Carregando detalhes...</section>}
        {erro && <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">{erro}</div>}
        {equipamento && !carregando && (
          <>
            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-[#505057] dark:bg-[#1c2a33] sm:p-7">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">Identificação</h2>
                <span className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-semibold ${statusClasses[status]}`}>{statusNomes[status]}</span>
              </div>
              <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {campos.map(([nome, valor]) => <div key={nome}><dt className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{nome}</dt><dd className="mt-1 break-words text-sm font-medium text-gray-900 dark:text-gray-100">{valor}</dd></div>)}
              </dl>
            </section>
            {equipamento.tipo === "computador" && (
              <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-[#505057] dark:bg-[#1c2a33] sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-gray-900 dark:text-white">Limpeza</h2>
                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Última limpeza: <strong className="text-gray-800 dark:text-gray-200">{equipamento.ultimaLimpeza ? formatarData(equipamento.ultimaLimpeza) : "Nenhuma limpeza registrada"}</strong></p>
                  </div>
                  <Link href={`/cadastros/historico/novo?tipo=manutencao&equipamentoId=${encodeURIComponent(equipamento.id)}`} className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#173b5e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b2545]">Registrar limpeza</Link>
                </div>
                {limpezas.length > 0 && <div className="mt-5 space-y-3 border-t border-gray-200 pt-4 dark:border-[#505057]">
                  <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-200">Histórico de limpezas</h3>
                  {limpezas.map(item => <article key={item.id} className="rounded-xl border border-gray-200 p-3 dark:border-[#505057]">
                    <div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm text-gray-900 dark:text-white">{formatarData(item.data)}</strong>{item.quemRealizou && <span className="text-xs text-gray-500 dark:text-gray-400">Responsável: {item.quemRealizou}</span>}</div>
                    {item.observacao && <p className="mt-2 whitespace-pre-wrap text-sm text-gray-600 dark:text-gray-300">{item.observacao}</p>}
                  </article>)}
                </div>}
              </section>
            )}
            {etiqueta && equipamento && etiqueta.id === equipamento.id && (
              <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-[#505057] dark:bg-[#1c2a33] sm:p-7">
                <div className="mb-5">
                  <h2 className="text-lg font-bold leading-6 text-gray-900 dark:text-white">Etiqueta do equipamento</h2>
                  <p className="mt-1 text-sm leading-5 text-gray-500 dark:text-gray-400">Etiqueta QR Code vinculada permanentemente a este equipamento.</p>
                </div>
                <div className="overflow-hidden rounded-lg border border-gray-200 bg-white p-2 dark:border-[#505057]">
                  <EtiquetaVisual item={etiqueta} configuracao={configuracaoEtiqueta} className="mx-auto w-full max-w-[700px]" />
                </div>
              </section>
            )}
            {Object.keys(equipamento.detalhes || {}).length > 0 && (
              <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-[#505057] dark:bg-[#1c2a33] sm:p-7">
                <h2 className="mb-5 text-lg font-bold text-gray-900 dark:text-white">Informações técnicas</h2>
                <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {Object.entries(equipamento.detalhes).filter(([, valor]) => valor !== null && valor !== "").map(([chave, valor]) => (
                    <div key={chave}><dt className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{chave.replace(/([A-Z])/g, " $1").replace(/^./, letra => letra.toUpperCase())}</dt><dd className="mt-1 break-words text-sm font-medium text-gray-900 dark:text-gray-100">{typeof valor === "object" ? JSON.stringify(valor) : String(valor)}</dd></div>
                  ))}
                </dl>
              </section>
            )}
            {equipamento.observacoes && <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-[#505057] dark:bg-[#1c2a33] sm:p-7"><h2 className="mb-2 text-lg font-bold text-gray-900 dark:text-white">Observações</h2><p className="whitespace-pre-wrap text-sm text-gray-700 dark:text-gray-300">{equipamento.observacoes}</p></section>}
          </>
        )}
      </div>
    </main>
  );
}
