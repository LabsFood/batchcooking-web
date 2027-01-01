import Image from 'next/image'
import Logo from '@/components/shared/Logo'

/** La carte cadeau, comme dans l'e-mail et le PDF. Le montant suit la saisie. */
export function CarteVisuel({ montant, expire }: { montant: string; expire: string }) {
  return (
    <div className="relative aspect-[1.7] w-full overflow-hidden rounded-3xl bg-navy p-6 text-white">
      <Image
        src="/email/mascotte-marine.png"
        alt=""
        width={400}
        height={400}
        className="absolute right-[-5%] top-1/2 h-[74%] w-auto max-w-none -translate-y-1/2 opacity-[0.24] brightness-0 invert"
      />
      <div className="relative flex h-full flex-col justify-between">
        <div className="flex items-start justify-between">
          <Logo variant="white" size="sm" href={null} />
          <span className="text-xs font-semibold text-white/80">Carte cadeau</span>
        </div>
        <div>
          <p className="font-display text-[44px] font-bold leading-none tabular-nums text-amber">
            {montant}
          </p>
          <div className="mt-2.5 flex items-end justify-between gap-3">
            <p className="text-[13px] font-medium text-white/90">de batch cooking à domicile</p>
            <p className="shrink-0 text-right leading-tight">
              <span className="block text-[10px] text-white/80">Expire le</span>
              <span className="font-mono text-[14px] text-white">{expire}</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
