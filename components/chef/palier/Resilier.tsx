'use client'

import { useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Layers2, PauseCircle, type LucideIcon } from 'lucide-react'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { useToast } from '@/components/shared/Toaster'
import {
  useChangePreview,
  useChangeSubscription,
  type ChefSubscription,
} from '@/lib/api/chef-subscription'
import { apiMessage } from '@/lib/api/messages'
import { PauseDialog } from './PauseDialogs'
import { jour, palierDe, taux } from './format'

const PAGE = '/espace-chef/remuneration'

/** Avant de résilier : la pause d'abord, puis la résiliation, qui garde le compte. */
export default function Resilier({ sub }: { sub: ChefSubscription }) {
  const router = useRouter()
  const [ouvert, setOuvert] = useState<'pause' | 'resilier' | null>(null)
  const pilote = palierDe(sub, 'tier_1')
  const fermer = () => setOuvert(null)

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <Option
          Icon={PauseCircle}
          titre="Mettre en pause"
          bouton={
            <button
              type="button"
              onClick={() => setOuvert('pause')}
              className="btn btn-primary w-full justify-center text-xs"
            >
              Mettre en pause
            </button>
          }
        >
          Votre vitrine est masquée et rien n’est prélevé. Vous reprenez quand vous voulez.
        </Option>
        <Option
          Icon={Layers2}
          titre={`Résilier et rester en ${pilote?.tierLabel ?? 'palier gratuit'}`}
          bouton={
            <button
              type="button"
              onClick={() => setOuvert('resilier')}
              className="btn btn-outline w-full justify-center !border-red-600 text-xs !text-red-700"
            >
              Résilier mon abonnement
            </button>
          }
        >
          Vous gardez votre compte et restez visible, sans abonnement.
          {pilote && ` La commission passe à ${taux(pilote.commissionBps)}.`}
        </Option>
      </div>
      <PauseDialog
        sub={sub}
        open={ouvert === 'pause'}
        onClose={fermer}
        onDone={() => router.push(PAGE)}
      />
      {ouvert === 'resilier' && <ResilierDialog sub={sub} onClose={fermer} />}
    </>
  )
}

function ResilierDialog({ sub, onClose }: { sub: ChefSubscription; onClose: () => void }) {
  const toast = useToast()
  const router = useRouter()
  const apercu = useChangePreview({ tier: 'tier_1' })
  const resilier = useChangeSubscription()
  const pilote = palierDe(sub, 'tier_1')
  const p = apercu.data

  const effet = !p
    ? null
    : p.at === null
      ? 'Effet immédiat.'
      : sub.subscription?.commitmentEndsAt === p.at
        ? `Effet le ${jour(p.at)}, à la fin de votre engagement. Les mensualités continuent jusque-là.`
        : `Effet le ${jour(p.at)}, à la fin du mois déjà payé.`

  return (
    <ConfirmDialog
      open
      onClose={onClose}
      onConfirm={() =>
        resilier.mutate(
          { tier: 'tier_1' },
          {
            onSuccess: () => {
              toast.success(p?.at ? 'Résiliation programmée' : 'Abonnement résilié')
              router.push(PAGE)
            },
          },
        )
      }
      pending={resilier.isPending}
      disabled={!p}
      error={
        resilier.isError
          ? apiMessage(resilier.error)
          : apercu.isError
            ? apiMessage(apercu.error)
            : null
      }
      tone="danger"
      title={`Résilier votre abonnement ${sub.tierLabel} ?`}
      points={[
        ...(pilote
          ? [
              `Votre commission passera de ${taux(sub.commissionBps)} à ${taux(pilote.commissionBps)}.`,
            ]
          : []),
        ...(effet ? [effet] : []),
      ]}
      confirmLabel="Résilier mon abonnement"
      cancelLabel="Garder mon abonnement"
    />
  )
}

function Option({
  Icon,
  titre,
  bouton,
  children,
}: {
  Icon: LucideIcon
  titre: string
  bouton: ReactNode
  children: ReactNode
}) {
  return (
    <section className="flex flex-col rounded-2xl border border-[color:var(--line-strong)] bg-paper p-5">
      <h2 className="flex items-center gap-2.5 font-display text-lg font-bold leading-tight text-navy">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-soft text-amber-ink">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        {titre}
      </h2>
      <p className="mb-3 mt-3 flex-1 text-[13px] leading-relaxed text-ink-mid">{children}</p>
      {bouton}
    </section>
  )
}
