import wingedW from "@/assets/brand/winged-w.png"
import { cn } from "@/lib/utils"

interface BrandCrestProps {
  className?: string
}

interface BrandLockupProps {
  className?: string
  size?: "sm" | "md" | "lg"
}

function BrandEmblem({ className }: { className?: string }) {
  return (
    <img
      src={wingedW}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={cn("brand-emblem block h-auto select-none", className)}
    />
  )
}

function BrandDivider({ className }: { className?: string }) {
  return (
    <div className={cn("brand-crest__divider", className)} aria-hidden="true">
      <span className="brand-crest__divider-line" />
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="square"
        className="brand-crest__x"
      >
        <path d="M4 4l16 16M20 4L4 20" />
      </svg>
      <span className="brand-crest__divider-line brand-crest__divider-line--reverse" />
    </div>
  )
}

/**
 * The full stacked crest used as the primary hero mark.
 * Recreates the gold/cream winged lockup from the brand concept.
 */
export function BrandCrest({ className }: BrandCrestProps) {
  return (
    <div
      className={cn(
        "brand-crest relative aspect-square w-full max-w-[26rem] overflow-hidden rounded-[1.75rem] border border-brand-gold/25 bg-brand-ink px-[8%] py-[7%] text-brand-cream shadow-[0_32px_90px_-36px_rgba(0,0,0,0.85)]",
        className
      )}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_28%,rgba(24,58,52,0.55),transparent_62%)]" />
      <div className="relative flex h-full flex-col items-center justify-center">
        <BrandEmblem className="w-[94%]" />
        {/* The wordmark sits slightly high, matching the concept artwork. */}
        <div className="brand-crest__text -translate-y-[12%]">
          <div className="brand-crest__name">STEP UP UNITY</div>
          <BrandDivider />
          <span className="sr-only">X</span>
          <div className="brand-crest__name">POWER WARRIORS</div>
          <div className="brand-crest__rule" aria-hidden="true" />
        </div>
      </div>
    </div>
  )
}

/**
 * Compact version of the crest for headers, footers and admin chrome.
 * The emblem sits above a two-line wordmark so the lockup stays short enough
 * for a 64px bar while still matching the stacked concept artwork.
 */
export function BrandLockup({ className, size = "md" }: BrandLockupProps) {
  const emblemSize = size === "lg" ? "w-24" : size === "md" ? "w-20" : "w-16"
  const textSize =
    size === "lg"
      ? "text-[8px] tracking-[0.18em]"
      : size === "md"
        ? "text-[7px] tracking-[0.16em]"
        : "text-[6.5px] tracking-[0.14em]"
  const padding = size === "lg" ? "px-3 py-2" : size === "md" ? "px-2.5 py-1.5" : "px-2 py-1"
  const xSize = size === "lg" ? "text-[8px]" : size === "md" ? "text-[7.5px]" : "text-[7px]"

  return (
    <span
      className={cn(
        "inline-flex shrink-0 flex-col items-center rounded-xl border border-brand-gold/25 bg-brand-ink text-brand-cream shadow-[0_10px_30px_-16px_rgba(0,0,0,0.8)]",
        padding,
        className
      )}
    >
      <BrandEmblem className={emblemSize} />
      <span className="mt-0.5 flex flex-col items-center gap-[2px] font-brand font-semibold uppercase leading-none">
        <span className={cn("whitespace-nowrap", textSize)}>Step Up Unity</span>
        <span className="flex items-center gap-1">
          <span
            aria-hidden="true"
            className={cn("leading-none text-brand-gold", xSize)}
          >
            X
          </span>
          <span className={cn("whitespace-nowrap", textSize)}>Power Warriors</span>
        </span>
      </span>
    </span>
  )
}
