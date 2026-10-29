import * as React from "react"
import { Input } from "@/components/ui/input"

type DatePickerProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & {
  type?: "date" | "datetime-local"
}

/**
 * Date / date-time input that opens the browser's calendar popup as soon as
 * the field is clicked, instead of only when the tiny calendar icon is hit.
 */
export const DatePicker = React.forwardRef<HTMLInputElement, DatePickerProps>(
  ({ type = "date", onClick, onKeyDown, ...props }, ref) => {
    const openPicker = (input: HTMLInputElement) => {
      try {
        input.showPicker?.()
      } catch {
        // Browsers can refuse when the call is not a user gesture or when the
        // picker is unsupported; typing and the native icon still work.
      }
    }

    return (
      <Input
        ref={ref}
        type={type}
        onClick={(event) => {
          onClick?.(event)
          openPicker(event.currentTarget)
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event)
          if (event.key === "Enter" || event.key === "ArrowDown") {
            openPicker(event.currentTarget)
          }
        }}
        {...props}
      />
    )
  }
)
DatePicker.displayName = "DatePicker"
