'use client'

import { useState } from 'react'
import { AlertTriangle, ArrowLeft, Clock } from 'lucide-react'
import ChefPage, { Card } from '@/components/chef/ChefPage'
import { feux } from '@/components/chef/accueil/SessionProche'
import { BarreBasse } from '@/components/shared/BarreBasse'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { Skeleton, SkeletonCard, SkeletonGroup } from '@/components/shared/Skeleton'
import { nextTransition, sessionStepsClosed, useChefBooking, type Booking } from '@/lib/api/bookings'
import { useSessionPlan, type SessionPlan } from '@/lib/api/chef-assistant'
import { apiMessage } from '@/lib/api/messages'
import { refLabel, useAllergens } from '@/lib/api/referentials'
import { heureDite, jourDit } from '@/lib/chef/moments'
import { cn } from '@/lib/utils'
import { EtapeDialog } from './EtapeSuivante'
import { RecipeSheetDialog } from './RecipeSheetDialog'

const AVANCE_MS = 2 * 3600_000

type Ligne = SessionPlan['rows'][number]

/** « Saumon au four (15 min) », « Dal, plaque 2 (25 min) ». */
function direLigne(l: Ligne): string {
  const duree = l.minutes ? ` (${l.minutes} min)` : ''
  switch (l.kind) {
    case 'preheat':
      return `Allumer le four${l.temperature ? ` à ${l.temperature} °C` : ''}`
    case 'prep':
      return `${l.dish} : préparation${duree}`
    case 'oven':
      return `${l.dish}, au four${duree}`
    case 'hob':
      return `${l.dish}, plaque ${l.burner ?? 1}${duree}`
    case 'boxes':
      return 'Mise en boîtes, étiquettes, nettoyage'
  }
}

/** « Mixeur (Claire n’en a pas), 8 boîtes, étiquettes. » */
const direApporter = (choses: SessionPlan['bring'], prenom: string) =>
  choses
    .map(({ label, why }, i) => {
      const nom = i === 0 ? label : label.charAt(0).toLowerCase() + label.slice(1)
      if (why === 'missing') return `${nom} (${prenom} n’en a pas)`
      return why === 'unknown' ? `${nom} (à vérifier avec ${prenom})` : nom
    })
    .join(', ')

