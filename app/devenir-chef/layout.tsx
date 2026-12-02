import type { ReactNode } from 'react'
import { pageMetadata } from '@/lib/seo'
import JsonLd from '@/components/seo/JsonLd'
import { breadcrumb } from '@/lib/structured-data'

// `page.tsx` est un composant client (formulaire de candidature) : les metadata
// ne peuvent pas y être exportées, elles vivent donc dans ce layout.
export const metadata = pageMetadata({
  title: "Batch cookers : rejoignez Lab's Food et trouvez des clients",
  description:
    "Rejoignez la plateforme Lab's Food : des clients près de chez vous, vos tarifs, vos recettes, la facturation et l'avance immédiate gérées pour vous.",
  path: '/devenir-chef',
  image: {
    url: '/og-devenir-chef.png',
    width: 1200,
    height: 630,
    alt: "Devenir batch cooker chez Lab's Food",
  },
})

export default function DevenirChefLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <JsonLd
        data={breadcrumb([
          { name: 'Accueil', path: '/' },
          { name: 'Nous rejoindre', path: '/devenir-chef' },
        ])}
      />
      {children}
    </>
  )
}
