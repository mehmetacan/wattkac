import * as React from "react"
import { cn } from "cn"

const TEMEL =
  "inline-flex shrink-0 items-center justify-center rounded-lg text-sm font-semibold whitespace-nowrap outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
const TUR = {
  default: "wk-dg dolu",
  outline: "wk-dg text-foreground",
  ghost: "hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground",
}
const BOY = {
  default: "h-8 gap-1.5 px-2.5",
  sm: "h-7 gap-1 px-2.5 text-[0.8rem] [&_svg:not([class*='size-'])]:size-3.5",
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
