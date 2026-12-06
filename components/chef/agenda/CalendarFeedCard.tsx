'use client'

import { useState } from 'react'
import { CalendarDays, CalendarPlus, Check, Copy, Loader2 } from 'lucide-react'
import { Card } from '@/components/chef/ChefPage'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { useToast } from '@/components/shared/Toaster'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import {
  useCalendarFeed,
  useCreateCalendarFeed,
  useDeleteCalendarFeed,
} from '@/lib/api/agenda'
import { quandCourt } from '@/components/chef/prestation/outils'

/* ─────────────────────────────────────────────────────────────────────────────
   Dans mon calendrier (06/12, N° 17).

   Plus de mot « flux » : un bouton qui dit ce qu’il fait, puis un bouton par
   calendrier. Le lien n’est rendu par l’API qu’à sa création : les boutons
   Google, Apple et Outlook ne s’affichent donc que juste après. À la visite
   suivante, on dit si un calendrier lit le lien, et « Ajouter à un autre
   calendrier » en fabrique un nouveau (l’ancien cesse alors de marcher : on
   prévient avant).
   ───────────────────────────────────────────────────────────────────────────── */

const NOM = 'Lab’s Food · Prestations'

/** Les pages d’abonnement de chaque calendrier, à partir du lien `https://….ics`. */
function abonnements(lien: string) {
  const webcal = lien.replace(/^https?:/, 'webcal:')
  return [
    {
      nom: 'Google Agenda',
      appareils: 'Android, Gmail, ordinateur',
      href: `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`,
    },
    { nom: 'Apple Calendrier', appareils: 'iPhone, iPad, Mac', href: webcal },
    {
      nom: 'Outlook',
      appareils: 'Outlook.com, Microsoft 365',
      href: `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(
        lien,
      )}&name=${encodeURIComponent(NOM)}`,
    },
  ]
}

export function CalendarFeedCard() {
  const toast = useToast()
  const query = useCalendarFeed()
  const creer = useCreateCalendarFeed()
  const supprimer = useDeleteCalendarFeed()
  /** L’API ne remontre jamais le lien : on le garde le temps de la visite. */
  const [lien, setLien] = useState<string | null>(null)
  const [aRevoquer, setARevoquer] = useState(false)
  const [aRemplacer, setARemplacer] = useState(false)

  const f = query.data
  const fabriquer = (apres?: () => void) =>
    creer.mutate(undefined, {
      onSuccess: (r) => {
        setLien(r.url ?? null)
        apres?.()
      },
      onError: () => toast.error('Le lien n’a pas pu être créé', 'Réessayez dans un instant.'),
    })

  return (
    <Card
      title="Dans mon calendrier"
      action={
        f?.enabled ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-mint px-2.5 py-1 text-[11px] font-semibold text-mint-ink">
            <Check className="h-3 w-3" aria-hidden /> Activé
          </span>
        ) : undefined
      }
    >
      {query.isPending ? (
        <SkeletonGroup>
          <Skeleton className="h-10 rounded-xl" />
        </SkeletonGroup>
      ) : lien ? (
        <>
          <p className="text-[13px] leading-relaxed text-ink-mid">
            Choisissez votre calendrier : il s’ouvre et vous demande de confirmer
            l’abonnement.
          </p>
          <ul className="mt-3 space-y-2">
            {abonnements(lien).map((c) => (
              <li key={c.nom}>
                <a
                  href={c.href}
                  target={c.href.startsWith('webcal:') ? undefined : '_blank'}
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-xl border border-[rgba(31,42,55,0.14)] bg-white px-3 py-2.5 transition-colors hover:border-[rgba(31,42,55,0.28)] hover:bg-cream-soft"
                >
                  <span
                    aria-hidden
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cream-soft text-navy"
                  >
                    <CalendarDays className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-navy">{c.nom}</span>
                    <span className="block text-xs text-ink-soft">{c.appareils}</span>
                  </span>
                  <span className="text-[13px] font-semibold text-amber-ink">Ajouter</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs font-semibold text-navy">
            Une autre application ? Copiez votre lien
          </p>
          <div className="mt-1.5 flex gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-cream-soft px-3 py-2.5 text-xs text-ink-mid">
              {lien}
            </code>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(lien)
                toast.success('Lien copié')
              }}
              className="btn btn-outline shrink-0 text-xs"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden /> Copier
            </button>
          </div>
          <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
            Ce lien est personnel : ne le partagez pas. Il ne sera plus affiché une fois
            cette page quittée.{' '}
            <button
              type="button"
              onClick={() => setARevoquer(true)}
              className="font-semibold text-amber-ink underline underline-offset-2 hover:text-navy"
            >
              Désactiver
            </button>{' '}
            coupe l’accès partout.
          </p>
        </>
      ) : f?.enabled ? (
        <>
          <p className="text-[13px] leading-relaxed text-ink-mid">
            {f.synced
              ? `Votre calendrier reçoit vos prestations${
                  f.lastFetchedAt ? ` (dernière mise à jour le ${quandCourt(f.lastFetchedAt)})` : ''
                }.`
              : 'Le lien est prêt, mais aucun calendrier ne l’a encore lu ces sept derniers jours.'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setARemplacer(true)}
              disabled={creer.isPending}
              className="btn btn-outline text-xs"
            >
              <CalendarPlus className="h-3.5 w-3.5" aria-hidden />
              Ajouter à un autre calendrier
            </button>
            <button
              type="button"
              onClick={() => setARevoquer(true)}
              className="btn text-xs text-ink-mid hover:text-red-700"
            >
              Désactiver
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-[13px] leading-relaxed text-ink-mid">
            Vos prestations apparaissent dans le calendrier de votre téléphone ou de votre
            ordinateur, et se mettent à jour seules si une prestation est déplacée ou
            annulée.
          </p>
          <button
            type="button"
            onClick={() => fabriquer()}
            disabled={creer.isPending}
            className="btn btn-primary mt-3 w-full justify-center text-sm"
          >
            {creer.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            Afficher mes prestations dans mon calendrier
          </button>
          <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
            Dans un sens seulement : ce que vous notez dans votre calendrier ne bloque pas
            votre agenda Lab’s Food.
          </p>
        </>
      )}

      <ConfirmDialog
        open={aRemplacer}
        onClose={() => setARemplacer(false)}
        onConfirm={() => fabriquer(() => setARemplacer(false))}
        pending={creer.isPending}
        title="Ajouter à un autre calendrier ?"
        lead="Un nouveau lien est créé pour l’ajouter. L’ancien cesse de fonctionner : un calendrier déjà abonné ne recevra plus vos prestations."
        detail="Pour le garder aussi, ajoutez-y le nouveau lien."
        confirmLabel="Créer un nouveau lien"
      />

      <ConfirmDialog
        open={aRevoquer}
        onClose={() => setARevoquer(false)}
        onConfirm={() =>
          supprimer.mutate(undefined, {
            onSuccess: () => {
              setARevoquer(false)
              setLien(null)
              toast.success('Calendrier déconnecté')
            },
            onError: () => toast.error('La désactivation n’a pas abouti', 'Réessayez dans un instant.'),
          })
        }
        pending={supprimer.isPending}
        tone="danger"
        title="Désactiver ?"
        lead="Vos calendriers cesseront de recevoir vos prestations, et le lien actuel ne fonctionnera plus."
        detail="Vous pourrez le réactiver à tout moment : ce sera un autre lien."
        confirmLabel="Désactiver"
      />
    </Card>
  )
}
