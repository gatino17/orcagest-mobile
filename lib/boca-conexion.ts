export const BOCA_NUMERO_MAX = 20;
export const BOCA_NOMBRE_MAX = 150;

export function datosBocaConexion(numero: string, nombre: string) {
  return { boca_conexion_numero: numero.trim() || null, boca_conexion_nombre: nombre.trim() || null };
}

export function validarBocaConexion(numero: string, nombre: string): string {
  const datos = datosBocaConexion(numero, nombre);
  if (datos.boca_conexion_numero && !/^[0-9]{1,20}$/.test(datos.boca_conexion_numero)) {
    return 'El numero de boca de conexion debe contener hasta 20 digitos.';
  }
  if ((datos.boca_conexion_nombre || '').length > BOCA_NOMBRE_MAX) {
    return 'El nombre de boca de conexion admite hasta 150 caracteres.';
  }
  if (!!datos.boca_conexion_numero !== !!datos.boca_conexion_nombre) {
    return 'Completa el numero de boca de conexion y el nombre del router o switch.';
  }
  return '';
}
