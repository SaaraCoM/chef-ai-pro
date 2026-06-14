export default function handler(_req: unknown, res: {
  status(code: number): {
    json(body: Record<string, unknown>): void;
  };
}) {
  res.status(410).json({
    error: "Bizum ya no esta disponible como metodo de pago.",
    code: "BIZUM_RETIRED",
  });
}
