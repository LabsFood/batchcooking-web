import Link from 'next/link'
import JsonLd from '@/components/seo/JsonLd'
import Bandeau from '@/components/villes/Bandeau'
import CarteVille from '@/components/villes/CarteVille'
import { pageMetadata } from '@/lib/seo'
import { breadcrumb } from '@/lib/structured-data'
import { villesOuvertes } from '@/lib/villes'
import { lireVilles } from '@/lib/villes.server'

/* Une ville y entre avec son premier batch cooker, sans déploiement. */
export const revalidate = 300

export const metadata = pageMetadata({
  title: 'Nos villes : batch cooking à domicile près de vous',
  description:
    'Les villes où nos batch cookers se déplacent, et les communes desservies autour. Choisissez la vôtre et découvrez qui peut venir chez vous.',
  path: '/nos-villes',
})

export default async function NosVillesPage() {
  const { pages, connu } = await lireVilles()
  const villes = villesOuvertes(pages)
  return (
    <div className="page-transition min-h-screen bg-cream pb-32 pt-24">
      <JsonLd
        data={breadcrumb([
          { name: 'Accueil', path: '/' },
          { name: 'Nos villes', path: '/nos-villes' },
        ])}
      />
      <Bandeau
        titre="Nos villes"
        texte="Choisissez la vôtre : vous verrez les batch cookers qui se déplacent chez vous, et les communes qu’ils desservent autour."
      />
      <div className="container-xl py-12 lg:py-14">
        <h2 className="sr-only">Toutes nos villes</h2>
        <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {villes.map((ville) => (
            <li key={ville.slug}>
              <CarteVille ville={ville} connu={connu} />
            </li>
          ))}
          <li>
            <VilleAbsente />
          </li>
        </ul>
      </div>
    </div>
  )
}

function VilleAbsente() {
  return (
    <div className="flex h-full flex-col justify-center rounded-2xl bg-navy p-8 text-white">
      <h3 className="font-display text-2xl font-bold leading-tight text-white [text-wrap:balance]">
        Votre ville n’est pas encore là ?
      </h3>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-white/75">
        Dites-nous où vous habitez et ce qu’il vous faut : nous cherchons un batch cooker près de
        chez vous.
      </p>
      <Link href="/espace-client/personnalisation" className="btn btn-amber mt-6 self-start">
        Faire une demande
      </Link>
      <Link
        href="/devenir-chef"
        className="hit mt-4 self-start text-sm font-semibold text-white underline underline-offset-4"
      >
        Devenir batch cooker dans ma ville
      </Link>
    </div>
  )
}
