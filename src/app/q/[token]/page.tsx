"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

type Dados = {
  unidade: string; patrimonio: string; tipo: string; fabricante: string;
  modelo: string; numeroSerie: string; mac: string; setor: string;
  bloco: string; status: string; observacoes: string;
};

export default function ConsultaQrPage() {
  const params = useParams<{ token: string }>();
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    let ativo = true;
    fetch(`/api/etiquetas/${encodeURIComponent(params.token)}`, { cache: "no-store" })
      .then(async resposta => {
        const json = await resposta.json();
        if (resposta.status === 401) {
          const retorno = `/q/${encodeURIComponent(params.token)}`;
          window.location.replace(`/login?returnTo=${encodeURIComponent(retorno)}`);
          return null;
        }
        if (!resposta.ok) throw new Error(json.erro || "Equipamento não encontrado.");
        return json as Dados;
      })
      .then(json => { if (ativo && json) setDados(json); })
      .catch(e => { if (ativo) setErro(e instanceof Error ? e.message : "Falha ao consultar QR Code."); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [params.token]);

  return (
    <main className="min-h-screen bg-gray-100 p-5 dark:bg-[#171916]">
      <section className="mx-auto mt-8 max-w-2xl rounded-2xl border bg-white p-6 shadow-sm dark:border-[#3b4038] dark:bg-[#22251f] sm:p-8">
        <p className="text-xs font-bold uppercase tracking-widest text-[#956515]">SEICE Manager · Patrimônio</p>
        <h1 className="mt-2 text-2xl font-black">Consulta de equipamento</h1>
        {carregando ? <p className="mt-6 text-sm text-gray-500">Verificando acesso...</p> : erro ? <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-800">{erro}</p> : dados && <>
          <div className="mt-6 rounded-xl border p-4 dark:border-[#3b4038]">
            <p className="text-xs font-semibold uppercase text-gray-500">Unidade {dados.unidade}</p>
            <h2 className="mt-1 text-xl font-bold">{[dados.tipo, dados.fabricante, dados.modelo].filter(Boolean).join(" · ")}</h2>
            <p className="mt-3 text-sm"><b>Patrimônio:</b> {dados.patrimonio || "Não informado"}</p>
            <p className="mt-2 text-sm"><b>Setor:</b> {dados.setor || "Não informado"}</p>
            {dados.bloco && <p className="mt-2 text-sm"><b>Bloco:</b> {dados.bloco}</p>}
            {dados.mac && <p className="mt-2 text-sm"><b>MAC:</b> {dados.mac}</p>}
            {dados.numeroSerie && <p className="mt-2 text-sm"><b>Número de série:</b> {dados.numeroSerie}</p>}
            <p className="mt-2 text-sm"><b>Status:</b> {dados.status}</p>
            {dados.observacoes && <p className="mt-3 whitespace-pre-wrap text-sm"><b>Observações:</b> {dados.observacoes}</p>}
          </div>
        </>}
      </section>
    </main>
  );
}
