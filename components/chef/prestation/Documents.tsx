import { ClipboardList, FileText } from 'lucide-react'
import { Card } from '@/components/chef/ChefPage'
import { PaymentInvoiceList } from '@/components/shared/PaymentInvoiceList'
import type { Booking } from '@/lib/api/bookings'

/** Ce qui s'ouvre et s'exporte : la liste de courses, les fiches recettes, les factures. */
export function Documents({
  booking: m,
  onCourses,
  onFiche,
}: {
  booking: Booking
  onCourses: () => void
  onFiche: (dish: { dishId: string; nom: string }) => void
}) {
  return (
    <Card title="Documents">
      <ul className="space-y-2">
        <DocRow
          icon={<ClipboardList className="h-4 w-4" />}
          label="Liste de courses"
          detail="Calculée depuis vos recettes · modifiable"
          onClick={() => onCourses()}
        />
        {(m.meals ?? []).map((bm) => (
          <DocRow
            key={bm.mealId}
            icon={<FileText className="h-4 w-4" />}
            label={`Fiche — ${bm.name ?? 'plat'}`}
            detail={`${bm.portions.toLocaleString('fr-FR')} portions`}
            onClick={() => onFiche({ dishId: bm.mealId, nom: bm.name ?? 'ce plat' })}
          />
        ))}
      </ul>
      <div className="mt-3 empty:hidden">
        <PaymentInvoiceList side="chef" bookingId={m.id} heading="Factures" />
      </div>
    </Card>
  )
}

function DocRow({
  icon,
  label,
  detail,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  detail: string
  onClick: () => void
}) {
  return (
    <li>
      <button
        onClick={onClick}
        className="flex w-full items-center gap-3 rounded-xl border border-[rgba(31,42,55,0.08)] px-3 py-2.5 text-left transition-colors hover:border-[rgba(31,42,55,0.2)] hover:bg-cream-soft"
      >
        <span
          aria-hidden
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cream-soft text-navy"
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-navy">{label}</span>
          <span className="block text-xs text-ink-soft">{detail}</span>
        </span>
      </button>
    </li>
  )
}
