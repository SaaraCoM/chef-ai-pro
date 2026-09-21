import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export default function UniversalAccessPage() {
  return <main className="mx-auto max-w-2xl space-y-6 px-6 py-16" lang="es">
    <h1 className="text-3xl font-semibold">10 recetas al día para todos</h1>
    <p>Genera e importa hasta 10 recetas cada día con tu cuenta. El límite es común para todos los usuarios y se reinicia a las 00:00 UTC.</p>
    <p>No necesitas contratar un plan para cocinar. Puedes consultar y guardar tus recetas, usar la nevera y planificar tus comidas.</p>
    <Button asChild><Link to="/generate">Crear una receta</Link></Button>
  </main>;
}
