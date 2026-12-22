'use client'

import {
  LayoutDashboard,
  FileText,
  CalendarRange,
  CalendarDays,
  UtensilsCrossed,
  Carrot,
  Tag,
  Store,
  Wallet,
  Repeat,
  ShieldCheck,
  Settings,
  UserCircle2,
  MessageCircle,
  Star,
  LifeBuoy,
  Lock,
} from 'lucide-react'
import { nomPalier } from '@/components/chef/palier/format'
import { useMeProfile } from '@/lib/api/me-profile'
import type { ChefProfile } from '@/lib/api/types'
import {
  EspaceMobileNav,
  EspaceSidebar,
  EspaceTopbar,
  type AccountLink,
  type NavGroup,
  type NavItem,
} from '@/components/espace/EspaceShell'
import { AlertBell } from '@/components/shared/AlertDrawer'
import { useChefAlerts } from './ChefSignals'
import { useChefDocuments } from '@/lib/api/chef-documents'
import { useChefQuotes } from '@/lib/api/quotes'
import { useAllChefBookings } from '@/lib/api/bookings'
import { reponseAttendue } from '@/lib/sessions/chef'
import { useUnreadCount } from '@/lib/api/messaging'
import { openToCandidate, useChefApproved } from '@/lib/chef/approval'

/**
 * Navigation (réorganisée le 07/12, comme la console) : l'accueil seul en tête,
 * puis ce qui attend le batch cooker (« Pilotage »), toujours ouvert, puis des
 * groupes repliables. Un groupe replié montre la somme de ses pastilles.
 *
 * Aucune pastille n'est écrite ici : un compteur en dur dit « 2 » quand il n'y
 * a rien, et le chef apprend à ne plus le croire. Celles qui s'affichent sont
 * comptées à partir de l'API, dans `useNavCounts()`.
 */
export const CHEF_NAV = [
  {
    group: undefined,
    items: [{ href: '/espace-chef', label: 'Accueil', Icon: LayoutDashboard }],
  },
  {
    group: 'Pilotage',
    items: [
      { href: '/espace-chef/offres', label: 'Offres sur-mesure', Icon: FileText },
      { href: '/espace-chef/prestations', label: 'Prestations', Icon: CalendarRange },
      { href: '/espace-chef/agenda', label: 'Agenda', Icon: CalendarDays },
      { href: '/espace-chef/messagerie', label: 'Messagerie', Icon: MessageCircle },
      { href: '/espace-chef/litiges', label: 'Litiges et support', Icon: LifeBuoy },
    ],
  },
  {
    group: 'Mon offre',
    collapsible: true,
    defaultOpen: true,
    items: [
      { href: '/espace-chef/recettes', label: 'Menus et recettes', Icon: UtensilsCrossed },
      { href: '/espace-chef/ingredients', label: 'Mes ingrédients', Icon: Carrot },
      { href: '/espace-chef/tarifs', label: 'Mes tarifs', Icon: Tag },
    ],
  },
  {
    group: 'Relation',
    collapsible: true,
    items: [
      { href: '/espace-chef/vitrine', label: 'Ma vitrine', Icon: Store },
      { href: '/espace-chef/avis', label: 'Avis', Icon: Star },
    ],
  },
  {
    group: 'Mon argent',
    collapsible: true,
    items: [
      { href: '/espace-chef/revenus', label: 'Revenus et paiements', Icon: Wallet },
      { href: '/espace-chef/remuneration', label: 'Mode de rémunération', Icon: Repeat },
    ],
  },
  {
    group: 'Mon dossier',
    collapsible: true,
    items: [
      { href: '/espace-chef/dossier', label: 'Mon dossier', Icon: ShieldCheck },
      { href: '/espace-chef/parametres', label: 'Paramètres', Icon: Settings },
    ],
  },
] as const

const CHEF_HOME = '/espace-chef'
const MESSAGING_HREF = '/espace-chef/messagerie'

const CHEF_ACCOUNT_LINKS: AccountLink[] = [
  { href: '/espace-chef/profil', label: 'Mon profil', Icon: UserCircle2 },
  { href: '/espace-chef/dossier', label: 'Mon dossier', Icon: ShieldCheck },
  { href: '/espace-chef/parametres', label: 'Paramètres', Icon: Settings },
]

/**
 * Ce qui attend vraiment, par entrée de menu. Seules deux entrées ont de quoi
 * compter aujourd'hui : les propositions de Lab's Food, et les pièces du
 * dossier qui demandent une action. Les autres n'auront leur pastille que le
 * jour où elles auront leur endpoint.
 */
