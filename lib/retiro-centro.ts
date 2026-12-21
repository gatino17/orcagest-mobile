export type GpsRetiro = { puntos: { lat: string; lng: string }[]; origen: string; fecha: string };
type Registro = { centro_id?: number; puntos_gps?: string; fecha_ingreso?: string; created_at?: string;
  id_permiso_trabajo?: number; id_mantencion_terreno?: number };

export function seleccionarGpsRetiro(centroId: number, instalaciones: Registro[], mantenciones: Registro[]): GpsRetiro {
  const candidatos = [
    ...instalaciones.map((r) => ({ ...r, origen: 'Instalacion' })),
    ...mantenciones.map((r) => ({ ...r, origen: 'Mantencion' })),
  ].filter((r) => Number(r.centro_id) === centroId).map((r) => ({ ...r,
    puntos: String(r.puntos_gps || '').split('|').map((p) => {
      const [lat = '', lng = ''] = p.split(',');
      return { lat: lat.trim(), lng: lng.trim() };
    }).filter((p) => p.lat && p.lng),
  })).filter((r) => r.puntos.length).sort((a, b) =>
    String(b.fecha_ingreso || '').localeCompare(String(a.fecha_ingreso || '')) ||
    String(b.created_at || '').localeCompare(String(a.created_at || '')) ||
    Number(b.id_mantencion_terreno || b.id_permiso_trabajo || 0) - Number(a.id_mantencion_terreno || a.id_permiso_trabajo || 0));
  const ultimo = candidatos[0];
  return { puntos: ultimo?.puntos || [], origen: ultimo?.origen || '', fecha: ultimo?.fecha_ingreso || '' };
}

export const fechaSalidaRetiroPendiente = (contexto: string, fecha: string) => contexto === 'retiro' && !fecha.trim();

export const validarFechaSalidaRetiro = (contexto: string, ingreso: string, salida: string) =>
  contexto === 'retiro' && salida && ingreso && salida < ingreso
    ? 'La fecha de salida no puede ser anterior a la fecha de ingreso.' : '';
