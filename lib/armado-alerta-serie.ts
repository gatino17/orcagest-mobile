type ConflictoSerie = {
  tipo?: string;
  entregado_bodega?: boolean | null;
  departamento_revision?: string | null;
  motivo_bloqueo?: string;
  reserva?: { centro?: string; etiqueta?: string };
  equipo?: { centro_nombre?: string; nombre?: string };
};

export function alertaConflictoSerie(serie: string, conflicto?: ConflictoSerie | null) {
  if (conflicto?.tipo === 'equipo_reservado') {
    const centro = conflicto.reserva?.centro || conflicto.equipo?.centro_nombre;
    const trabajo = conflicto.reserva?.etiqueta?.replace(/\s*\/\s*/g, ' - ');
    const destino = [centro, trabajo].filter(Boolean).join(' - ');
    const areas: Record<string, string> = { energia: 'Energia', pc: 'PC', camaras: 'Camaras' };
    const area = areas[String(conflicto.departamento_revision || '').toLowerCase()];
    let ubicacion = 'No esta disponible para asignacion desde bodega. Confirma su entrega y reserva con el responsable.';
    if (conflicto.entregado_bodega === false) {
      ubicacion = `Aun permanece en el departamento de revision${area ? ` de ${area}` : ''}. Falta registrar su entrega a bodega.`;
    } else if (conflicto.entregado_bodega === true) {
      ubicacion = 'Ya fue entregado a bodega, pero sigue reservado para ese trabajo.';
    }
    return {
      titulo: 'Equipo reservado',
      mensaje: `La serie ${serie} esta reservada${destino ? ` para ${destino}` : ' para un trabajo'}.\n\n${ubicacion}\n\n${conflicto.motivo_bloqueo || 'No se puede registrar en este armado con la entrega o asignacion actual.'}`,
    };
  }
  const centro = conflicto?.equipo?.centro_nombre || 'otro centro';
  const equipo = conflicto?.equipo?.nombre || 'equipo';
  return {
    titulo: 'Serie ya registrada',
    mensaje: `La serie ${serie} ya esta registrada en ${centro} (${equipo}).\n\nNo se puede asignar en este armado. Solicita el cambio al responsable.`,
  };
}
