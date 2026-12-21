import { useEffect, useState } from 'react';
import { fetchMantencionesTerreno, fetchPermisosTrabajo } from '@/lib/api';
import { readCachedValue, writeCachedValue } from '@/lib/cache-store';
import { GpsRetiro, seleccionarGpsRetiro } from '@/lib/retiro-centro';

const vacio: GpsRetiro = { puntos: [], origen: '', fecha: '' };
type Estado = { clave: string; gps: GpsRetiro; cargando: boolean; aviso: string };

export default function useRetiroGps(centroId: number | null, activo: boolean, userId: string | number | null) {
  const clave = `retiro_gps_v1_${userId || 'anon'}_${centroId || 0}`;
  const [estado, setEstado] = useState<Estado>({ clave: '', gps: vacio, cargando: false, aviso: '' });
  useEffect(() => {
    if (!activo || !centroId) return;
    let vigente = true;
    const cargar = async () => {
      setEstado({ clave, gps: vacio, cargando: true, aviso: '' });
      const cache = await readCachedValue<GpsRetiro | null>(clave, null);
      if (!vigente) return;
      const guardado = cache.value && Array.isArray(cache.value.puntos) ? cache.value : null;
      if (guardado) setEstado({ clave, gps: guardado, cargando: true, aviso: '' });
      try {
        // Centre history is independent of the report list's date and technician filters.
        const [instalaciones, mantenciones] = await Promise.all([
          fetchPermisosTrabajo({ centro_id: centroId }), fetchMantencionesTerreno({ centro_id: centroId }),
        ]);
        if (!Array.isArray(instalaciones) || !Array.isArray(mantenciones)) throw new Error('Historial invalido');
        if (!vigente) return;
        const gps = seleccionarGpsRetiro(centroId, instalaciones, mantenciones);
        setEstado({ clave, gps, cargando: false, aviso: '' });
        await writeCachedValue(clave, gps);
      } catch {
        if (vigente) setEstado({ clave, gps: guardado || vacio, cargando: false,
          aviso: guardado ? 'GPS guardado en este dispositivo; no se pudo actualizar.' : 'No se pudo consultar el GPS del centro.' });
      }
    };
    cargar();
    return () => { vigente = false; };
  }, [centroId, activo, clave]);
  return estado.clave === clave ? estado : { clave, gps: vacio, cargando: activo, aviso: '' };
}
