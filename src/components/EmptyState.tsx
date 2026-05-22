import { ChefHat } from "lucide-react";

interface Props {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, icon, action }: Props) {
  return (
    <div className="glass rounded-3xl p-12 text-center">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-elegant">
        {icon ?? <ChefHat className="h-8 w-8" />}
      </div>
      <h3 className="mb-2 text-xl">{title}</h3>
      {description && <p className="mb-6 text-muted-foreground">{description}</p>}
      {action}
    </div>
  );
}