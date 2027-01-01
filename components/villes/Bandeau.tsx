/** Le bandeau marine d'une page d'orientation (« Nos villes », « Plan du site »). */
export default function Bandeau({ titre, texte }: { titre: string; texte: string }) {
  return (
    <section
      className="bg-navy py-12 text-white lg:py-16"
      style={{
        background:
          'radial-gradient(110% 90% at 90% 0%, rgba(243,156,18,0.18) 0%, rgba(44,62,80,0) 55%), linear-gradient(105deg, #1F2D3D 0%, #2C3E50 100%)',
      }}
    >
      <div className="container-xl">
        <h1
          className="max-w-3xl font-display font-bold leading-[1.05] text-white [text-wrap:balance]"
          style={{ fontSize: 'clamp(2.1rem, 4.6vw, 3.5rem)', letterSpacing: '-0.02em' }}
        >
          {titre}
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-white/75 [text-wrap:pretty]">
          {texte}
        </p>
      </div>
    </section>
  )
}
