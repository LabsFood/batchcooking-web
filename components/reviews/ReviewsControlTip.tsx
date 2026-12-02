import Link from 'next/link'
import { InfoPopover } from '@/components/shared/InfoPopover'

/**
 * Le « ? » à côté de la note (Code de la consommation, D111-17) : comment les
 * avis sont contrôlés, en deux phrases, et le lien vers la réponse complète de
 * la FAQ.
 */
export function ReviewsControlTip() {
  return (
    <InfoPopover label="Comment les avis sont-ils contrôlés ?" icon="help">
      Seul un client dont la prestation a été réservée et payée sur Lab’s Food peut laisser un
      avis, une fois, dans les 30 jours. Aucun avis n’est rémunéré ni trié selon sa note : ils
      sont classés du plus récent au plus ancien.
      <Link
        href="/faq#avis-controles"
        className="mt-1.5 block font-semibold text-navy underline underline-offset-2"
      >
        En savoir plus sur le contrôle des avis
      </Link>
    </InfoPopover>
  )
}
