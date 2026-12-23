import { redirect } from 'next/navigation'

/** La fiche de conservation est devenue « Mon frigo » : les anciens liens y mènent. */
export default function ConservationPage() {
  redirect('/espace-client/frigo')
}
