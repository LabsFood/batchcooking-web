'use client'

import { ratingLabel } from '@/lib/api/reviews'
import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, MapPin, ShoppingBasket, Star, Users } from 'lucide-react'
import { euros, useChefPublic, type WeekCard } from '@/lib/api/menus'
import { autresZones, lieuDuChef } from '@/lib/menu/lieu'
import { Prix } from '@/components/shared/Prix'
import { useChefSlots } from '@/lib/api/bookings'
import { offerEuros, offerFormulaAfterTaxCents } from '@/lib/api/service-offers'
import { fadeUp } from '@/lib/motion'
import Link from 'next/link'
import ReserveButton from '@/components/shared/ReserveButton'
import { Avatar, DishThumb } from './Avatar'
import { TRACES_DIETS, TRACES_NOTE } from './regimes'
import { aParis } from '@/lib/time'

/** Vrai dès que l'élément est entré une fois dans l'écran. */
function useVu<T extends Element>() {
  const ref = useRef<T>(null)
  const [vu, setVu] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || vu) return
    const io = new IntersectionObserver(
      ([entree]) => {
        if (entree.isIntersecting) {
          setVu(true)
          io.disconnect()
        }
      },
      { rootMargin: '240px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [vu])
  return [ref, vu] as const
}

/**
 * Ses autres zones d'intervention, sous son nom. La liste de la semaine ne donne
 * que sa ville et son rayon ; les zones sont sur sa fiche publique, la même que
 * celle des formules (une seule lecture, quand la carte approche de l'écran).
 */
function Zones({
  chefId,
  ville,
  vu,
  onTout,
}: {
  chefId: string
  ville: string | null
  vu: boolean
  /** Ouvre la carte, qui donne la liste complète. */
  onTout: () => void
}) {
  const fiche = useChefPublic(vu ? chefId : undefined)
  const { villes, reste, regions } = autresZones(fiche.data?.zones ?? [], ville)
  if (villes.length === 0 && regions.length === 0) return null
  const lieux = [
    villes.join(', '),
    regions.length > 0 ? `${regions.length > 1 ? 'régions' : 'région'} ${regions.join(', ')}` : '',
  ].filter(Boolean)
  return (
    <p className="-mt-1 px-5 pb-3 text-[13px] leading-relaxed text-ink-mid">
      <span className="font-semibold text-navy">Se déplace aussi :</span> {lieux.join(' · ')}
      {reste > 0 && (
        <>
          {' '}
          <button
            type="button"
            onClick={onTout}
            className="font-semibold text-amber-ink underline-offset-2 hover:underline"
          >
            + {reste} autre{reste > 1 ? 's' : ''} ville{reste > 1 ? 's' : ''}
          </button>
        </>
      )}
    </p>
  )
}

/**
 * Les formules d'un batch cooker, dans sa carte.
 *
 * La liste de la semaine (`/menus/week`) ne donne que son prix le plus bas. Ses
 * formules — nom, plats, durée, prix — sont sur sa fiche publique (`GET /chefs/{id}`,
 * `serviceOffers`, les actives seulement). On la lit carte par carte, et
 * seulement quand la carte approche de l'écran : la route publique est limitée
 * en appels, et quarante fiches d'un coup la satureraient.
 *
 * Le prix suit la règle de la maison : le reste à charge après crédit d'impôt
 * d'abord, le total avant déduction dessous. C'est celui de la formule seule,
 * sans le forfait courses (02/12).
 */
function Formules({ chefId, vu }: { chefId: string; vu: boolean }) {
  const fiche = useChefPublic(vu ? chefId : undefined)
  const offres = fiche.data?.serviceOffers ?? []

  // Sans formule, ou si la fiche ne répond pas : le pied de carte dit déjà le tarif.
  if (fiche.isLoadingError || (fiche.isSuccess && offres.length === 0)) return null

  return (
    <div className="mt-4 px-5">
      <h3 className="text-xs font-semibold text-ink-mid">Ses formules</h3>
      {fiche.isPending ? (
        // Deux lignes à la hauteur des formules : la carte ne saute pas à l'arrivée.
        <div role="status" aria-busy="true" className="mt-2 space-y-1.5">
          <span className="sr-only">Chargement des formules</span>
          {[0, 1].map((i) => (
            <div
              key={i}
              aria-hidden
              className="h-10 animate-pulse rounded-lg bg-cream-deep motion-reduce:animate-none"
            />
          ))}
        </div>
      ) : (
        <>
          {/* Une ligne par formule : son nom, et ce qu'elle coûte vraiment. Le
              détail (plats, durée, total avant crédit) est dans sa carte. */}
          <ul className="mt-2 divide-y divide-[var(--line)] rounded-xl border border-[var(--line)]">
            {offres.slice(0, 2).map((o) => {
              // La formule seule (02/12), après crédit d'impôt, connecté ou pas :
              // le forfait courses est une option, dite dans sa carte.
              const apres = offerEuros(offerFormulaAfterTaxCents(o))
              return (
                <li key={o.id} className="flex items-baseline justify-between gap-3 px-3 py-2.5">
                  <span className="min-w-0 truncate text-sm font-semibold text-navy" title={o.name}>
                    {o.name}
                  </span>
                  <span className="shrink-0 text-sm font-bold tabular-nums text-amber-ink">
                    {apres}
                    <span className="ml-1 text-xs font-normal text-ink-soft">après crédit</span>
                  </span>
                </li>
              )
            })}
          </ul>
          {offres.length > 2 && (
            <p className="mt-1.5 text-xs text-ink-soft">
              + {offres.length - 2} autre{offres.length - 2 > 1 ? 's' : ''} formule
              {offres.length - 2 > 1 ? 's' : ''} dans sa carte
            </p>
          )}
        </>
      )}
    </div>
  )
}

/** `AAAA-MM-JJ` d'une date, telle que l'affiche le calendrier. */
const cleJour = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/**
 * Les jours où un batch cooker a encore de la place, sur la semaine regardée.
 *
 * La carte disait « 9 créneaux libres » sans dire quand : on ouvrait la carte,
 * on allait jusqu'au choix de la date, et on découvrait là que le mercredi
 * voulu n'était pas possible. Les sept jours sont sous les yeux dès la liste.
 *
 * `GET /chefs/{id}/availability` rend les débuts de session possibles pour sa
 * formule la plus courte ; un jour est libre s'il en porte au moins un. La
 * fenêtre ne peut pas commencer dans le passé : pour la semaine en cours, elle
 * part d'aujourd'hui, et les jours écoulés sont dits tels.
 *
 * Rien ne s'affiche quand il n'a pas d'horaires publiés (il est « sur
 * demande », le pied de carte le dit) ou que la route ne répond pas.
 */
function JoursLibres({ chefId, semaine, vu }: { chefId: string; semaine: string; vu: boolean }) {
  // Une seule lecture de l'heure, au montage : le rendu reste pur.
  const [aujourdhui] = useState(() => {
    const d = aParis()
    d.setHours(0, 0, 0, 0)
    return d
  })
  const lundi = new Date(`${semaine}T00:00:00`)
  const jours = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(lundi)
    d.setDate(d.getDate() + i)
    return d
  })
  // `to` est exclu côté API : le lundi suivant couvre le dimanche.
  const finExclue = new Date(lundi)
  finExclue.setDate(finExclue.getDate() + 7)
  const debut = lundi < aujourdhui ? aujourdhui : lundi
  const ecoulee = debut >= finExclue

  const dispos = useChefSlots(vu && !ecoulee ? chefId : undefined, {
    from: cleJour(debut),
    to: cleJour(finExclue),
  })

  if (ecoulee || dispos.isLoadingError) return null
  if (dispos.isSuccess && !dispos.data.scheduled) return null

  const libres = new Set((dispos.data?.slots ?? []).map((iso) => cleJour(new Date(iso))))

  return (
    <div className="mt-4 px-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-xs font-semibold text-ink-mid">Ses jours libres</h3>
        {dispos.isSuccess && libres.size === 0 && (
          <p className="text-xs text-amber-deep">Complet : essayez la semaine suivante</p>
        )}
      </div>
      {dispos.isPending ? (
        <div role="status" aria-busy="true" className="mt-2 grid grid-cols-7 gap-1">
          <span className="sr-only">Chargement des disponibilités</span>
          {jours.map((d) => (
            <div
              key={d.getTime()}
              aria-hidden
              className="h-10 animate-pulse rounded-lg bg-cream-deep motion-reduce:animate-none"
            />
          ))}
        </div>
      ) : (
        <ol className="mt-2 grid grid-cols-7 gap-1">
          {jours.map((d) => {
            const passe = d < aujourdhui
            const libre = !passe && libres.has(cleJour(d))
            return (
              <li
                key={d.getTime()}
                className={`flex h-10 flex-col items-center justify-center rounded-lg text-[11px] leading-none ${
                  libre ? 'bg-[var(--ok-soft)] text-[var(--ok-ink)]' : 'bg-cream-soft text-ink-soft'
                }`}
              >
                <span aria-hidden>
                  {d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')}
                </span>
                {/* Barré : l'absence de couleur seule ne dit pas « pas possible ». */}
                <span
                  aria-hidden
                  className={`mt-0.5 text-[13px] font-semibold tabular-nums ${libre ? '' : 'line-through'}`}
                >
                  {d.getDate()}
                </span>
                <span className="sr-only">
                  {d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} :{' '}
                  {libre ? 'un créneau reste libre' : passe ? 'jour passé' : 'indisponible'}
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}

/** Ce qu'on peut dire des places restantes sans inventer. */
export function placesLabel(slotsLeft: number | null): string {
  if (slotsLeft == null) return 'Sur demande'
  if (slotsLeft === 0) return 'Complet cette semaine'
  return `${slotsLeft} créneau${slotsLeft > 1 ? 'x' : ''} libre${slotsLeft > 1 ? 's' : ''}`
}

export function MenuCard({
  menu,
  index,
  onOpen,
  href,
  openLabel = 'Voir la carte',
  customOrder = false,
  dietLabel,
  semaine,
}: {
  menu: WeekCard
  index: number
  /**
   * Le lundi de la semaine regardée, `AAAA-MM-JJ`. Présent, la carte montre les
   * jours libres du batch cooker cette semaine-là ; absent (vue au mois), non.
   */
  semaine?: string
  onOpen: () => void
  /**
   * La vitrine publique du batch cooker. Présente, « Voir la carte » est un
   * lien vers elle (une vraie adresse, que l'on partage et qu'un moteur suit) ;
   * absente, le bouton ouvre la carte en modale, comme dans l'espace client.
   */
  href?: string | null
  openLabel?: string
  /**
   * Propose la commande personnalisée à ce batch cooker : la demande sur-mesure
   * s'ouvre déjà adressée à lui. Absent, la carte reste telle qu'elle est — la
   * réservation de l'espace client ne la montre pas.
   */
  customOrder?: boolean
  /** Traduit un code de régime en libellé lisible. */
  dietLabel: (code: string) => string
}) {
  // Quatre cases : quatre plats, ou trois et « +N » pour les autres.
  const preview = menu.dishes.length > 4 ? menu.dishes.slice(0, 3) : menu.dishes
  const reste = menu.dishes.length - preview.length
  const prix = euros(menu.sessionFromCents)
  const apresCredit = euros(menu.afterTaxCreditCents)
  // La fiche et les créneaux ne se lisent que lorsque la carte approche de l'écran.
  const [sentinelle, vu] = useVu<HTMLSpanElement>()

  return (
    <motion.article
      // slow-out : la carte se pose en 240 ms, décalée de 40 ms par rang
      {...fadeUp(Math.min(index * 0.04, 0.16))}
      className="flex flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-paper shadow-[var(--shadow-card)] transition-colors hover:border-[var(--line-strong)]"
    >
      {/*
        La couverture de la carte, quand le batch cooker en a mis une.
        `/menus/week` la renvoie depuis le début et personne ne l'affichait :
        celui qui prenait la peine de l'envoyer ne la voyait nulle part.
      */}
      {menu.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          loading="lazy"
          decoding="async"
          src={menu.imageUrl}
          alt=""
          className="aspect-[3/1] w-full object-cover"
        />
      )}

      <span ref={sentinelle} aria-hidden />

      {/* Le chef d'abord : c'est lui qu'on choisit. */}
      <header className="flex items-start gap-3.5 p-5 pb-3">
        <Avatar card={menu} className="h-12 w-12 text-base" />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h2 className="font-display text-lg font-bold leading-tight text-navy">
              {menu.chef.displayName}
            </h2>
            {/* Pas de badge « Nouveau » (retour du 26/11) : arriver sur Lab's Food
                ne dit rien de l'expérience d'un batch cooker. */}
            {/* Le CESU préfinancé change ce que le client paiera réellement :
                il se voit dès la carte, pas au moment de payer. */}
            {menu.chef.acceptsCesu && (
              <span className="rounded-full bg-amber-soft px-2 py-0.5 text-xs font-semibold text-amber-deep">
                CESU accepté
              </span>
            )}
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-soft">
            {lieuDuChef(menu.chef) && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" aria-hidden /> {lieuDuChef(menu.chef)}
              </span>
            )}
            {/* La note n'existe que s'il y a des avis. On ne met pas 0/5. */}
            {menu.chef.rating != null && (
              <span className="inline-flex items-center gap-1">
                <Star className="h-3 w-3 fill-amber text-amber" aria-hidden />
                <span className="font-semibold text-navy">{ratingLabel(menu.chef.rating)}</span>
                {menu.chef.reviewCount != null && ` (${menu.chef.reviewCount} avis)`}
              </span>
            )}
            {menu.chef.sessionsDone > 0 && (
              <span className="inline-flex items-center gap-1">
                <Users className="h-3 w-3" aria-hidden /> {menu.chef.sessionsDone} sessions
              </span>
            )}
          </p>
        </div>
      </header>

      <Zones chefId={menu.chef.id} ville={menu.chef.city} vu={vu} onTout={onOpen} />

      <div className="px-5">
        <h3 className="font-display text-lg font-bold leading-tight tracking-[-0.01em] text-navy">
          {menu.hasMenu && menu.title ? menu.title : 'Ses plats de la semaine'}
        </h3>
        {menu.pitch && (
          <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-ink-mid">{menu.pitch}</p>
        )}
      </div>

      {/* Les plats en vignettes : on voit la cuisine d'un coup d'œil, la liste
          complète (pays, allergènes) est dans sa carte. */}
      {menu.dishes.length === 0 ? (
        <p className="mt-3 px-5 text-sm text-ink-soft">Aucun plat publié pour l’instant.</p>
      ) : (
        <ul className="mt-3 grid grid-cols-4 gap-2 px-5">
          {preview.map((dish) => (
            <li key={dish.id} className="min-w-0">
              <DishThumb dish={dish} className="aspect-square w-full rounded-xl" />
              <span className="mt-1.5 line-clamp-2 text-xs font-medium leading-snug text-navy" title={dish.name}>
                {dish.name}
              </span>
            </li>
          ))}
          {reste > 0 && (
            <li className="min-w-0">
              <button
                type="button"
                onClick={onOpen}
                aria-label={`Voir les ${reste} autres plats`}
                className="flex aspect-square w-full flex-col items-center justify-center rounded-xl bg-cream-soft text-navy transition-colors hover:bg-cream-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber"
              >
                <span className="font-display text-lg font-bold tabular-nums">+{reste}</span>
                <span className="text-[11px] text-ink-soft">plat{reste > 1 ? 's' : ''}</span>
              </button>
            </li>
          )}
        </ul>
      )}

      {(menu.coveredDiets.length > 0 || menu.shoppingIncluded) && (
        <div className="mt-3 flex flex-wrap gap-1.5 px-5">
          {menu.coveredDiets.map((d) => (
            <span
              key={d}
              className="rounded-full bg-mint/60 px-2.5 py-1 text-xs font-medium text-mint-ink"
            >
              Toute la carte {dietLabel(d).toLowerCase()}
              {/* La promesse la plus forte de la page : la mention des traces la suit aussi. */}
              {TRACES_DIETS.has(d) && `, ${TRACES_NOTE}`}
            </span>
          ))}
          {menu.shoppingIncluded && (
            <span className="inline-flex items-center gap-1 rounded-full bg-cream-soft px-2.5 py-1 text-xs font-medium text-navy">
              <ShoppingBasket className="h-3 w-3" aria-hidden /> Courses incluses
            </span>
          )}
        </div>
      )}

      {/*
        La liste de la semaine dit déjà si ces blocs auront quelque chose à
        montrer : sans créneau configuré (`slotsLeft` nul), pas de jours libres ;
        sans formule (`sessionFromCents` nul), pas de formules. On ne pose donc
        pas un squelette qui disparaîtrait ensuite en faisant sauter la carte.
      */}
      {semaine && menu.slotsLeft != null && (
        <JoursLibres chefId={menu.chef.id} semaine={semaine} vu={vu} />
      )}

      {menu.sessionFromCents != null && <Formules chefId={menu.chef.id} vu={vu} />}

      {customOrder ? (
        <>
          {/* Le pied se cale en bas : deux cartes côte à côte alignent leurs prix. */}
          <div aria-hidden className="min-h-4 flex-1" />
          <footer className="border-t border-[var(--line)] px-5 pb-4 pt-4">
            {/* Alignés en haut : « 3 créneaux libres » tombait sinon sur la
                dernière ligne du prix et se lisait comme sa suite. */}
            <div className="flex items-start justify-between gap-4">
              <Tarif prix={prix} apresCredit={apresCredit} />
              <Places slotsLeft={menu.slotsLeft} />
            </div>
            {/* Un seul bouton : ouvrir la carte. La demande sur-mesure est une
                autre route, plus rare — elle reste à portée, en lien. */}
            {href ? (
              <Link href={href} className="btn btn-primary mt-4 w-full justify-center">
                {openLabel}
              </Link>
            ) : (
              <button
                type="button"
                onClick={onOpen}
                className="btn btn-primary mt-4 w-full justify-center"
              >
                {openLabel}
              </button>
            )}
            <ReserveButton
              asChild
              href={`/espace-client/personnalisation?chef=${encodeURIComponent(menu.chef.id)}`}
              className="hit mx-auto mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-ink-mid underline-offset-4 hover:text-navy hover:underline"
            >
              Lui adresser une demande sur-mesure
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </ReserveButton>
          </footer>
        </>
      ) : (
        <footer className="mt-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-3 border-t border-[rgba(31,42,55,0.08)] px-5 py-5">
          <Tarif prix={prix} apresCredit={apresCredit} />
          <div className="flex items-center gap-3">
            <Places slotsLeft={menu.slotsLeft} />
            <button type="button" onClick={onOpen} className="btn btn-primary px-5 py-2.5 text-xs">
              {openLabel}
            </button>
          </div>
        </footer>
      )}
    </motion.article>
  )
}

function Tarif({ prix, apresCredit }: { prix: string | null; apresCredit: string | null }) {
  return <Prix lead="À partir de" apresCredit={apresCredit} total={prix} taille="sm" />
}

function Places({ slotsLeft }: { slotsLeft: number | null }) {
  return (
    <p
      className={`shrink-0 whitespace-nowrap text-xs leading-none ${
        slotsLeft != null && slotsLeft <= 2 ? 'font-semibold text-amber-deep' : 'text-ink-soft'
      }`}
    >
      {placesLabel(slotsLeft)}
    </p>
  )
}
