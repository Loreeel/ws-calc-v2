import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center font-heading text-base leading-none whitespace-nowrap select-none outline-none transition-[filter] duration-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 disabled:grayscale [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "pixel-btn text-primary-foreground hover:brightness-110 active:pixel-btn-pressed aria-expanded:pixel-btn-pressed",
        secondary:
          "pixel-btn-stone text-secondary-foreground hover:brightness-115 active:pixel-btn-stone-pressed aria-expanded:pixel-btn-stone-pressed",
        outline:
          "pixel-btn-stone text-secondary-foreground hover:brightness-115 active:pixel-btn-stone-pressed aria-expanded:pixel-btn-stone-pressed",
        destructive:
          "pixel-btn-stone text-destructive hover:brightness-115 active:pixel-btn-stone-pressed",
        ghost:
          "text-foreground hover:bg-muted hover:text-accent-foreground aria-expanded:bg-muted",
        link: "font-sans text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 gap-1.5 px-3",
        xs: "h-7 gap-1 px-1 text-sm [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1 px-2 text-sm [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-12 gap-2 px-4 text-lg",
        icon: "size-10",
        "icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
