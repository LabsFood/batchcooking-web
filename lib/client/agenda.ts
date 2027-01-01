import type { Booking } from '@/lib/api/bookings'

/*
 * « Ajouter à mon agenda » (MajorD, 01/01) : le calendrier de l'appareil s'ouvre, sans
 * fichier à télécharger. Aucun appareil ne laisse un site ajouter l'évènement seul : le
 * client confirme toujours. Mêmes titre, lieu et détail que `calendar-feed.service.ts`
 * côté API.
 */

type Session = Pick<Booking, 'reference' | 'startsAt' | 'endsAt' | 'addressLine' | 'city' | 'chef'>

const evenement = (b: Session) => ({
  titre: `Batch cooking · ${b.chef?.displayName ?? 'Lab’s Food'}`,
  lieu: b.addressLine ?? b.city ?? '',
  detail: b.reference ?? '',
})

/** `20270116T080000Z`, en temps universel. */
const compact = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, '')

function parametresGoogle(b: Session) {
  const e = evenement(b)
  return new URLSearchParams({
    action: 'TEMPLATE',
    text: e.titre,
    dates: `${compact(b.startsAt)}/${compact(b.endsAt)}`,
    location: e.lieu,
    details: e.detail,
  })
}

/** L'évènement prérempli dans Google Agenda, au navigateur. */
export const lienGoogle = (b: Session) =>
  `https://calendar.google.com/calendar/render?${parametresGoogle(b)}`

/**
 * La même chose dans l'application Google Agenda d'Android, qui ne déclare que
 * `www.google.com/calendar/event`. Sans elle, Chrome ouvre `browser_fallback_url`.
 */
export const lienAndroid = (b: Session) =>
  `intent://www.google.com/calendar/event?${parametresGoogle(b)}` +
  '#Intent;scheme=https;package=com.google.android.calendar;' +
  `S.browser_fallback_url=${encodeURIComponent(lienGoogle(b))};end`

/** L'évènement prérempli dans Outlook, au navigateur. */
export function lienOutlook(b: Session) {
  const e = evenement(b)
  return `https://outlook.live.com/calendar/0/action/compose?${new URLSearchParams({
    rru: 'addevent',
    subject: e.titre,
    startdt: new Date(b.startsAt).toISOString(),
    enddt: new Date(b.endsAt).toISOString(),
    location: e.lieu,
    body: e.detail,
  })}`
}
