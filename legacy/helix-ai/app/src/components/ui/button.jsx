import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils.js";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-2xl text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/40 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "border border-white/10 bg-white/6 text-slate-100 hover:border-red-400/35 hover:bg-white/10",
        primary:
          "border border-red-400/40 bg-gradient-to-r from-red-500 to-orange-400 text-black shadow-[0_14px_40px_rgba(248,68,56,0.28)] hover:brightness-105",
        ghost: "text-slate-200 hover:bg-white/8"
      },
      size: {
        default: "px-4 py-3",
        icon: "h-11 w-11"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default"
    }
  }
);

export function Button({ className, variant, size, asChild = false, ...props }) {
  const Comp = asChild ? Slot : "button";

  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
