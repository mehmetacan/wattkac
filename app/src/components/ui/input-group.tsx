import * as React from "react"
import { cn } from "cn"

function InputGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="input-group"
      role="group"
      className={cn(
        "relative flex h-8 w-full min-w-0 items-center rounded-lg border border-input transition-colors outline-none",
        className,
      )}
      {...props}
    />
  )
}

/** Kutunun başındaki simge. */
function InputGroupAddon({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="group"
      data-slot="input-group-addon"
      className={cn(
        "order-first flex cursor-text items-center justify-center py-1.5 pl-2 text-muted-foreground",
        className,
      )}
      {...props}
    />
  )
}

export { InputGroup, InputGroupAddon }
