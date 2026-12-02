import { pageMetadata } from '@/lib/seo'
import MenuClient from './MenuClient'
import JsonLd from '@/components/seo/JsonLd'
import { breadcrumb } from '@/lib/structured-data'

export const metadata = pageMetadata({
  title: 'Menus et batch cookers près de chez vous',
  description:
    "Choisissez votre batch cooker et vos plats de la semaine. Filtrez par date, région ou régime. Batch cooking à domicile, 50 % de crédit d'impôt.",
  path: '/menu',
})

export default function MenuPage() {
  return (
    <>
      <JsonLd
        data={breadcrumb([
          { name: 'Accueil', path: '/' },
          { name: 'Menus', path: '/menu' },
        ])}
      />
      <MenuClient />
    </>
  )
}
