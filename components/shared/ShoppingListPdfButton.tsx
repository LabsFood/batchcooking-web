'use client'

import { Download, Loader2 } from 'lucide-react'
import { useToast } from '@/components/shared/Toaster'
import { apiMessage } from '@/lib/api/messages'
import { useShoppingListPdf } from '@/lib/api/bookings'

/**
 * « Télécharger en PDF » (06/12) : la liste de courses mise en page par l'API, la
 * même pour le client et le batch cooker. Remplace l'export `.txt`.
 */
export function ShoppingListPdfButton({
  missionId,
  reference,
  disabled,
  title,
  className = 'btn btn-outline text-sm disabled:opacity-50',
}: {
  missionId: string
  reference?: string | null
  disabled?: boolean
  title?: string
  className?: string
}) {
  const toast = useToast()
  const pdf = useShoppingListPdf()
  return (
    <button
      type="button"
      disabled={disabled || pdf.isPending}
      title={title}
      onClick={() =>
        pdf.mutate(
          { missionId, reference },
          {
            onError: (e) =>
              toast.error('La liste n’a pas pu être téléchargée', apiMessage(e, 'Réessayez dans un instant.')),
          },
        )
      }
      className={className}
    >
      {pdf.isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      ) : (
        <Download className="h-4 w-4" aria-hidden />
      )}
      PDF
    </button>
  )
}
