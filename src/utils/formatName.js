/**
 * Capitaliza la primera letra de cada palabra en un nombre completo.
 * Conserva espacios simples al escribir en tiempo real.
 */
export const formatFullName = (name = '') =>
  name
    .split(' ')
    .map((word) =>
      word ? word.charAt(0).toLocaleUpperCase() + word.slice(1).toLocaleLowerCase() : ''
    )
    .join(' ');
