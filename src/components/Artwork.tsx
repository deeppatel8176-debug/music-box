import { Music2 } from 'lucide-react'
import { artSrc } from '../utils/format'

export function Artwork({
  path,
  alt,
  className = 'h-10 w-10'
}: {
  path?: string | null
  alt: string
  className?: string
}) {
  const src = artSrc(path)
  if (!src) {
    return (
      <div
        className={`${className} flex items-center justify-center rounded-md bg-brand-100 text-brand-700 dark:bg-slate-700 dark:text-slate-200`}
      >
        <Music2 className="h-5 w-5" />
      </div>
    )
  }
  return <img src={src} alt={alt} className={`${className} rounded-md object-cover`} />
}
