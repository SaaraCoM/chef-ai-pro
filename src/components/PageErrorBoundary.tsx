import { Component, type ReactNode } from "react";

export class PageErrorBoundary extends Component<
  { children: ReactNode; onReload?: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <main lang="es" className="flex min-h-screen items-center justify-center bg-background px-4 py-8 text-foreground">
        <section role="alert" aria-labelledby="page-load-error" className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-elegant">
          <p className="mb-5 text-sm font-bold text-muted-foreground">NotCooked</p>
          <h1 id="page-load-error" className="text-2xl font-bold">No se ha podido cargar la página</h1>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            Comprueba tu conexión y recarga para intentar abrir la versión actual de NotCooked.
          </p>
          <button
            type="button"
            onClick={() => this.props.onReload ? this.props.onReload() : window.location.reload()}
            className="mt-6 min-h-12 rounded-xl bg-primary px-6 py-3 font-bold text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            Recargar página
          </button>
        </section>
      </main>
    );
  }
}
