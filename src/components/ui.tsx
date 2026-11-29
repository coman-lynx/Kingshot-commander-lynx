import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }

const buttonStyles = cva("inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60", {
  variants: {
    variant: {
      primary: "bg-gold text-[#17130a] hover:bg-[#e8c878]",
      secondary: "border border-line bg-panel2 text-ink hover:bg-panel3",
      ghost: "text-muted hover:bg-panel2 hover:text-ink",
      danger: "border border-red-900/60 bg-red-950/40 text-red-200 hover:bg-red-950/70",
    },
    size: { sm: "h-9 px-3", md: "h-10 px-4", lg: "h-12 px-5", icon: "h-10 w-10" },
  },
  defaultVariants: { variant: "secondary", size: "md" },
});
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonStyles> { asChild?: boolean; }
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, ...props }, ref) => {
  const Comp = asChild ? Slot : "button";
  return <Comp ref={ref} className={cn(buttonStyles({ variant, size }), className)} {...props} />;
});
Button.displayName = "Button";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border border-line bg-panel p-5 shadow-card", className)} {...props} />;
}
export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn("h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3 text-sm text-ink outline-none placeholder:text-muted/70 focus:border-gold/70 focus:ring-2 focus:ring-gold/10", className)} {...props} />;
}
export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-1.5 block text-xs font-medium text-muted", className)} {...props} />;
}
export function Badge({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center rounded-full border border-gold/25 bg-gold/10 px-2.5 py-1 text-[11px] font-semibold text-gold", className)}>{children}</span>;
}
export function EmptyState({ title, detail }: { title: string; detail?: string }) {
  return <div className="rounded-xl border border-dashed border-line px-5 py-10 text-center"><p className="font-semibold text-ink">{title}</p>{detail && <p className="mt-1 text-sm text-muted">{detail}</p>}</div>;
}
export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="min-w-0"><Label>{label}</Label>{children}</div>;
}
export function Dialog({ open, onOpenChange, title, children }: { open: boolean; onOpenChange: (v: boolean) => void; title: string; children: React.ReactNode }) {
  return <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm" />
      <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 max-h-[88vh] w-[min(94vw,620px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-line bg-panel p-5 shadow-2xl">
        <div className="mb-5 flex items-center justify-between gap-3"><DialogPrimitive.Title className="text-lg font-bold">{title}</DialogPrimitive.Title><DialogPrimitive.Close asChild><Button size="icon" variant="ghost" aria-label="Close"><X size={18}/></Button></DialogPrimitive.Close></div>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>;
}