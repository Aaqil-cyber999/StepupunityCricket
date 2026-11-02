import { useEffect, useState } from "react"
import { initials } from "@/lib/playerPresentation"
import { cn } from "@/lib/utils"

interface PlayerAvatarProps {
  name: string
  photoUrl?: string | null
  className?: string
  style?: React.CSSProperties
  /** Applied to the initials fallback (size/weight overrides). */
  textClassName?: string
}

/**
 * Round-trip safe avatar: shows the uploaded photo when it loads and falls
 * back to the player's initials if the file is missing or the URL is broken.
 */
export function PlayerAvatar({
  name,
  photoUrl,
  className,
  style,
  textClassName,
}: PlayerAvatarProps) {
  const [failed, setFailed] = useState(false)
  const showPhoto = Boolean(photoUrl) && !failed

  useEffect(() => {
    setFailed(false)
  }, [photoUrl])

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden font-bold text-white",
        className,
      )}
      style={style}
    >
      {showPhoto ? (
        <img
          src={photoUrl ?? undefined}
          alt={`${name} profile photo`}
          className="h-full w-full object-cover"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className={textClassName} aria-hidden="true">
          {initials(name)}
        </span>
      )}
    </div>
  )
}
