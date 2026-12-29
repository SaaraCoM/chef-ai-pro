import { cn } from "@/lib/utils";

interface Props {
  title?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function SectionCard({ title, icon, actions, children, className }: Props) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-border/80 bg-card p-5 transition-colors duration-200 sm:p-6",
        className,
      )}
    >
      {(title || actions) && (
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {title && (
            <h2 className="flex items-center gap-2.5 text-xl font-semibold tracking-tight text-foreground">
              {icon && <span className="text-primary">{icon}</span>}
              {title}
            </h2>
          )}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
