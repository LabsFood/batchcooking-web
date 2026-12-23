'use client'

import {
  LayoutDashboard,
  CalendarRange,
  CalendarHeart,
  MessageCircle,
  UserCircle2,
  ChefHat,
  ShoppingBasket,
  Plus,
  Settings,
  FileText,
  CreditCard,
  Landmark,
  BarChart3,
  Refrigerator,
} from 'lucide-react'
import { EspaceSidebar, type AccountLink, type NavGroup } from '@/components/espace/EspaceShell'
import { useUnreadCount } from '@/lib/api/messaging'
import { useMyBookings } from '@/lib/api/bookings'
import ReserveButton from '@/components/shared/ReserveButton'

/* ─────────────────────────────────────────────────────────────────────────────
   Navigation client : six entrées, conformément à l'architecture cible
   (§ 4.2 du brief).

   Les pastilles viennent de l'API. « Mes sessions » affichait un « 2 » écrit en
   dur, vrai ou non : elle compte maintenant les réservations qui attendent leur
   règlement, c'est-à-dire ce qui demande réellement un geste.
   ───────────────────────────────────────────────────────────────────────────── */

export const CLIENT_HOME = '/espace-client'

export const CLIENT_ACCOUNT_LINKS: AccountLink[] = [
  { href: '/espace-client/profil', label: 'Profil et goûts', Icon: UserCircle2 },
  { href: '/espace-client/parametres', label: 'Paramètres', Icon: Settings },
]

/** La navigation de l'espace client, avec ce qui attend sur chaque entrée. */
export function useClientNav(): NavGroup[] {
  const unread = useUnreadCount().data ?? 0
  const bookings = useMyBookings({ limit: 50 })
  const aRegler = (bookings.data?.data ?? []).filter(
    // Une demande (CGV V1) attend le batch cooker, pas un paiement : elle ne compte pas.
    (b) => b.status === 'pending' && !b.paidCents && !b.request && !b.proposal,
  ).length

  /*
   * Réorganisée le 07/12 : en tête l'accueil et la messagerie, sans titre
   * (on y revient de partout) ; puis « Réserver », la première chose qu'on
   * vient faire ; puis « Mon suivi », ce qui suit une réservation ; et le
   * compte, replié.
   */
  return [
    {
      items: [
        { href: CLIENT_HOME, label: 'Accueil', Icon: LayoutDashboard },
        { href: '/espace-client/messages', label: 'Messagerie', Icon: MessageCircle, count: unread },
      ],
    },
    {
      label: 'Réserver',
      items: [
        { href: '/espace-client/ma-semaine', label: 'Menu de la semaine', Icon: CalendarHeart },
        {
          href: '/espace-client/menus',
          label: 'Menus et plats',
          Icon: ChefHat,
          // La réservation n'a pas d'entrée propre : on y entre depuis une carte.
          aussi: ['/espace-client/reservation'],
        },
        { href: '/espace-client/personnalisation', label: 'Demande sur-mesure', Icon: FileText },
      ],
    },
    {
      label: 'Mon suivi',
      items: [
        {
          href: '/espace-client/commandes',
          label: 'Mes sessions',
          Icon: CalendarRange,
          count: aRegler,
        },
        { href: '/espace-client/frigo', label: 'Mon frigo', Icon: Refrigerator },
        { href: '/espace-client/courses', label: 'Ma liste de courses', Icon: ShoppingBasket },
      ],
    },
    {
      label: 'Mon compte',
      collapsible: true,
      items: [
        // `/compte/avance-immediate` a sa propre entrée : celle-ci ne s'allume que chez elle.
        { href: '/espace-client/compte', label: 'Adresses et paiement', Icon: CreditCard, exact: true },
        { href: '/espace-client/compte/avance-immediate', label: 'Avance immédiate', Icon: Landmark },
        { href: '/espace-client/profil', label: 'Profil et goûts', Icon: UserCircle2 },
        { href: '/espace-client/statistiques', label: 'Mes statistiques', Icon: BarChart3 },
        { href: '/espace-client/parametres', label: 'Paramètres', Icon: Settings },
      ],
    },
  ]
}

export default function DashboardSidebar() {
  const groups = useClientNav()

  return (
    <EspaceSidebar
      home={CLIENT_HOME}
      groups={groups}
      amberTitles
      settingsHref="/espace-client/parametres"
      footer={(repliee) => (
        <ReserveButton
          asChild
          href="/espace-client/menus?reserve=1"
          className={
            repliee
              ? 'flex h-10 w-10 items-center justify-center rounded-[0.625rem] bg-amber text-navy transition-colors hover:bg-[#F7AC2B] active:scale-[0.97]'
              : 'flex h-10 w-full items-center justify-center gap-2 rounded-[0.625rem] bg-amber px-3 text-sm font-semibold text-navy transition-colors hover:bg-[#F7AC2B] active:scale-[0.97]'
          }
        >
          <Plus className="h-4 w-4" aria-hidden />
          <span className={repliee ? 'sr-only' : undefined}>Nouvelle session</span>
        </ReserveButton>
      )}
    />
  )
}