function useNavCounts(): Record<string, number> {
  const quotes = useChefQuotes()
  const docs = useChefDocuments()
  const unread = useUnreadCount().data ?? 0
  // Même requête que la page Prestations : le cache la partage.
  const { approved } = useChefApproved()
  const prestations = useAllChefBookings({ enabled: approved })

  // Les demandes sur-mesure qui attendent une réponse du batch cooker.
  const nOffres = (quotes.data ?? []).filter((q) =>
    ['submitted', 'in_review', 'declined'].includes(q.status),
  ).length

  const nPieces = (docs.data?.documents ?? []).filter(
    (d) =>
      d.status === 'rejected' ||
      d.status === 'expired' ||
      d.status === 'expiring' ||
      (d.status === 'missing' && d.required),
  ).length

  // Les demandes à accepter et les reports à répondre (refonte du 01/12).
  const nPrestations = (prestations.data ?? []).filter(reponseAttendue).length

  return {
    '/espace-chef/offres': nOffres,
    '/espace-chef/prestations': nPrestations,
    '/espace-chef/dossier': nPieces,
    [MESSAGING_HREF]: unread,
  }
}

/** La navigation du batch cooker : ses pastilles, et ce qui reste fermé avant validation. */
function useChefNav(): { groups: NavGroup[]; candidate: boolean; palier?: string } {
  const counts = useNavCounts()
  const profil = useMeProfile().data
  const tierLabel =
    profil?.profileType === 'chef' ? (profil.profile as ChefProfile | null)?.tierLabel : undefined
  const { candidate } = useChefApproved()

  const groups: NavGroup[] = CHEF_NAV.map((g) => ({
    label: g.group,
    collapsible: 'collapsible' in g ? g.collapsible : undefined,
    defaultOpen: 'defaultOpen' in g ? g.defaultOpen : undefined,
    items: g.items.map((i) => ({
      ...i,
      count: counts[i.href] ?? 0,
      // Fermée tant que le dossier n'est pas validé.
      locked: candidate && !openToCandidate(i.href),
    })),
  }))

  return { groups, candidate, palier: tierLabel && nomPalier(tierLabel) }
}

/** Ce que le menu grisé veut dire, au-dessus des entrées. */
function LockedNote() {
  return (
    <p className="mb-4 flex items-start gap-2 rounded-xl bg-white/[0.06] px-3 py-2.5 text-xs leading-relaxed text-white/75">
      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber" aria-hidden />
      Le reste de votre espace s’ouvre dès que l’équipe a validé votre dossier.
    </p>
  )
}

/* ── Barre latérale ───────────────────────────────────────────────────────── */

export function ChefSidebar() {
  const { groups, candidate, palier } = useChefNav()

  return (
    <EspaceSidebar
      home={CHEF_HOME}
      groups={groups}
      note={candidate ? <LockedNote /> : undefined}
      accent
      settingsHref="/espace-chef/parametres"
      statut={palier}
    />
  )
}

/* ── Barre basse mobile (mobile-first § 8) ────────────────────────────────── */

export function ChefMobileNav() {
  const { groups, candidate, palier } = useChefNav()
  const toutes = groups.flatMap((g) => g.items)
  const entree = (href: string, label: string): NavItem => {
    const source = toutes.find((i) => i.href === href)!
    return { ...source, label }
  }

  /*
   * Un batch cooker validé ouvre son espace pour ses demandes et ses
   * prestations. Avant validation, ces pages sont fermées : la barre montre
   * alors ce qu'il peut réellement faire, au lieu de quatre cases grisées.
   */
  const items = candidate
    ? [
        entree('/espace-chef/dossier', 'Dossier'),
        entree(MESSAGING_HREF, 'Messages'),
        entree('/espace-chef/litiges', 'Support'),
        entree('/espace-chef/parametres', 'Réglages'),
      ]
    : [
        entree(CHEF_HOME, 'Accueil'),
        entree('/espace-chef/offres', 'Offres'),
        entree('/espace-chef/prestations', 'Prestations'),
        entree(MESSAGING_HREF, 'Messages'),
      ]

  return (
    <EspaceMobileNav
      home={CHEF_HOME}
      items={items}
      groups={groups}
      note={candidate ? <LockedNote /> : undefined}
      accountLinks={CHEF_ACCOUNT_LINKS}
      accountHint
      accent
      statut={palier}
    />
  )
}

/* ── Barre haute ──────────────────────────────────────────────────────────── */

export function ChefTopbar({ title, subtitle }: { title: string; subtitle?: string }) {
  const { alerts, loading } = useChefAlerts()

  return (
    <EspaceTopbar
      title={title}
      subtitle={subtitle}
      paletteLabel="Un plat, un menu, une pièce…"
      accountLinks={CHEF_ACCOUNT_LINKS}
      accountHint
      bell={
        // Ce qui demande une action, recalculé à chaque ouverture.
        <AlertBell alerts={alerts} loading={loading}>
          Ces points sont déduits de votre dossier, de vos plats et de vos
          propositions.
        </AlertBell>
      }
    />
  )
}
