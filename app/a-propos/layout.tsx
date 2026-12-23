import type { ReactNode } from 'react'
import { pageMetadata } from '@/lib/seo'
import JsonLd from '@/components/seo/JsonLd'
import { breadcrumb, founderGraph } from '@/lib/structured-data'

// `page.tsx` est un composant client (Framer Motion) : les metadata ne peuvent
// pas y être exportées, elles vivent donc dans ce layout.
export const metadata = pageMetadata({
  title: "Notre histoire : d'ingénieure à batch cooker",
  description:
    "Comment Ivy, ingénieure, a créé Lab's Food : un réseau de batch cookers qui cuisinent vos repas de la semaine chez vous. Nos engagements.",
  path: '/a-propos',
})

export default function AProposLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <JsonLd data={founderGraph()} />
      <JsonLd
        data={breadcrumb([
          { name: 'Accueil', path: '/' },
          { name: 'À propos', path: '/a-propos' },
        ])}
      />
      {children}
    </>
  )
}
