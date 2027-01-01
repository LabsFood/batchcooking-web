'use client'

import { usePathname } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { AlertBell } from '@/components/shared/AlertDrawer'
import { EspaceTopbar } from '@/components/espace/EspaceShell'
import { useClientAlerts } from './ClientSignals'
import { CLIENT_ACCOUNT_LINKS } from './DashboardSidebar'

const TITLES: Record<string, { title: string; sub?: string }> = {
  '/espace-client': { title: 'Accueil' },
  '/espace-client/commandes': {
    title: 'Mes sessions',
    sub: 'Vos prestations, à venir et passées.',
  },
  '/espace-client/menus': {
    title: 'Menus et plats',
    sub: 'Les cartes de la semaine de nos batch cookers.',
  },
  '/espace-client/ma-semaine': {
    title: 'Votre menu de la semaine',
    sub: 'Rempli avec les plats de votre batch cooker, à ajuster.',
  },
  '/espace-client/ma-semaine/courses': {
    title: 'Les courses de votre menu',
    sub: 'Rangées par rayon, avant de réserver.',
  },
  '/espace-client/ma-semaine/assistant': {
    title: 'Assistant menu',
    sub: 'Dites ce que vous voulez, Artemis ajuste le menu.',
  },
  '/espace-client/ma-semaine/reserver': {
    title: 'Passer à la réservation',
    sub: 'Votre menu est gardé, quel que soit votre choix.',
  },
  '/espace-client/reservation': {
    title: 'Réserver une session',
    sub: 'Le batch cooker, ses plats, la date.',
  },
  '/espace-client/courses': {
    title: 'Ma liste de courses',
    sub: 'Rangée par rayon.',
  },
  '/espace-client/personnalisation': {
    title: 'Demande sur-mesure',
    sub: 'Décrivez ce que vous voulez, un batch cooker vous répond avec un prix.',
  },
  '/espace-client/messages': {
    title: 'Messagerie',
    sub: 'Vos échanges avec vos batch cookers et avec le support.',
  },
  '/espace-client/profil': {
    title: 'Profil et goûts',
    sub: 'Préférences, allergies, foyer.',
  },
  '/espace-client/profil/artemis': {
    title: 'Ce qu’Artemis retient',
    sub: 'Vos goûts, d’où ils viennent, et de quoi les effacer.',
  },
  '/espace-client/compte': {
    title: 'Mon compte',
    sub: 'Adresses, moyens de paiement, rattachements.',
  },
  '/espace-client/compte/avance-immediate': {
    title: 'Avance immédiate',
    sub: 'Votre dossier URSSAF, à remplir une fois.',
  },
  '/espace-client/frigo': {
    title: 'Mon frigo',
    sub: 'Ce qu’il reste à manger, et jusqu’à quand.',
  },
  '/espace-client/parametres': {
    title: 'Paramètres',
    sub: 'Notifications, sécurité, données personnelles.',
  },
  '/espace-client/statistiques': {
    title: 'Mes statistiques',
    sub: 'Votre temps, votre budget, vos plats.',
  },
}

/** Une session régulière à confirmer : l'adresse porte son identifiant. */
const CONFIRMER = {
  title: 'Confirmer votre session',
  sub: 'Vos plats, vos accords, puis la demande part.',
}

/** « mardi 17 novembre » : le jour, dit comme sur un agenda. */
function aujourdhui() {
  const d = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' })
  return d.charAt(0).toUpperCase() + d.slice(1)
}

export default function DashboardTopbar() {
  const pathname = usePathname()
  const { user } = useAuth()
  const { alerts, loading } = useClientAlerts()

  const isDetail = /^\/espace-client\/[^/]+\/[^/]+/.test(pathname)
  const baseSegment = '/' + pathname.split('/').slice(1, 3).join('/')
  const meta =
    TITLES[pathname] ??
    (pathname.startsWith('/espace-client/commandes/confirmer/') ? CONFIRMER : undefined) ?? TITLES[isDetail ? baseSegment : pathname] ?? TITLES['/espace-client']

  const accueil = pathname === '/espace-client'
  const firstName = user?.name?.split(' ')[0] || ''

  return (
    <EspaceTopbar
      title={accueil && firstName ? `Bonjour ${firstName}` : meta.title}
      subtitle={accueil ? aujourdhui() : meta.sub}
      paletteLabel="Aller à une page…"
      accountLinks={CLIENT_ACCOUNT_LINKS}
      bell={
        // Ce qui demande une action, recalculé à chaque ouverture.
        <AlertBell alerts={alerts} loading={loading}>
          Ces points sont déduits de vos sessions, de vos devis et de votre
          profil de goûts.
        </AlertBell>
      }
    />
  )
}
