import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import {
  DOC_STATUS_LABEL as API_DOC_STATUS_LABEL,
  DOSSIER_LABEL,
  type ChefDocument,
  type DossierStatus,
} from '@/lib/api/chef-documents'
import { Skeleton, SkeletonCard, SkeletonGroup } from '@/components/shared/Skeleton'
import { cn } from '@/lib/utils'

/** Ce que le batch cooker doit retenir de son dossier, en une phrase. */
const DOSSIER_LEAD: Record<DossierStatus, string> = {
  draft: 'Vos pièces obligatoires n’ont pas encore été déposées.',
  incomplete: 'Une pièce obligatoire manque ou a été refusée.',
  reviewing: 'Tout est déposé, notre équipe vérifie — 48 h ouvrées.',
  'awaiting-registration': 'Il ne manque que votre immatriculation.',
  validated: 'Dossier complet. Pensez aux échéances de vos pièces.',
  suspended: 'Une pièce a expiré : votre vitrine est hors ligne.',
  disabled: 'Votre compte a été désactivé par notre équipe.',
}

/** Un dossier qui bloque se voit ; un dossier qui avance se lit. */
const DOSSIER_URGENT = new Set<DossierStatus>(['incomplete', 'suspended', 'disabled'])

/**
 * État du dossier. Le libellé porte l'information, pas une pastille collée à
 * un surtitre : on lit l'état, puis ce qu'il implique, puis ce qu'il reste.
 *
 * Un dossier validé ne s'affiche pas : un bandeau qui répète « tout va bien »
 * devient du bruit en trois jours.
 */
export function DossierCard({
  status,
  documents,
  loading,
  attendMiseEnLigne,
}: {
  status?: DossierStatus
  documents: ChefDocument[]
  loading: boolean
  /** `disabled` après approbation : une attente, pas une sanction. */
  attendMiseEnLigne?: boolean
}) {
  if (loading) {
    return (
      <SkeletonGroup>
        <SkeletonCard className="flex h-24 items-center gap-4">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-48 max-w-full" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <Skeleton className="h-10 w-32 rounded-xl" />
        </SkeletonCard>
      </SkeletonGroup>
    )
  }
  if (!status) return null

  const blocking = documents.filter((d) => d.family === 'blocking')
  const valid = blocking.filter((d) => d.status === 'valid').length
  const urgent = DOSSIER_URGENT.has(status) && !attendMiseEnLigne

  // La pièce qui coince, s'il y en a une : c'est elle qu'on va traiter.
  const stuck = documents.find(
    (d) => d.family === 'blocking' && (d.status === 'rejected' || d.status === 'expired'),
  )

  // Une pièce qui arrive à échéance est une tâche de l'accueil, pas un blocage.
  if (status === 'validated' && !stuck) return null

  return (
    <section className={cn('rounded-2xl p-5 lg:p-6', urgent ? 'bg-navy text-white' : 'panel')}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 max-w-prose">
          <h2
            className={cn(
              'font-display text-lg font-bold leading-tight',
              urgent ? 'text-white' : 'text-navy',
            )}
          >
            {attendMiseEnLigne
              ? 'Dossier approuvé, vitrine pas encore en ligne'
              : `Dossier ${DOSSIER_LABEL[status].toLowerCase()}`}
          </h2>
          <p className={cn('mt-1 text-sm leading-relaxed', urgent ? 'text-white/75' : 'text-ink-mid')}>
            {attendMiseEnLigne
              ? 'Vos pièces sont validées. Notre équipe relit votre vitrine avant de la rendre visible aux clients — vous n’avez rien à faire.'
              : DOSSIER_LEAD[status]}
          </p>
          {stuck?.reason && (
            <p
              className={cn(
                'mt-2 text-[0.8125rem] leading-relaxed',
                urgent ? 'text-amber' : 'text-[var(--bad-ink)]',
              )}
            >
              {stuck.label} — {API_DOC_STATUS_LABEL[stuck.status] ?? stuck.status} : {stuck.reason}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-5">
          {blocking.length > 0 && (
            <div>
              <p
                className={cn(
                  'font-display text-2xl font-bold leading-none tabular-nums',
                  urgent ? 'text-amber' : 'text-navy',
                )}
              >
                {valid}/{blocking.length}
              </p>
              <p className={cn('mt-1 text-xs', urgent ? 'text-white/60' : 'text-ink-soft')}>
                pièces obligatoires validées
              </p>
            </div>
          )}
          <Link
            href="/espace-chef/dossier"
            className={cn('btn', urgent ? 'btn-amber' : 'btn-outline')}
          >
            {status === 'validated' ? 'Voir mon dossier' : 'Compléter'}
            <ArrowRight className="icon-arrow h-4 w-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  )
}
