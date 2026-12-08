import { AlertCircle } from 'lucide-react'
import { Note } from '@/components/chef/application/fields'
import { NO_SAP_CONTACT_EMAIL, NO_SAP_MESSAGE } from '@/lib/chef/application'

/** Ni déclaration SAP, ni coopérative : pas d'embarquement, l'adresse de contact en clair. */
export function NoSapNote() {
  return (
    <Note tone="amber" icon={<AlertCircle className="h-4 w-4" />}>
      {NO_SAP_MESSAGE} Écrivez-nous à{' '}
      <a href={`mailto:${NO_SAP_CONTACT_EMAIL}`} className="font-semibold underline underline-offset-2">
        {NO_SAP_CONTACT_EMAIL}
      </a>{' '}
      : nous vous expliquons comment l’obtenir.
    </Note>
  )
}
