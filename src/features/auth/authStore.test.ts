import { beforeEach, expect, it, vi } from "vitest";
import { useAuthStore } from "./authStore";
import { profileService } from "@/services/profileService";
import { emptyPreferences, type UserProfile } from "@/models/appUser";
vi.mock("@/services/profileService", () => ({ profileService: { getOrCreate: vi.fn() } }));
vi.mock("@/repositories/authRepository", () => ({ authRepository: { subscribe: vi.fn() } }));
const profile: UserProfile = { id: "one", email: null, displayName: "Cook", plan: "free", isCreator: false,
  subscriptionStatus: "none", stripeCustomerId: null, stripeSubscriptionId: null, premiumExpiresAt: null, preferences: emptyPreferences() };
beforeEach(() => {
  vi.resetAllMocks();
  useAuthStore.setState({ user: { uid: "one", email: null, displayName: null }, profile: null, profileLoading: false, profileError: null });
});
it("exposes failure and allows a successful retry", async () => {
  vi.mocked(profileService.getOrCreate).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(profile);
  await expect(useAuthStore.getState().refreshProfile()).rejects.toThrow();
  expect(useAuthStore.getState()).toMatchObject({ profileLoading: false, profileError: expect.any(String), profile: null });
  await useAuthStore.getState().refreshProfile();
  expect(useAuthStore.getState()).toMatchObject({ profileLoading: false, profileError: null, profile });
});
it("does not restore another user's profile after a session change", async () => {
  let resolve: (profile: UserProfile) => void;
  vi.mocked(profileService.getOrCreate).mockReturnValue(new Promise((done) => { resolve = done; }));
  const pending = useAuthStore.getState().refreshProfile();
  useAuthStore.setState({ user: { uid: "two", email: null, displayName: null }, profile: null });
  resolve!(profile); await pending;
  expect(useAuthStore.getState().profile).toBeNull();
});
