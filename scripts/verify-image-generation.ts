import { config } from "dotenv";
import { generateRecipeImage } from "../lib/image-service.js";
import { mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

config({ path: ".env.local", quiet: true });

try {
  const types = process.argv.includes("--all")
    ? ["COVER", "STEP_REFERENCE", "ARASSAC_PICTOGRAM"] as const
    : ["ARASSAC_PICTOGRAM"] as const;
  for (const type of types) {
    const started = Date.now();
    const result = await generateRecipeImage({ type, promptText: type === "STEP_REFERENCE"
      ? "Una mano corta un tomate rojo en dados sobre una tabla de cocina."
      : "Un tomate rojo entero sobre fondo blanco." });
    const bytes = Buffer.from(result.imageUrl.split(",")[1], "base64");
    const png = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const jpeg = bytes[0] === 255 && bytes[1] === 216;
    const webp = bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
    if (bytes.length < 100 || !(png || jpeg || webp)) throw new Error("La respuesta no contiene una imagen reconocible.");
    mkdirSync(".vercel/verified-images", { recursive: true });
    const path = `.vercel/verified-images/${type}.${png ? "png" : jpeg ? "jpg" : "webp"}`;
    writeFileSync(path, bytes);
    console.info(JSON.stringify({ success: true, type, provider: result.provider, bytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"), path, elapsedMs: Date.now() - started }));
  }
} catch (error) {
  console.error("No se pudo verificar la generación:", error instanceof Error ? error.message : "Error desconocido");
  process.exitCode = 1;
}
