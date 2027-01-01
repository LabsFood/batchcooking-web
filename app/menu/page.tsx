import { pageMetadata } from '@/lib/seo'
import MenuClient from './MenuClient'
import JsonLd from '@/components/seo/JsonLd'
import { breadcrumb } from '@/lib/structured-data'
import { lireCartes } from '@/lib/menu/cartes.server'

export const metadata = pageMetadata({
  title: 'Menus et batch cookers près de chez vous',
  description:
    "Choisissez votre batch cooker et vos plats de la semaine. Filtrez par date, région ou régime. Batch cooking à domicile, 50 % de crédit d'impôt.",
  path: '/menu',
})

/* Le HTML porte les batch cookers de la semaine ; relu toutes les cinq minutes. */
export const revalidate = 300

export default async function MenuPage() {
  const cartes = await lireCartes()
  return (
    <>
      <JsonLd
        data={breadcrumb([
          { name: 'Accueil', path: '/' },
          { name: 'Menus', path: '/menu' },
        ])}
      />
      <MenuClient cartes={cartes} />
    </>
  )
}
