"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type UnidadeId = "CE" | "JP";

export type UsuarioResumo = {
  id: string;
  nome: string;
  usuario: string;
  perfil: string;
  unidade_id: string | null;
  administradorGeral?: boolean;
};

type UnidadeContexto = {
  unidadeAtiva: UnidadeId;
  setUnidadeAtiva: (unidade: UnidadeId) => void;
  administradorGeral: boolean;
  podeAlternarUnidade: boolean;
  unidadeCarregada: boolean;
  usuario: UsuarioResumo;
};

const CHAVE_UNIDADE = "chromebook-manager-unidade-ativa";
const UnidadeContext = createContext<UnidadeContexto | null>(null);

function unidadeValida(valor: unknown): valor is UnidadeId {
  return valor === "CE" || valor === "JP";
}

export function UnidadeProvider({
  children,
  usuarioInicial,
}: {
  children: React.ReactNode;
  usuarioInicial: UsuarioResumo;
}) {
  const geral =
    usuarioInicial.perfil === "admin" ||
    usuarioInicial.administradorGeral === true;
  const podeAlternar = geral || usuarioInicial.unidade_id === "AMBOS";
  const unidadeDoUsuario: UnidadeId = unidadeValida(usuarioInicial.unidade_id)
    ? usuarioInicial.unidade_id
    : "CE";

  const [unidadeAtiva, definirUnidade] = useState<UnidadeId>(unidadeDoUsuario);
  const [unidadeCarregada, setUnidadeCarregada] = useState(!podeAlternar);

  useEffect(() => {
    if (!podeAlternar) return;
    try {
      const salva = window.localStorage.getItem(CHAVE_UNIDADE);
      if (unidadeValida(salva)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        definirUnidade(salva);
      }
    } catch {
      // A seleção padrão continua disponível sem persistência local.
    } finally {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUnidadeCarregada(true);
    }
  }, [podeAlternar]);

  const setUnidadeAtiva = useCallback((unidade: UnidadeId) => {
    if (!unidadeValida(unidade) || !podeAlternar) return;
    definirUnidade(unidade);
    try {
      window.localStorage.setItem(CHAVE_UNIDADE, unidade);
    } catch {
      // A seleção permanece ativa até a página ser fechada.
    }
  }, [podeAlternar]);

  return (
    <UnidadeContext.Provider value={{
      unidadeAtiva,
      setUnidadeAtiva,
      administradorGeral: geral,
      podeAlternarUnidade: podeAlternar,
      unidadeCarregada,
      usuario: usuarioInicial,
    }}>
      {children}
    </UnidadeContext.Provider>
  );
}

export function useUnidade() {
  const contexto = useContext(UnidadeContext);
  if (!contexto) {
    throw new Error("useUnidade precisa ser usado dentro de UnidadeProvider.");
  }
  return contexto;
}
