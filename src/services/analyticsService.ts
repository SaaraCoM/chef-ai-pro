type AnalyticsProperty = string | number | boolean | null | undefined;
type AnalyticsProperties = Record<string, AnalyticsProperty>;

const ALLOWED_EVENTS = new Set([
  "landing_viewed",
  "signup_started",
  "signup_completed",
  "login_completed",
  "recipe_generated",
  "recipe_imported",
  "recipe_translated",
  "language_selected",
  "my_recipes_opened",
  "share_import_started",
  "share_import_completed",
  "share_import_failed",
]);

export class PostHogAnalyticsService {
  private readonly apiKey = import.meta.env.VITE_PUBLIC_POSTHOG_KEY || "";
  private readonly host = (import.meta.env.VITE_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com").replace(/\/$/, "");
  private distinctId = "";
  private initialized = false;

  initialize(): void {
    if (this.initialized || !this.apiKey || typeof window === "undefined") return;
    this.initialized = true;
    this.distinctId = this.readAnonymousId();
  }

  identify(userId: string, properties: AnalyticsProperties = {}): void {
    if (!userId) return;
    this.initialize();
    const previousId = this.distinctId;
    this.distinctId = userId;
    this.send("$identify", {
      distinct_id: userId,
      $anon_distinct_id: previousId !== userId ? previousId : undefined,
      ...properties,
    });
  }

  reset(): void {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem("notcooked-analytics-id");
    this.distinctId = this.readAnonymousId();
  }

  capture(event: string, properties: AnalyticsProperties = {}): void {
    if (!ALLOWED_EVENTS.has(event)) return;
    this.initialize();
    this.send(event, properties);
  }

  private send(event: string, properties: AnalyticsProperties): void {
    if (!this.initialized || !this.distinctId) return;
    const payload = JSON.stringify({
      api_key: this.apiKey,
      event,
      properties: {
        distinct_id: this.distinctId,
        $lib: "notcooked-web",
        language: document.documentElement.lang || "en",
        platform: navigator.platform || "web",
        device_type: window.matchMedia("(max-width: 767px)").matches ? "mobile" : "desktop",
        ...properties,
      },
    });
    const endpoint = `${this.host}/capture/`;
    if (navigator.sendBeacon) {
      navigator.sendBeacon(endpoint, new Blob([payload], { type: "application/json" }));
      return;
    }
    void fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, keepalive: true })
      .catch(() => undefined);
  }

  private readAnonymousId(): string {
    const key = "notcooked-analytics-id";
    const existing = window.localStorage.getItem(key);
    if (existing) return existing;
    const next = crypto.randomUUID();
    window.localStorage.setItem(key, next);
    return next;
  }
}

export const analyticsService = new PostHogAnalyticsService();
