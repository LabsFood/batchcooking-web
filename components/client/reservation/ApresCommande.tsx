/**
 * Ce qui se passe après « Commander », en frise sous le récapitulatif. Les
 * délais sont ceux des CGV V1 : 48 h pour accepter, 14 jours de rétractation,
 * paiement après la session, annulation gratuite jusqu'à 48 h avant.
 */
export function ApresCommande({ chefName }: { chefName: string | null }) {
  const qui = chefName ?? 'Votre batch cooker'
  const etapes = [
    { quand: 'Aujourd’hui', quoi: 'vous enregistrez votre carte. Rien n’est prélevé.' },
    {
      quand: 'Sous 48 heures',
      quoi: `${qui} accepte votre demande. Sans réponse ou en cas de refus, elle est annulée sans frais.`,
    },
    {
      quand: '14 jours',
      quoi: 'pour vous rétracter après son acceptation, depuis « Mes sessions ».',
    },
    {
      quand: 'Après la session',
      quoi: 'le paiement, avec le moyen choisi. Annulation gratuite jusqu’à 48 heures avant.',
      fin: true,
    },
  ]

  return (
    <section className="card-shell rounded-2xl p-5">
      <h3 className="font-display text-base font-bold text-navy">Après votre commande</h3>
      <ol className="mt-3">
        {etapes.map((e, i) => (
          <li key={e.quand} className="relative grid grid-cols-[1.25rem_1fr] gap-x-2.5 pb-3 last:pb-0">
            {/* Le fil de la frise relie les points, sauf après le dernier. */}
            {i < etapes.length - 1 && (
              <span aria-hidden className="absolute bottom-0 left-[9px] top-4 w-px bg-[rgba(31,42,55,0.12)]" />
            )}
            <span
              aria-hidden
              className={`relative mt-1.5 h-2.5 w-2.5 justify-self-center rounded-full ${e.fin ? 'bg-mint-ink' : 'bg-amber'}`}
            />
            <p className="text-xs leading-relaxed text-ink-mid">
              <strong className="font-semibold text-navy">{e.quand}</strong> : {e.quoi}
            </p>
          </li>
        ))}
      </ol>
    </section>
  )
}
