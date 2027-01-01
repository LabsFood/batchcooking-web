'use client'

import { ChefReviews } from '@/components/reviews/ChefReviews'
import { ratingLabel } from '@/lib/api/reviews'
import { useMemo, useState, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import {
  CalendarCheck,
  Check,
  Languages,
  MapPin,
  ShieldCheck,
  ShoppingBasket,
  Wallet,
  X,
} from 'lucide-react'
import {
  euros,
  useChefPublic,
  type PublicServiceOffer,
  type WeekCard,
  type WeekDish,
} from '@/lib/api/menus'
import { useMeProfile } from '@/lib/api/me-profile'
import { useAllergens, useLanguages } from '@/lib/api/referentials'
import type { ClientProfile } from '@/lib/api/types'
import { allergiesDeclarees } from '@/lib/allergenes'
import { REGULATED_ALLERGENS } from '@/lib/recipe-fields'
import { lieuDuChef } from '@/lib/menu/lieu'
import { Prix } from '@/components/shared/Prix'
import {
  offerEuros,
  offerFormulaAfterTaxCents,
  offerSummary,
  platsLabel,
} from '@/lib/api/service-offers'
import { comprisLabel } from '@/lib/offres/supplements'
import ReserveButton from '@/components/shared/ReserveButton'
import { FormulePicker } from '@/components/menu/FormulePicker'
import { ANCRE_PLATS, descendreAuxPlats } from '@/lib/menu/plats-restants'
import { MAX_DISHES } from './regimes'
import { DishRow } from './DishRow'
import { Avatar } from './Avatar'
import { placesLabel } from './MenuCard'

/* ── Détail d'une carte ────────────────────────────────────────────────────── */

export function MenuDialog({
  menu,
  onClose,
  renderAction,
  selected: controlled,
  onSelectedChange,
  dietLabel,
  renderBeforeDishes,
  maxDishes = MAX_DISHES,
  maxDishesFixed = true,
  variant = 'dialog',
}: {
  menu: WeekCard | null
  onClose: () => void
  /**
   * `page` : la même carte, posée dans la vitrine publique du batch cooker
   * (`/menu/[ville]/[chef]`) au lieu d'une modale. Pas d'en-tête (la page a le
   * sien), le pied reste collé en bas de l'écran.
   */
  variant?: 'dialog' | 'page'
  /** Ce que fait le bouton final : se connecter, ou continuer la réservation. */
  renderAction: (ctx: {
    menu: WeekCard
    selected: string[]
    close: () => void
    /**
     * La formule retenue dans la carte, quand c'est la carte qui la fait
     * choisir (pas de `renderBeforeDishes`). `null` tant qu'aucune ne l'est.
     */
    offer: PublicServiceOffer | null
    /** Aucun plat coché, et c'est voulu : « Je choisis plus tard », ou carte sans plat. */
    plusTard: boolean
  }) => ReactNode
  /**
   * Sélection portée par le parent. La réservation en a besoin : rouvrir la
   * carte pour « modifier les plats » doit retrouver ceux déjà cochés.
   * Omise, la modale gère sa sélection et l'oublie à la fermeture.
   */
  selected?: string[]
  onSelectedChange?: (ids: string[]) => void
  dietLabel: (code: string) => string
  /**
   * Au-dessus des plats : la réservation y pose son propre choix de formule.
   * Omis, la carte fait choisir la formule elle-même (vitrine publique, espace
   * client) : le client choisit sa formule, puis ses plats.
   */
  renderBeforeDishes?: (menu: WeekCard) => ReactNode
  /** Plats cochables. La formule retenue le fixe ; `0` tant qu'aucune ne l'est. */
  maxDishes?: number
  /**
   * `false` : `maxDishes` est un plafond technique, pas le nombre de la
   * formule (une formule posée avant le 19/11 n'en a pas). Le compteur dit
   * alors combien de plats sont cochés, sans « / 20 ».
   */
  maxDishesFixed?: boolean
}) {
  // Un visiteur n'a pas de fiche : la requête ne part que connecté.
  const moi = useMeProfile().data
  const reglementes = useAllergens(REGULATED_ALLERGENS)
  const fiche = moi?.profileType === 'client' ? (moi.profile as ClientProfile | null) : null
  const allergies = fiche ? allergiesDeclarees(fiche, reglementes) : null
  const [own, setOwn] = useState<string[]>([])
  const selected = controlled ?? own
  /** « Je choisis plus tard ». Cocher un plat l'annule : on ne réserve pas à moitié. */
  const [sansPlat, setSansPlat] = useState(false)
  const setSelected = (ids: string[]) => {
    setSansPlat(false)
    ;(onSelectedChange ?? setOwn)(ids)
  }

  /*
   * Sans `renderBeforeDishes`, la formule se choisit ici, avant les plats :
   * c'est elle qui dit combien de plats cocher, et sans elle rien ne se
   * réserve. La fiche (`GET /chefs/{id}`) est celle que le panneau du batch
   * cooker lit déjà : même clé, une seule requête.
   */
  const formuleIci = renderBeforeDishes === undefined
  const ficheFormules = useChefPublic(menu?.chef.id)
  const offresIci = ficheFormules.data?.serviceOffers ?? []
  const [offerId, setOfferId] = useState<string | null>(null)
  const offre = formuleIci ? (offresIci.find((o) => o.id === offerId) ?? null) : null
  const effMax = formuleIci ? (offre ? (offre.mealsIncluded ?? MAX_DISHES) : 0) : maxDishes
  const effFixed = formuleIci ? offre?.mealsIncluded != null : maxDishesFixed
  const avecFormule = formuleIci || renderBeforeDishes !== undefined

  const pickOffer = (o: PublicServiceOffer) => {
    setOfferId(o.id)
    // Une formule à moins de plats que ceux déjà cochés : on garde les premiers.
    const max = o.mealsIncluded ?? MAX_DISHES
    if (selected.length > max) setSelected(selected.slice(0, max))
    if (selected.length === 0) descendreAuxPlats()
  }

  /*
   * Les plats rangés dans leurs menus. La fiche porte tous les menus publiés
   * du batch cooker et tous ses plats ; le menu de la semaine passe en tête,
   * les plats hors menu ferment la liste. Le client prend un menu entier, des
   * plats de plusieurs menus, ou les deux, dans la limite de sa formule.
   * Tant que la fiche n'est pas là, les plats de la vignette, à plat.
   */
  const groupes = useMemo(() => {
    const parCarte = menu?.dishes ?? []
    const data = ficheFormules.data
    if (!data) return { menus: [] as { id: string; title: string; pitch: string | null; dishes: WeekDish[] }[], autres: parCarte }
    const menus = (data.menus ?? [])
      .filter((m) => (m.dishes?.length ?? 0) > 0)
      .map((m) => ({ id: m.id, title: m.title, pitch: m.pitch, dishes: m.dishes ?? [] }))
      .sort((a, b) => Number(b.id === menu?.menuId) - Number(a.id === menu?.menuId))
    const dansUnMenu = new Set(menus.flatMap((m) => m.dishes.map((d) => d.id)))
    const vus = new Set<string>()
    const autres = [...(data.dishes ?? []), ...parCarte].filter((d) => {
      if (dansUnMenu.has(d.id) || vus.has(d.id)) return false
      vus.add(d.id)
      return true
    })
    return { menus, autres }
  }, [ficheFormules.data, menu?.dishes, menu?.menuId])
  const aucunPlat = groupes.menus.length === 0 && groupes.autres.length === 0
  const full = selected.length >= effMax

  /** Tout un menu d'un coup : ses plats manquants s'ajoutent s'ils tiennent dans la formule. */
  const toggleMenu = (ids: string[]) => {
    const tous = ids.every((id) => selected.includes(id))
    if (tous) return setSelected(selected.filter((id) => !ids.includes(id)))
    const manquants = ids.filter((id) => !selected.includes(id))
    if (selected.length + manquants.length <= effMax) setSelected([...selected, ...manquants])
  }

  const rangee = (list: WeekDish[]) => (
    <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
      {list.map((dish) => (
        <DishRow
          key={dish.id}
          dish={dish}
          selected={selected.includes(dish.id)}
          disabled={full && !selected.includes(dish.id)}
          onToggle={() => toggle(dish.id)}
          dietLabel={dietLabel}
          allergies={allergies}
        />
      ))}
    </ul>
  )

  const toggle = (id: string) =>
    setSelected(
      selected.includes(id)
        ? selected.filter((x) => x !== id)
        : selected.length < effMax
          ? [...selected, id]
          : selected,
    )

  const corps = menu && (
    <>
              <div className={variant === 'page' ? 'py-8' : 'min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-7'}>
                <div className="grid grid-cols-1 gap-7 lg:grid-cols-[19rem_1fr] lg:gap-9">
                  <ChefPanel card={menu} />

                  <div>
                    <p className="mb-1 font-display text-xl font-bold leading-tight text-navy">
                      {menu.hasMenu ? 'Sa carte de la semaine' : 'Ses plats publiés'}
                    </p>
                    {menu.pitch && (
                      <p className="mb-5 max-w-[62ch] text-sm leading-relaxed text-ink-mid">
                        {menu.pitch}
                      </p>
                    )}

                    {formuleIci ? (
                      <FormulePicker
                        chefName={menu.chef.displayName}
                        loading={ficheFormules.isPending}
                        offres={offresIci}
                        chosenId={offre?.id ?? null}
                        onPick={pickOffer}
                      />
                    ) : (
                      renderBeforeDishes(menu)
                    )}

                    <p
                      id={ANCRE_PLATS}
                      className="mb-3 scroll-mt-24 text-sm font-semibold text-navy"
                    >
                      {avecFormule ? '2. Choisissez vos plats' : 'Choisissez vos plats'}
                      <span className="ml-2 font-normal text-ink-soft">
                        {effMax === 0
                          ? 'choisissez d’abord votre formule'
                          : effFixed
                            ? `${selected.length} sur ${effMax} prévus par la formule`
                            : `${selected.length} plat${selected.length > 1 ? 's' : ''} choisi${selected.length > 1 ? 's' : ''}`}
                      </span>
                    </p>

                    {aucunPlat ? (
                      <p className="rounded-2xl bg-paper px-4 py-6 text-center text-sm text-ink-soft">
                        Ce batch cooker n’a pas encore publié de plat.
                      </p>
                    ) : (
                      <div className="space-y-6">
                        {groupes.menus.map((m) => {
                          const ids = m.dishes.map((d) => d.id)
                          const tous = ids.every((id) => selected.includes(id))
                          const manquants = ids.filter((id) => !selected.includes(id)).length
                          const tientPas = !tous && selected.length + manquants > effMax
                          return (
                            <section key={m.id} aria-label={m.title}>
                              <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                                <div className="min-w-0">
                                  <h3 className="font-display text-base font-bold leading-tight text-navy">
                                    {m.title}
                                  </h3>
                                  {m.pitch && (
                                    <p className="mt-0.5 max-w-[62ch] text-xs leading-relaxed text-ink-soft">
                                      {m.pitch}
                                    </p>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => toggleMenu(ids)}
                                  disabled={tientPas}
                                  aria-pressed={tous}
                                  title={
                                    effMax === 0
                                      ? 'Choisissez d’abord votre formule'
                                      : tientPas
                                        ? `Ce menu compte ${platsLabel(ids.length)} : il ne tient pas dans votre formule`
                                        : undefined
                                  }
                                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                                    tous
                                      ? 'border-navy bg-navy text-white'
                                      : 'border-[var(--line-strong)] bg-paper text-navy hover:border-navy'
                                  }`}
                                >
                                  {tous && <Check className="h-3 w-3" strokeWidth={3} aria-hidden />}
                                  {tous ? 'Menu entier choisi' : `Tout le menu · ${platsLabel(ids.length)}`}
                                </button>
                              </div>
                              {rangee(m.dishes)}
                            </section>
                          )
                        })}
                        {groupes.autres.length > 0 && (
                          <section aria-label="Autres plats">
                            {groupes.menus.length > 0 && (
                              <h3 className="mb-3 font-display text-base font-bold leading-tight text-navy">
                                Autres plats
                              </h3>
                            )}
                            {rangee(groupes.autres)}
                          </section>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

    </>
  )
  const pied = menu && (
    <>
              <footer className={`flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(31,42,55,0.08)] bg-paper px-5 py-4 sm:px-7 ${variant === 'page' ? 'sticky bottom-0 z-20 rounded-t-2xl shadow-[var(--shadow-card)]' : ''}`}>
                <p className="text-sm text-ink-mid">
                  {effMax === 0 ? (
                    'Choisissez d’abord votre formule.'
                  ) : selected.length === 0 ? (
                    // Les plats sont facultatifs : l'API accepte une demande sans plat, à
                    // composer ensuite avec le batch cooker. Mais c'est un choix, pas un oubli.
                    aucunPlat || sansPlat ? (
                      `Sans plat pour l’instant : vous les choisirez ensuite avec ${menu.chef.displayName.split(' ')[0]}.`
                    ) : (
                      <>
                        Pas inspiré ?{' '}
                        <button
                          type="button"
                          onClick={() => setSansPlat(true)}
                          className="hit font-semibold text-navy underline underline-offset-2 hover:text-amber-deep"
                        >
                          Je choisis plus tard
                        </button>
                      </>
                    )
                  ) : (
                    <>
                      <span className="font-semibold text-navy">
                        {selected.length} plat{selected.length > 1 ? 's' : ''}
                      </span>{' '}
                      avec {menu.chef.displayName}
                    </>
                  )}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {/* Aucune formule ne convient : la demande sur-mesure, à côté
                      du bouton de réservation, au même format mais en clair. */}
                  <ReserveButton
                    href={`/espace-client/personnalisation?chef=${encodeURIComponent(menu.chef.id)}`}
                    variant="outline"
                    className="text-xs"
                    onClick={onClose}
                  >
                    Demande sur-mesure
                  </ReserveButton>
                  {renderAction({
                    menu,
                    selected,
                    close: onClose,
                    offer: offre,
                    plusTard: aucunPlat || sansPlat,
                  })}
                </div>
              </footer>
    </>
  )

  if (variant === 'page') {
    return menu ? (
      <div>
        {corps}
        {pied}
      </div>
    ) : null
  }

  return (
    <Dialog.Root
      open={Boolean(menu)}
      onOpenChange={(v) => {
        if (!v) {
          onClose()
          // Une sélection portée par le parent lui appartient : on ne l'efface
          // pas derrière lui.
          if (controlled === undefined) setOwn([])
          setOfferId(null)
          setSansPlat(false)
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-navy-deep/70 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:[animation-duration:120ms]" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 top-10 z-50 flex flex-col overflow-hidden rounded-t-3xl bg-cream focus:outline-none sm:inset-6 sm:rounded-3xl lg:inset-x-[10%] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-4 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-bottom-4 data-[state=closed]:[animation-duration:120ms]">
          {menu && (
            <>
              <header className="flex items-start gap-4 border-b border-[rgba(31,42,55,0.08)] bg-paper px-5 py-4 sm:px-7">
                <Avatar card={menu} className="h-12 w-12" />
                <div className="min-w-0 flex-1">
                  <Dialog.Title className="font-display text-lg font-bold leading-tight text-navy">
                    {menu.hasMenu && menu.title ? menu.title : 'Ses plats de la semaine'}
                  </Dialog.Title>
                  <Dialog.Description className="text-xs text-ink-soft">
                    {[
                      menu.chef.displayName,
                      lieuDuChef(menu.chef),
                      menu.chef.rating != null ? `${ratingLabel(menu.chef.rating)}/5` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Dialog.Description>
                </div>
                <Dialog.Close
                  aria-label="Fermer"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-mid hover:bg-cream-soft hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber"
                >
                  <X className="h-4 w-4" />
                </Dialog.Close>
              </header>

              {corps}
              {pied}
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/**
 * Fiche du batch cooker. Un seul panneau, séparé par des filets : imbriquer des
 * cartes dans une carte rendrait la lecture plus lourde, pas plus riche.
 *
 * Sa page publique apporte ce que la carte de la semaine ne porte pas — sa
 * présentation et ses zones. Elle arrive après, donc le panneau s'affiche
 * d'abord avec ce qu'il a.
 */
function ChefPanel({ card }: { card: WeekCard }) {
  const fiche = useChefPublic(card.chef.id)
  const chef = fiche.data
  const offres = chef?.serviceOffers ?? []

  const zones = useMemo(() => {
    const z = chef?.zones ?? []
    return z.map((r) =>
      r.scope === 'cities' && r.cities.length > 0
        ? `${r.regionLabel} (${r.cities.map((c) => c.name).join(', ')})`
        : r.regionLabel,
    )
  }, [chef?.zones])

  // Les langues arrivent de `GET /chefs/{id}` depuis le 24/10 ; le référentiel
  // donne le libellé français du code.
  const referentiel = useLanguages()
  const langues = (chef?.languages ?? [])
    .map((c) => referentiel.find((l) => l.code === c)?.label ?? c)
    .join(' · ')

  // La ville et le rayon d'abord (« Nice · 30 km »), puis les zones : les deux
  // disent jusqu'où il va (retour du 26/11).
  const lieu = lieuDuChef(card.chef)
  const faits: { icon: typeof MapPin; label: string; value: string }[] = [
    ...(lieu ? [{ icon: MapPin, label: 'Basé à', value: lieu }] : []),
    ...(zones.length > 0 ? [{ icon: MapPin, label: 'Se déplace', value: zones.join(' · ') }] : []),
    {
      icon: ShoppingBasket,
      label: 'Courses',
      value: card.shoppingIncluded ? 'Faites pour vous' : 'À votre charge',
    },
    {
      icon: CalendarCheck,
      label: 'Cette semaine',
      value: placesLabel(card.slotsLeft),
    },
    ...(langues ? [{ icon: Languages, label: 'Parle', value: langues }] : []),
  ]

  return (
    <div className="rounded-3xl bg-paper p-5 lg:sticky lg:top-0">
      <p className="font-display text-xl font-bold leading-tight text-navy">
        {card.chef.displayName}
      </p>
      {/* Sans « nouveau » ni « aucune session » (retour du 26/11) : un batch
          cooker qui arrive peut avoir des années de métier. Le nombre se dit
          quand il y en a un. */}
      {card.chef.sessionsDone > 0 && (
        <p className="mt-1 text-[13px] text-ink-mid">
          {`${card.chef.sessionsDone} session${card.chef.sessionsDone > 1 ? 's' : ''} réalisée${card.chef.sessionsDone > 1 ? 's' : ''}`}
        </p>
      )}

      {/* Avis clients : la note (dès 3 avis), le « ? » du contrôle et les deux
          derniers, la suite à la demande. */}
      <ChefReviews
        chefId={card.chef.id}
        firstName={card.chef.displayName.split(/\s+/)[0]}
        rating={card.chef.rating}
        reviewCount={card.chef.reviewCount}
      />

      {/*
        Les tarifs, que la carte ouverte ne portait pas.

        Le pied de la vignette annonce « À partir de X » et jusqu'à deux
        formules, puis « + N autres formules dans sa carte ». On ouvrait la
        carte, et plus un prix nulle part : le chiffre sur lequel on avait
        cliqué disparaissait, et la promesse des autres formules n'était tenue
        sur aucun écran. Elles sont donc toutes ici, sans le `slice(0, 2)` de
        la vignette : c'est la place qu'elle désigne.
      */}
      <div className="mt-4 border-t border-[rgba(31,42,55,0.08)] pt-4">
        <Prix
          lead="À partir de"
          apresCredit={euros(card.afterTaxCreditCents)}
          total={euros(card.sessionFromCents)}
          taille="sm"
        />

        {fiche.isPending ? (
          // Deux lignes à la hauteur des formules : le panneau ne saute pas à
          // l'arrivée de la fiche.
          <div role="status" aria-busy="true" className="mt-4 space-y-1.5">
            <span className="sr-only">Chargement des formules</span>
            {[0, 1].map((i) => (
              <div
                key={i}
                aria-hidden
                className="h-12 animate-pulse rounded-lg bg-cream-deep motion-reduce:animate-none"
              />
            ))}
          </div>
        ) : (
          offres.length > 0 && (
            <>
              {/* « après crédit » en légende de colonne plutôt que répété à
                  chaque ligne : la mention est la même pour toutes. */}
              <div className="mb-2 mt-4 flex items-baseline justify-between gap-3">
                <h2 className="text-xs font-semibold text-ink-mid">Ses formules</h2>
                <p className="shrink-0 whitespace-nowrap text-[11px] text-ink-soft">
                  après crédit d’impôt
                </p>
              </div>
              <ul className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line)]">
                {offres.map((o) => {
                  // La formule seule (02/12) ; les courses suivent dans le résumé.
                  const apres = offerEuros(offerFormulaAfterTaxCents(o))
                  return (
                    <li key={o.id} className="px-3 py-2.5">
                      <div className="flex items-baseline justify-between gap-3">
                        <span
                          className="min-w-0 truncate text-sm font-semibold text-navy"
                          title={o.name}
                        >
                          {o.name}
                        </span>
                        <span className="shrink-0 whitespace-nowrap text-sm font-bold tabular-nums text-amber-ink">
                          {apres}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-ink-soft">
                        {offerSummary(o)}
                      </p>
                      {o.supplements && (
                        <p className="mt-0.5 text-[11px] leading-relaxed text-ink-soft">
                          {comprisLabel(o.supplements)}
                        </p>
                      )}
                    </li>
                  )
                })}
              </ul>
            </>
          )
        )}
      </div>

      {chef?.bio && (
        <blockquote className="mt-4 whitespace-pre-line text-[13px] leading-relaxed text-ink-mid">
          {chef.bio}
        </blockquote>
      )}

      <dl className="mt-5 space-y-2.5 border-t border-[rgba(31,42,55,0.08)] pt-4 text-[13px]">
        {faits.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex gap-2">
            <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber" aria-hidden />
            <dt className="shrink-0 text-ink-soft">{label}&nbsp;:</dt>
            <dd className="min-w-0 text-navy">{value}</dd>
          </div>
        ))}
      </dl>

      {/* Les langues sont déjà dans la liste au-dessus (« Parle ») : pas une seconde fois ici. */}
      {(card.chef.badges.length > 0 || card.chef.acceptsCesu) && (
        <div className="mt-4 border-t border-[rgba(31,42,55,0.08)] pt-4">
          {card.chef.acceptsCesu && (
            <p className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-mid">
              <Wallet className="h-3.5 w-3.5 shrink-0 text-amber" aria-hidden />
              Accepte le CESU préfinancé
            </p>
          )}
          {card.chef.badges.length > 0 && (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-mid">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber" aria-hidden />
              {card.chef.badges.join(', ')}
            </p>
          )}
        </div>
      )}

      {(chef?.menus?.length ?? 0) > 1 && (
        <div className="mt-4 border-t border-[rgba(31,42,55,0.08)] pt-4">
          <p className="mb-2 text-sm font-semibold text-navy">Ses autres cartes</p>
          <ul className="space-y-1 text-[13px] text-ink-mid">
            {chef?.menus
              .filter((m) => m.id !== card.menuId)
              .slice(0, 4)
              .map((m) => (
                <li key={m.id}>{m.title}</li>
              ))}
          </ul>
        </div>
      )}
    </div>
  )
}
