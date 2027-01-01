import Link from 'next/link'

/** La page d'achat quand la vente est éteinte dans la console (maquette validée le 30/12). */
export function VenteFermee() {
  return (
    <div className="min-h-screen bg-cream">
      <div className="container-xl pb-40 pt-28 lg:pt-32">
        <h1 className="font-display text-[32px] font-bold leading-tight text-navy lg:text-[42px]">
          Les cartes cadeaux ne sont pas en vente
        </h1>
        <p className="mt-3 max-w-2xl text-base text-ink-mid">
          Une carte déjà reçue reste utilisable : son code se saisit au moment de réserver.
        </p>
        <Link href="/menu" className="btn btn-primary mt-7">
          Voir les menus de la semaine
        </Link>
      </div>
    </div>
  )
}
