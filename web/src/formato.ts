const formatoPesos = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
});

export function formatearPesos(monto: number): string {
  return formatoPesos.format(monto);
}

const formatoFecha = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function formatearFecha(iso: string): string {
  return formatoFecha.format(new Date(iso));
}

const NOMBRES_MES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/** «2026-04» → «abril 2026». */
export function formatearMes(mes: string): string {
  const [anio, numero] = mes.split('-');
  const nombre = NOMBRES_MES[Number(numero) - 1];
  return nombre === undefined || anio === undefined ? mes : `${nombre} ${anio}`;
}
