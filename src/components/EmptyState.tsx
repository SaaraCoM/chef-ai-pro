import { ChefHat } from "lucide-react";

interface Props {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, icon, action }: Props) {
  return (
    <div className="surface-panel rounded-[2rem] p-8 text-center sm:p-12">
      <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl gradient-primary text-primary-foreground shadow-elegant">
        {icon ?? <ChefHat className="h-8 w-8" />}
      </div>
      <h3 className="mb-2 text-2xl leading-tight">{title}</h3>
      {description && <p className="mx-auto mb-6 max-w-md leading-7 text-muted-foreground">{description}</p>}
      {action}
    </div>
  );
}
