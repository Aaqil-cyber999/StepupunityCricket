import stepUpUnityLogo from "@/assets/brand/step-up-unity-logo.png"
import { cn } from "@/lib/utils"

interface BrandLogoMarkProps {
  className?: string
  size?: "sm" | "md" | "lg"
}

export function BrandLogoMark({ className, size = "md" }: BrandLogoMarkProps) {
  const boxSize =
    size === "lg" ? "h-12 w-12" : size === "md" ? "h-10 w-10" : "h-9 w-9"

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-0.5 shadow-sm ring-1 ring-black/10 dark:ring-white/15",
        boxSize,
        className,
      )}
    >
      <img
        src={stepUpUnityLogo}
        alt="Step Up Unity"
        draggable={false}
        className="h-full w-full select-none object-contain"
      />
    </span>
  )
}
