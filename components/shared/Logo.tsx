'use client'

import Image from 'next/image'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import BonnetNoel, { useFetes } from '@/components/shared/BonnetNoel'

type LogoProps = {
  variant?: 'default' | 'white' | 'mark-only'
  size?: 'sm' | 'md' | 'lg'
  className?: string
  href?: string | null
  /** « Batch Cooking » en ambre (barre marine de l'espace chef). */
  accent?: boolean
  /** Pendant les fêtes, la toque laisse place au bonnet de Noël (barre du haut). */
  noel?: boolean
}

const SIZES = {
  sm: { mark: 32, text: 'text-base' },
  md: { mark: 44, text: 'text-xl' },
  lg: { mark: 64, text: 'text-2xl' },
}

export default function Logo({
  variant = 'default',
  size = 'md',
  className,
  href = '/',
  accent = false,
  noel = false,
}: LogoProps) {
  const fetes = useFetes()
  const bonnet = noel && fetes
  const { mark, text } = SIZES[size]
  const isWhite = variant === 'white'

  const inner = (
    <span className={cn('group inline-flex items-center gap-2.5 leading-none', className)}>
      <span
        className="relative flex-shrink-0"
        style={{ width: mark, height: mark }}
      >
        <Image
          src="/LogoOrange.png"
          alt="Lab's Food"
          fill
          priority
          sizes={`${mark}px`}
          className={cn(
            'object-contain',
            isWhite && 'brightness-0 invert',
            // La toque occupe la moitié haute de l'image.
            bonnet && '[clip-path:inset(49%_0_0_0)]',
          )}
        />
        {bonnet && <BonnetNoel />}
      </span>
      {variant !== 'mark-only' && (
        <span className="flex flex-col leading-none">
          <span
            className={cn(
              'font-display font-bold tracking-tight',
              text,
              isWhite ? 'text-white' : 'text-terra',
            )}
          >
            Lab&apos;s Food
          </span>
          <span
            className={cn(
              ' mt-1 tracking-[0.12em] uppercase',
              size === 'sm' ? 'text-[8px]' : 'text-[9px]',
              accent ? 'text-amber' : isWhite ? 'text-white/55' : 'text-ink-soft',
            )}
          >
            Batch Cooking
          </span>
        </span>
      )}
    </span>
  )

  if (!href) return inner
  return <Link href={href}>{inner}</Link>
}
