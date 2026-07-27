import { config } from "dotenv";
import { createGateway, gateway, streamText } from "ai";

config({ path: ".env.local" });

class AiGatewayVerifier {
  async run(): Promise<void> {
    const apiKey = this.readApiKey();
    this.ensureAliases(apiKey);

    const errors: string[] = [];
    for (const model of this.getModels()) {
      try {
        await this.testModel(model, apiKey);
        return;
      } catch (error) {
        const message = this.formatError(error);
        errors.push(`${model}: ${message}`);
        console.error(`Model failed (${model}): ${message}`);
      }
    }

    throw new Error(`No model worked through AI Gateway. ${errors.join(" | ")}`);
  }

  private async testModel(model: string, apiKey: string): Promise<void> {
    console.info(`Testing Vercel AI Gateway with model: ${model}`);

    const streamErrors: string[] = [];

    const result = streamText({
      model: apiKey ? createGateway({ apiKey }).languageModel(model) : gateway.languageModel(model),
      system: "Responde de forma breve y clara en espanol.",
      prompt: "Di solo: AI Gateway configurado correctamente.",
      temperature: 0,
      maxOutputTokens: 80,
      maxRetries: 0,
      timeout: 15000,
      onError: ({ error }) => {
        streamErrors.push(this.formatError(error));
      },
    });

    let text = "";
    let usage: unknown = null;

    try {
      for await (const part of result.fullStream) {
        if (part.type === "text-delta") {
          text += part.text;
          process.stdout.write(part.text);
        }
        if (part.type === "finish") {
          usage = part.totalUsage;
        }
        if (part.type === "finish-step" && !usage) {
          usage = part.usage;
        }
        if (part.type === "error") {
          streamErrors.push(this.formatError(part.error));
        }
        if (part.type === "abort") {
          streamErrors.push(`Stream aborted${part.reason ? `: ${part.reason}` : ""}`);
        }
      }
    } catch (error) {
      streamErrors.push(this.formatError(error));
    }

    process.stdout.write("\n");

    if (streamErrors.length > 0) {
      throw new Error(streamErrors.join(" | "));
    }

    if (!text.trim()) {
      throw new Error("AI Gateway respondio sin texto y sin error explicito en el stream.");
    }

    console.info("Usage:", usage);
  }

  private readApiKey(): string {
    return process.env.AI_GATEWAY_API_KEY
      || process.env.VERCEL_AI_GATEWAY_API_KEY
      || process.env.VERCEL_AI_API
      || "";
  }

  private ensureAliases(apiKey: string): void {
    if (!apiKey && !process.env.VERCEL && !process.env.VERCEL_OIDC_TOKEN) {
      throw new Error("Falta AI_GATEWAY_API_KEY en .env.local. Tambien valen VERCEL_AI_GATEWAY_API_KEY o VERCEL_AI_API.");
    }

    if (!apiKey) return;
    if (!process.env.AI_GATEWAY_API_KEY) process.env.AI_GATEWAY_API_KEY = apiKey;
    if (!process.env.VERCEL_AI_GATEWAY_API_KEY) process.env.VERCEL_AI_GATEWAY_API_KEY = apiKey;
  }

  private getModels(): string[] {
    return this.unique([
      process.env.AI_GATEWAY_VERIFY_MODEL,
      process.env.AI_GATEWAY_TEXT_MODEL,
      process.env.AI_GATEWAY_MODEL,
      "xai/grok-4.1-fast-non-reasoning",
      "openai/gpt-4.1-mini",
      "openai/gpt-5-mini",
    ]);
  }

  private unique(values: Array<string | undefined>): string[] {
    const models: string[] = [];
    const seen = new Set<string>();
    for (const value of values) {
      const model = typeof value === "string" ? value.trim() : "";
      if (!model || seen.has(model)) continue;
      seen.add(model);
      models.push(model);
    }
    return models;
  }

  private formatError(error: unknown): string {
    if (error instanceof Error) {
      const cause = "cause" in error ? this.stringifyValue(error.cause) : "";
      return this.stripAnsi(cause ? `${error.message}; cause=${cause}` : error.message);
    }
    return this.stripAnsi(this.stringifyValue(error));
  }

  private stringifyValue(value: unknown): string {
    if (typeof value === "string") return value;
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }

  private stripAnsi(value: string): string {
    const escape = String.fromCharCode(27);
    return value.replace(new RegExp(`${escape}\\[[0-9;]*m`, "g"), "");
  }
}

const verifier = new AiGatewayVerifier();

verifier.run().catch((error) => {
  console.error("AI Gateway verification failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
