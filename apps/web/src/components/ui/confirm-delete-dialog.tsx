import { Loader2, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  ResponsiveModal,
  ResponsiveModalBody,
  ResponsiveModalFooter,
  ResponsiveModalHeader,
} from "@/components/ui/responsive-modal"

interface ConfirmDeleteDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  busy?: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function ConfirmDeleteDialog({
  open,
  title,
  description,
  confirmLabel = "Delete",
  busy = false,
  onCancel,
  onConfirm,
}: ConfirmDeleteDialogProps) {
  return (
    <ResponsiveModal
      open={open}
      onClose={() => {
        if (!busy) onCancel()
      }}
      labelledBy="confirm-delete-title"
      maxWidthClassName="max-w-md"
    >
      <ResponsiveModalHeader
        onClose={() => {
          if (!busy) onCancel()
        }}
        closeLabel={`Close ${title}`}
      >
        <h2 id="confirm-delete-title" className="text-lg font-bold text-foreground">
          {title}
        </h2>
      </ResponsiveModalHeader>
      <ResponsiveModalBody>
        <p className="text-sm text-muted-foreground">{description}</p>
      </ResponsiveModalBody>
      <ResponsiveModalFooter>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="mr-2 h-4 w-4" />
            )}
            {confirmLabel}
          </Button>
        </div>
      </ResponsiveModalFooter>
    </ResponsiveModal>
  )
}
