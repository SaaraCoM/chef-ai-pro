import { AlertTriangle } from "lucide-react";
import { getMissingEnv } from "@/core/env";

export function ConfigMissingNotice() {
  const missing = getMissingEnv();
  return (
    <div className="mx-auto max-w-2xl px-6 py-16">
      <div className="glass rounded-3xl p-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl gradient-primary text-primary-foreground">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <h2 className="mb-2 text-2xl">Configuración requerida</h2>
        <p className="mb-6 text-muted-foreground">
          Para usar ChefIA Pro necesitas crear un archivo <code className="rounded bg-muted px-1.5 py-0.5">.env.local</code> en la raíz del proyecto con tus claves de Firebase y Gemini.
        </p>
        <div className="rounded-2xl bg-muted/60 p-4 text-left text-sm">
          <p className="mb-2 font-medium">Variables faltantes:</p>
          <ul className="space-y-1 font-mono text-xs">
            {missing.map((k) => (
              <li key={k}>• {k}</li>
            ))}
          </ul>
        </div>
        <p className="mt-6 text-sm text-muted-foreground">
          Consulta el <code>README.md</code> para instrucciones detalladas.
        </p>
      </div>
    </div>
  );
}