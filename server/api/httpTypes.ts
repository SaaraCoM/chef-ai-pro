export interface ApiRequestLike {
  body?: unknown;
  headers: Record<string, string | undefined>;
  method?: string;
  query?: Record<string, unknown>;
}

export interface ApiResponseLike {
  status(code: number): {
    end(): void;
    json(body: Record<string, unknown>): void;
  };
  setHeader(name: string, value: string): void;
}
