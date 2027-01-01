import JsonLd from '@/components/seo/JsonLd'
import { AchatCarteCadeau } from '@/components/carte-cadeau/AchatCarteCadeau'
import { VenteFermee } from '@/components/carte-cadeau/VenteFermee'
import { lireCodesEnLigne } from '@/lib/codes.server'
import { pageMetadata } from '@/lib/seo'
import { breadcrumb } from '@/lib/structured-data'

const fiche = pageMetadata({
  title: 'Carte cadeau batch cooking à domicile',
  description:
    'Offrez une session de batch cooking à domicile, de 30 à 300 €. Carte cadeau envoyée par e-mail avec un PDF à imprimer, valable 6 mois.',
  path: '/carte-cadeau',
})

/** Vente éteinte dans la console : la page reste pour qui a gardé le lien, hors des moteurs. */
export async function generateMetadata() {
  const enVente = (await lireCodesEnLigne())?.giftCards
  return enVente ? fiche : { ...fiche, robots: { index: false, follow: true } }
}

/** Le retour de Stripe se lit dans l'adresse (`?carte=payee`), ici pour que la page soit servie entière. */
export default async function CarteCadeauPage({
  searchParams,
}: {
  searchParams: Promise<{ carte?: string | string[]; session_id?: string | string[] }>
}) {
  const [{ carte, session_id }, codes] = await Promise.all([searchParams, lireCodesEnLigne()])
  // Une carte payée juste avant la fermeture a toujours sa confirmation.
  if (!codes?.giftCards && !session_id) return <VenteFermee />
  return (
    <>
      <JsonLd
        data={breadcrumb([
          { name: 'Accueil', path: '/' },
          { name: 'Carte cadeau', path: '/carte-cadeau' },
        ])}
      />
      <AchatCarteCadeau retour={String(carte ?? '')} sessionId={session_id ? String(session_id) : null} />
    </>
  )
}
