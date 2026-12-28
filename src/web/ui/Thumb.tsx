import { Icon } from './Icon'

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join('')

/** The square image of a listed record. Without one: the initials of `name`, or an icon. */
export function Thumb({ imageId, name }: { imageId?: string | null; name?: string }) {
  if (imageId) {
    // Decorative: the record's name is always next to it.
    return <img className="thumb" src={`/api/images/${imageId}/thumbnail`} alt="" loading="lazy" />
  }
  return (
    <span className="thumb empty" aria-hidden="true">
      {name ? initials(name) : <Icon name="image" />}
    </span>
  )
}
