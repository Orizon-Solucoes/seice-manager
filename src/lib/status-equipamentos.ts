export const STATUS_EQUIPAMENTOS = [
  { value: "em-uso", label: "Em uso" },
  { value: "disponivel", label: "Disponível" },
  { value: "reserva", label: "Reserva" },
  { value: "para-descarte", label: "Para descarte" },
] as const;

export type StatusEquipamento = (typeof STATUS_EQUIPAMENTOS)[number]["value"];

/**
 * Converte valores antigos para o padrão atual apenas na leitura da aplicação.
 * A migração persistente dos registros existentes deve ser executada separadamente.
 */
export function normalizarStatusEquipamento(valor: unknown): StatusEquipamento {
  const status = String(valor ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[\s_]+/g, "-");

  if (["em-uso", "uso", "ok"].includes(status)) return "em-uso";
  if (["reserva", "reservado", "reservada", "atencao", "em-reparo", "reparo", "em-manutencao", "manutencao"].includes(status)) return "reserva";
  if (["para-descarte", "inativo", "retirada-de-pecas"].includes(status)) return "para-descarte";
  return "disponivel";
}
