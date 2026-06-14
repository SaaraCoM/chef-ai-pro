import { forwardRef } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const PremiumButton = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, children, ...props }, ref) => (
    <Button
      ref={ref}
      className={cn(
        "motion-press bg-primary text-primary-foreground shadow-elegant hover:bg-primary/90",
        className
      )}
      {...props}
    >
      {children}
    </Button>
  )
);
PremiumButton.displayName = "PremiumButton";
