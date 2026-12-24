/** Majuscules, sans espace, un seul type de tiret : ce qu'un clavier de téléphone peut ajouter. */
export const codePropre = (saisie: string) =>
  saisie
    .toUpperCase()
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s+/g, '')

/** Une carte cadeau se reconnaît à sa forme, avec ou sans tirets. */
export const estCarteCadeau = (saisie: string) => {
  const code = codePropre(saisie)
  return code.startsWith('LF-') || /^LF[A-HJ-NP-Z2-9]{12}$/.test(code)
}