/** Tout ce qu'il y a à faire pendant la session, dans l'ordre, heure par heure. */
export function PlanDeSession({ id, onBack }: { id: string; onBack: () => void }) {
  const booking = useChefBooking(id)
  const plan = useSessionPlan(id)
  const [fiche, setFiche] = useState<{ dishId: string; nom: string } | null>(null)
  const m = booking.data
  const prenom = m?.client?.name?.trim().split(/\s+/)[0] ?? 'votre client'

  const retour = (
    <button
      type="button"
      onClick={onBack}
      className="hit inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold text-ink-mid hover:text-navy"
    >
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> La prestation
    </button>
  )

  if (booking.isPending || plan.isPending) {
    return (
      <ChefPage title="Plan de session">
        <SkeletonGroup className="space-y-5">
          <Skeleton className="h-5 w-40" />
          <SkeletonCard className="space-y-4 rounded-2xl p-5 lg:p-6">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-6 w-full max-w-md" />
            ))}
          </SkeletonCard>
        </SkeletonGroup>
      </ChefPage>
    )
  }

  if (!m || !plan.data) {
    return (
      <ChefPage title="Plan de session">
        <div className="space-y-5">
          {retour}
          <Card>
            <p className="text-sm text-ink-mid">
              {apiMessage(plan.error ?? booking.error, 'Le plan n’a pas pu être lu.')}
            </p>
            <button type="button" onClick={() => plan.refetch()} className="btn btn-outline mt-4">
              Réessayer
            </button>
          </Card>
        </div>
      </ChefPage>
    )
  }

  const p = plan.data
  const chauffe = feux(p)

  return (
    <ChefPage
      title="Plan de session"
      subtitle={`${m.client?.name ?? 'Prestation'} · ${jourDit(m.startsAt)}`}
    >
      <div className="space-y-5">
        <div>
          {retour}
          <p className="mt-1 px-2 text-sm tabular-nums text-ink-mid">
            {m.client?.name} · {jourDit(m.startsAt)}
            {p.rows.length > 0 &&
              ` · fin prévue vers ${heureDite(p.endsAt)}${chauffe ? ` · ${chauffe} chez ${prenom}` : ''}`}
          </p>
        </div>

        <Allergies booking={m} />

        {p.impossible.map(({ code, dishes }) => (
          <p
            key={code}
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-[13px] leading-relaxed text-red-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>
              <strong className="font-semibold">
                {prenom} n’a pas {code === 'oven' ? 'de four' : 'de plaques'}.
              </strong>{' '}
              À revoir avant la session : {dishes.join(', ')}.
            </span>
          </p>
        ))}
        {p.overrun && (
          <p className="flex items-start gap-2.5 rounded-2xl bg-amber-soft/60 p-4 text-[13px] leading-relaxed text-navy">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-ink" aria-hidden />
            Ce plan finit après l’heure réservée ({heureDite(m.endsAt)}).{' '}
            {m.menuFrozen
              ? `Avancez ce qui peut l’être, ou prévenez ${prenom}.`
              : 'Avancez ce qui peut l’être, ou changez un plat tant que le menu n’est pas figé.'}
          </p>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          {p.rows.length > 0 ? (
            <section className="panel overflow-hidden" aria-labelledby="deroule-session">
              <div className="panel-head pb-3">
                <h2 id="deroule-session" className="panel-title flex items-center gap-1.5">
                  Heure par heure
                  <InfoPopover label="Comment ce plan est-il fait ?">
                    Artemis range les étapes de vos recettes pour cuisiner plusieurs plats à la
                    fois, avec un four et deux plaques au plus. Touchez un plat pour ouvrir sa
                    fiche.
                  </InfoPopover>
                </h2>
              </div>
              <ol className="divide-y divide-[var(--line)] border-t border-[var(--line)]">
                {p.rows.map((l, i) => (
                  <Etape
                    key={i}
                    ligne={l}
                    onFiche={
                      l.dishId
                        ? () => setFiche({ dishId: l.dishId!, nom: l.dish ?? 'ce plat' })
                        : undefined
                    }
                  />
                ))}
              </ol>
            </section>
          ) : (
            <Card>
              <p className="text-sm leading-relaxed text-ink-mid">
                Pas encore de plan : les plats de cette prestation n’ont pas d’étapes dans leur
                recette. Ajoutez-les, le plan se fera tout seul.
              </p>
            </Card>
          )}

          <aside className="space-y-5">
            {p.bring.length > 0 && (
              <Card title="À apporter">
                <p className="-mt-2 text-sm leading-relaxed text-ink-mid">
                  {direApporter(p.bring, prenom)}.
                </p>
              </Card>
            )}
            <div className="hidden lg:block">
              <Demarrer booking={m} />
            </div>
          </aside>
        </div>

        <BarreBasse className="empty:hidden">
          <Demarrer booking={m} />
        </BarreBasse>
      </div>

      <RecipeSheetDialog
        missionId={m.id}
        status={m.status}
        dish={fiche}
        reference={m.reference}
        onClose={() => setFiche(null)}
      />
    </ChefPage>
  )
}

function Etape({ ligne, onFiche }: { ligne: Ligne; onFiche?: () => void }) {
  const contenu = (
    <>
      <span className="w-[4.5rem] shrink-0 text-sm font-semibold tabular-nums text-navy">
        {heureDite(ligne.at, true)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm leading-snug text-navy">{direLigne(ligne)}</span>
        {ligne.detail && (
          <span className="mt-0.5 block text-[13px] leading-snug text-ink-mid">{ligne.detail}</span>
        )}
      </span>
    </>
  )
  const forme = 'flex w-full items-start gap-3 px-5 py-3 text-left lg:px-6'
  return (
    <li>
      {onFiche ? (
        <button
          type="button"
          onClick={onFiche}
          className={cn(forme, 'transition-colors hover:bg-cream-soft')}
        >
          {contenu}
        </button>
      ) : (
        <div className={forme}>{contenu}</div>
      )}
    </li>
  )
}

/** Rappelées en tête du plan : on le lit en cuisinant. */
function Allergies({ booking }: { booking: Booking }) {
  const allergens = useAllergens()
  if (!booking.allergies?.length) return null
  return (
    <p className="flex items-start gap-2.5 rounded-2xl bg-[var(--bad-soft)] px-4 py-3 text-sm font-semibold text-[var(--bad-ink)]">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      Allergies : {booking.allergies.map((a) => refLabel(allergens, a)).join(', ')}
    </p>
  )
}

/** « Démarrer la session » pointe l'arrivée : c'est la même étape que sur la prestation. */
function Demarrer({ booking: m }: { booking: Booking }) {
  const [ouvert, setOuvert] = useState(false)
  const [maintenant] = useState(() => Date.now())
  const etape = nextTransition({ ...m, status: 'shopping' })

  if (m.status === 'cooking') {
    return (
      <p className="text-center text-sm text-ink-mid">
        Session démarrée{m.arrivedAt ? ` à ${heureDite(m.arrivedAt)}` : ''}.
      </p>
    )
  }
  if (!['confirmed', 'shopping'].includes(m.status) || sessionStepsClosed(m) || !etape) return null
  const ouvre = new Date(m.startsAt).getTime() - AVANCE_MS
  const tropTot = maintenant < ouvre

  return (
    <>
      <button
        type="button"
        onClick={() => setOuvert(true)}
        disabled={tropTot}
        className="btn btn-amber w-full"
      >
        Démarrer la session
      </button>
      {tropTot && (
        <p className="mt-2 text-center text-[13px] tabular-nums text-ink-mid">
          Possible {jourDit(m.startsAt)} dès {heureDite(new Date(ouvre).toISOString())}.
        </p>
      )}
      <EtapeDialog
        booking={m}
        etape={ouvert ? { ...etape, label: 'Démarrer la session' } : null}
        onClose={() => setOuvert(false)}
      />
    </>
  )
}
