import JsonLd from '@/components/seo/JsonLd'
import { AchatCarteCadeau } from '@/components/carte-cadeau/AchatCarteCadeau'
import { pageMetadata } from '@/lib/seo'
import { breadcrumb } from '@/lib/structured-data'

export const metadata = pageMetadata({
  title: 'Carte cadeau batch cooking à domicile',
  description:
    'Offrez une session de batch cooking à domicile, de 30 à 300 €. Carte cadeau envoyée par e-mail avec un PDF à imprimer, valable 6 mois.',
  path: '/carte-cadeau',
})

/** Le retour de Stripe se lit dans l'adresse (`?carte=payee`), ici pour que la page soit servie entière. */
export default async function CarteCadeauPage({
  searchParams,
}: {
  searchParams: Promise<{ carte?: string | string[]; session_id?: string | string[] }>
}) {
  const { carte, session_id } = await searchParams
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
