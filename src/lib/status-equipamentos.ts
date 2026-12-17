export const STATUS_EQUIPAMENTOS = [
  { value: "em-uso", label: "Em uso" },
  { value: "disponivel", label: "Disponível" },
  { value: "reserva", label: "Reserva" },
  { value: "para-descarte", label: "Para descarte" },
] as const;

export type StatusEquipamento = (typeof STATUS_EQUIPAMENTOS)[number]["value"];
