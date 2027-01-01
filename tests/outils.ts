/** Les espaces insécables d'`Intl`, en espaces simples : un test se lit. */
export const lisible = (texte: string | null | undefined) => texte?.replace(/[\u00a0\u202f]/g, ' ')
