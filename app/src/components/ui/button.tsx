import * as React from "react"
import { cn } from "cn"

const TEMEL =
  "inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
const TUR = {
  default: "bg-primary text-primary-foreground hover:bg-primary/80",
  outline:
    "border-border bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground",
  secondary:
    "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
  ghost: "hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground",
}
const BOY = {
  default: "h-8 gap-1.5 px-2.5",
  sm: "h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] [&_svg:not([class*='size-'])]:size-3.5",
  lg: "h-9 gap-1.5 px-2.5",
  icon: "size-8",
}
type Gorunum = { variant?: keyof typeof TUR; size?: keyof typeof BOY }

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: React.ComponentProps<"button"> & Gorunum) {
  return (
    <button
      // Form içinde istemeden gönderim olmasın (gönderme düğmesi type="submit" yazar)
      type="button"
      className={cn(TEMEL, TUR[variant], BOY[size], className)}
      {...props}
    />
  )
}

/** Düğme görünümünde bağlantı. */
function ButtonLink({
  className,
  size = "default",
  children,
  ...props
}: React.ComponentProps<"a"> & Pick<Gorunum, "size">) {
  return (
    <a className={cn(TEMEL, TUR.default, BOY[size], className)} {...props}>
      {children}
    </a>
  )
}

export { Button, ButtonLink }
