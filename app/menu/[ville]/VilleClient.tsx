'use client'

import Link from 'next/link'
import { ArrowRight, CalendarDays, ChefHat, ChevronRight, MapPin, SlidersHorizontal } from 'lucide-react'
import { MenuCard, MenusError, MenusLoading, useMenuFilters } from '@/components/menu/ChefMenuBrowser'
import { useDiets } from '@/lib/api/referentials'
import { vitrinePath, type Ville } from '@/lib/villes'

/* ─────────────────────────────────────────────────────────────────────────────
   Une page ville : `/menu/batch-cooker-a-montpellier`.

   Pas une copie de `/menu` avec la région pré-cochée (refusé le 02/12 : le
   filtre faisait doublon). Une page à part, qui répond à « batch cooker à
   Montpellier » : qui vient, à partir de combien, où, et comment ça se passe.
   Les filtres restent sur `/menu`, à un lien d'ici.
   ───────────────────────────────────────────────────────────────────────────── */

const euros = (c: number) =>
  (c / 100).toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 0 }) + ' €'

/** Les autres villes citées en bas de page ; les suivantes sont sur « Nos villes ». */
const VILLES_CITEES = 5

export default function VilleClient({
  ville,
  batchCookers,
  ailleurs,
}: {
  ville: Ville
  /** Ses batch cookers, lus côté serveur : leurs liens sont dans le HTML. */
  batchCookers: { nom: string; href: string }[]
  /** Les autres villes où quelqu'un intervient. */
  ailleurs: { slug: string; a: string }[]
}) {
  const filters = useMenuFilters(ville.slug)
  const diets = useDiets([])
  const dietLabel = (code: string) => diets.find((d) => d.code === code)?.label ?? code
  const cartes = filters.menus
  const prix = cartes
    .map((c) => c.afterTaxCreditCents)
    .filter((c): c is number => c != null)
  const aPartir = prix.length > 0 ? Math.min(...prix) : null

  const faits = [
    { Icon: ChefHat, label: 'Batch cookers', value: filters.isPending ? String(batchCookers.length || '…') : String(cartes.length) },
    ...(aPartir != null && !ville.carteSeulement
      ? [{ Icon: CalendarDays, label: 'À partir de', value: `${euros(aPartir)} après crédit d’impôt` }]
      : []),
    { Icon: MapPin, label: 'Secteur', value: ville.secteurs },
  ]

  return (
    <div className="page-transition min-h-screen bg-cream pt-24">
      <section className="relative overflow-hidden bg-navy py-12 text-white lg:py-16">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(110% 90% at 90% 0%, rgba(243,156,18,0.18) 0%, rgba(44,62,80,0) 55%), linear-gradient(105deg, #1F2D3D 0%, #2C3E50 100%)',
          }}
        />
        <div className="container-xl relative">
          <nav aria-label="Fil d’Ariane" className="mb-6 flex flex-wrap items-center gap-1 text-xs text-white/65">
            <Link href="/menu" className="hover:text-white">Menus</Link>
            <ChevronRight className="h-3 w-3" aria-hidden />
            <span aria-current="page" className="text-white/90">{ville.nom}</span>
          </nav>
          <h1
            className="max-w-3xl font-display font-bold leading-[1.05] text-white [text-wrap:balance]"
            style={{ fontSize: 'clamp(2.1rem, 4.6vw, 3.5rem)', letterSpacing: '-0.02em' }}
          >
            Batch cooker {ville.a}
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-white/75 [text-wrap:pretty]">
            {ville.intro}
          </p>
          {ville.note && <p className="mt-3 max-w-2xl text-sm text-white/70">{ville.note}</p>}

          {/* Trois faits, ceux qu'on cherche en arrivant d'une recherche locale. */}
          <dl className="mt-8 grid max-w-3xl grid-cols-1 gap-3 sm:grid-cols-3">
            {faits.map(({ Icon, label, value }) => (
              <div key={label} className="rounded-2xl bg-white/[0.06] px-4 py-3">
                <dt className="flex items-center gap-1.5 text-xs text-white/60">
                  <Icon className="h-3.5 w-3.5 text-amber" aria-hidden /> {label}
                </dt>
                <dd className="mt-1 font-semibold text-white">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="py-12 lg:py-14">
        <div className="container-xl">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-2xl font-bold leading-tight text-navy">
              Les batch cookers {ville.a}
            </h2>
            {/* Les filtres (dates, régimes, courses) vivent sur /menu : un lien,
                pas une seconde barre de filtres. */}
            <Link
              href="/menu"
              className="hit inline-flex items-center gap-1.5 text-sm font-semibold text-navy underline-offset-4 hover:underline"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden />
              Filtrer par date ou par régime
            </Link>
          </div>

          {filters.isPending ? (
            <EnAttendant batchCookers={batchCookers} />
          ) : filters.isLoadingError ? (
            <MenusError onRetry={filters.refetch} />
          ) : cartes.length === 0 ? (
            <p className="rounded-2xl bg-paper px-5 py-8 text-center text-ink-mid">
              Aucun batch cooker n’a de créneau libre {ville.a} cette semaine.{' '}
              <Link href="/espace-client/personnalisation" className="font-semibold text-navy underline">
                Faites une demande sur-mesure
              </Link>
              , nous vous répondons.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {cartes.map((menu, i) => (
                <MenuCard
                  key={menu.chef.id}
                  menu={menu}
                  index={i}
                  href={vitrinePath(menu.chef)}
                  onOpen={() => {}}
                  customOrder
                  dietLabel={dietLabel}
                  semaine={filters.semaine}
                />
              ))}
            </div>
          )}

          {/* Les autres villes : on passe de l'une à l'autre. */}
          <nav aria-label="Nos autres villes" className="mt-14 border-t border-[var(--line)] pt-8">
            <p className="mb-3 text-sm font-semibold text-navy">Nos batch cookers ailleurs</p>
            <ul className="flex flex-wrap gap-2">
              {ailleurs.slice(0, VILLES_CITEES).map((v) => (
                <li key={v.slug}>
                  <Link
                    href={`/menu/${v.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-strong)] bg-paper px-4 py-2 text-sm font-semibold text-navy hover:border-navy"
                  >
                    Batch cooker {v.a}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              href="/nos-villes"
              className="hit mt-4 inline-block text-sm font-semibold text-navy underline underline-offset-4"
            >
              Voir toutes nos villes
            </Link>
          </nav>
        </div>
      </section>
    </div>
  )
}

/**
 * Le temps que les cartes arrivent : le squelette, avec le nom et le lien de
 * chaque batch cooker. C'est aussi ce que lit un moteur, qui ne trouvait aucun
 * lien vers les vitrines dans le HTML servi (28/12).
 */
function EnAttendant({ batchCookers }: { batchCookers: { nom: string; href: string }[] }) {
  if (batchCookers.length === 0) return <MenusLoading />
  return (
    <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
      {batchCookers.map((b) => (
        <li key={b.href} className="flex h-[30rem] flex-col rounded-2xl bg-paper p-5">
          <Link href={b.href} className="font-display text-xl font-bold text-navy">
            {b.nom}
          </Link>
          <span
            aria-hidden
            className="mt-4 flex-1 animate-pulse rounded-xl bg-cream-deep motion-reduce:animate-none"
          />
        </li>
      ))}
    </ul>
  )
}
