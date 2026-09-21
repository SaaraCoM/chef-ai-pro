import { beforeEach, expect, it, vi } from "vitest";
const { signUp, login } = vi.hoisted(() => ({ signUp: vi.fn(), login: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signUp, signInWithPassword: login } }, setRememberSession: vi.fn(),
}));
import { authService } from "./authService";
beforeEach(() => vi.clearAllMocks());
it("never declares success for a user without a session", async () => {
  signUp.mockResolvedValue({ data: { user: { id: "new-user" }, session: null }, error: null });
  await expect(authService.register("test@example.com", "password123", "Test")).rejects.toMatchObject({ code: "signup_session_missing" });
  expect(login).not.toHaveBeenCalled();
});
it("returns the authenticated user immediately and preserves profile metadata", async () => {
  signUp.mockResolvedValue({ data: { user: { id: "new-user", email: "test@example.com" }, session: { access_token: "test-token" } }, error: null });
  const result = await authService.register("test@example.com", "password123", "Test");
  expect(result).toMatchObject({ user: { uid: "new-user" }, needsEmailConfirmation: false });
  expect(signUp).toHaveBeenCalledWith(expect.objectContaining({ options: { data: expect.objectContaining({ display_name: "Test" }) } }));
});
it("preserves actionable Supabase error codes", async () => {
  signUp.mockResolvedValue({ data: {}, error: { code: "weak_password", message: "Weak password", status: 422 } });
  await expect(authService.register("test@example.com", "short", "Test")).rejects.toMatchObject({ code: "weak_password", status: 422 });
});
