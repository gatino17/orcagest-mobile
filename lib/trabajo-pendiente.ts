export const TRABAJO_PENDIENTE_MAX = 5000;

export function datosTrabajoPendiente(habilitado: boolean, detalle: string) {
  return { trabajo_pendiente: habilitado ? detalle.trim() || null : null };
}

export function validarTrabajoPendiente(habilitado: boolean, detalle: string): string {
  if (!habilitado) return '';
  if (!detalle.trim()) return 'Describe el trabajo pendiente o quita la opcion si no falta nada.';
  if (detalle.trim().length > TRABAJO_PENDIENTE_MAX) return 'El trabajo pendiente admite hasta 5000 caracteres.';
  return '';
}
