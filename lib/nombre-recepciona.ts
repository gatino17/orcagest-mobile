export function filtrarNombreRecepciona(valor: string): string {
  return valor.normalize('NFC').replace(/[^\p{L}\p{M} ]/gu, '');
}

export function validarNombreRecepciona(valor: string): string {
  return valor.normalize('NFC') === filtrarNombreRecepciona(valor)
    ? ''
    : 'El nombre de quien recepciona solo admite letras y espacios, sin numeros.';
}
