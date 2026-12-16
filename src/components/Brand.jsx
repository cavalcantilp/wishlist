export const SparkleIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
    <path d="M12 0c.6 6.2 5.8 11.4 12 12-6.2.6-11.4 5.8-12 12-.6-6.2-5.8-11.4-12-12C6.2 11.4 11.4 6.2 12 0z" />
  </svg>
)

/** Logotype : lampe dorée + « Wishlist » avec une étincelle sur le « i ». */
export function Brand({ size = 'md' }) {
  const big = size === 'lg'
  return (
    <span className={`flex items-center font-display font-bold tracking-tight text-ink ${big ? 'flex-col gap-3 text-4xl' : 'gap-2.5 text-[28px]'}`}>
      <img src={`${import.meta.env.BASE_URL}logo-lamp.png`} alt="" className={big ? 'h-24 w-auto' : 'h-9 w-auto'} />
      <span className="sr-only">Wishlist</span>
      {/* Le « i » de « list » est sans point (ı) : l'étincelle dorée prend la place du point. */}
      <span aria-hidden="true">
        Wishl
        <span className="relative">
          ı
          <SparkleIcon className="absolute top-[0.06em] left-1/2 size-[0.36em] -translate-x-1/2 text-gold" />
        </span>
        st
      </span>
    </span>
  )
}
