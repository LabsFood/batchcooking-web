'use client'

/** Un interrupteur : une pilule qui dit « oui » ou « non », pas une case. */
export function Interrupteur({
  on,
  onChange,
  label,
  disabled,
}: {
  on: boolean
  onChange: (on: boolean) => void
  /** Ce que l'interrupteur règle, pour les lecteurs d'écran. */
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      // La zone cliquable déborde du dessin (Fitts), le dessin reste discret.
      className={`hit relative inline-flex h-[22px] w-10 shrink-0 items-center rounded-full transition-colors duration-150 disabled:opacity-50 ${
        on ? 'bg-mint-ink' : 'bg-[#C9D3DC]'
      }`}
    >
      <span
        aria-hidden
        // déplacement : glisse en 150 ms, courbe d'interface
        className={`h-[18px] w-[18px] rounded-full bg-white shadow-sm transition-transform duration-150 ${
          on ? 'translate-x-5' : 'translate-x-0.5'
        }`}
      />
    </button>
  )
}
