import { forwardRef } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const PremiumButton = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, children, ...props }, ref) => (
    <Button
      ref={ref}
      className={cn(
        "gradient-primary text-primary-foreground shadow-elegant transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 hover:shadow-xl active:translate-y-0",
        className
      )}
      {...props}
    >
      {children}
    </Button>
  )
);
PremiumButton.displayName = "PremiumButton";
