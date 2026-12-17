export const STATUS_EQUIPAMENTOS = [
  { value: "em-uso", label: "Em uso" },
  { value: "disponivel", label: "Disponível" },
  { value: "reserva", label: "Reserva" },
  { value: "para-descarte", label: "Para descarte" },
] as const;

export type StatusEquipamento = (typeof STATUS_EQUIPAMENTOS)[number]["value"];

/** Normaliza valores legados para o vocabulário único de status da aplicação. */
export function normalizarStatusEquipamento(valor: unknown): StatusEquipamento {
  const status = String(valor ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[\s_]+/g, "-");

  if (["em-uso", "uso", "ok"].includes(status)) return "em-uso";
  if (["reserva", "reservado", "reservada", "atencao", "em-reparo", "reparo", "em-manutencao", "manutencao"].includes(status)) return "reserva";
  if (["para-descarte", "inativo", "retirada-de-pecas"].includes(status)) return "para-descarte";
  return "disponivel";
}

/** Classe visual compartilhada por todas as listas de equipamentos. */
export function classeStatusEquipamento(valor: unknown): string {
  const status = normalizarStatusEquipamento(valor);
  return `status-badge status-badge--${status}`;
}
