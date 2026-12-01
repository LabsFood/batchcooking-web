import { plie } from '@/lib/chef/plats-filtre'

/* ─────────────────────────────────────────────────────────────────────────────
   Le mot cherché, surligné dans le texte affiché. La comparaison ignore accents
   et casse, comme la recherche ; le texte rendu reste celui d'origine. Seule la
   première occurrence est marquée : c'est elle qui dit pourquoi la ligne est là.
   ───────────────────────────────────────────────────────────────────────────── */

export function Surligne({ texte, recherche }: { texte: string; recherche: string }) {
  const cherche = plie(recherche)
  if (!cherche) return <>{texte}</>
  // `plie` garde les positions tant qu'il n'y a ni œ/æ ni espaces doublés : sinon, pas de marque.
  const plieTexte = plie(texte)
  const debut = plieTexte.indexOf(cherche)
  if (debut < 0 || plieTexte.length !== texte.length) return <>{texte}</>
  const fin = debut + cherche.length
  return (
    <>
      {texte.slice(0, debut)}
      <mark className="rounded-[3px] bg-amber-soft px-px text-navy">{texte.slice(debut, fin)}</mark>
      {texte.slice(fin)}
    </>
  )
}
