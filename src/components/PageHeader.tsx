interface Props {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function PageHeader({ title, subtitle, actions }: Props) {
  return (
    <header className="mb-8 border-b border-border/80 pb-6 sm:flex sm:items-end sm:justify-between sm:gap-8">
      <div className="max-w-3xl">
        <h1 className="text-3xl leading-[1.02] text-foreground sm:text-4xl lg:text-5xl">{title}</h1>
        {subtitle && <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="mt-4 flex flex-wrap gap-2 sm:mt-0 sm:justify-end">{actions}</div>}
    </header>
  );
}
