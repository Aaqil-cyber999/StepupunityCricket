import { useLocation, useNavigate } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface BackButtonProps {
  className?: string
  /** Hide the button on the home page, where there is nothing to go back to. */
  hideOnHome?: boolean
}

/**
 * Browser-style back control. Uses the router history when there is a previous
 * entry in this session and falls back to the home page for deep links.
 */
export function BackButton({ className, hideOnHome = false }: BackButtonProps) {
  const navigate = useNavigate()
  const location = useLocation()

  if (hideOnHome && location.pathname === "/") {
    return null
  }

  const goBack = () => {
    const historyIndex =
      typeof window !== "undefined" ? window.history.state?.idx : undefined

    if (typeof historyIndex === "number" && historyIndex > 0) {
      navigate(-1)
      return
    }

    navigate("/")
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={goBack}
      className={cn("gap-2", className)}
      aria-label="Go back to the previous page"
    >
      <ArrowLeft className="h-4 w-4" />
      <span className="hidden sm:inline">Back</span>
    </Button>
  )
}
