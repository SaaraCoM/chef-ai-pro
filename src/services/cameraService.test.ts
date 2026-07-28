import { describe, expect, it, vi } from "vitest";
import { isDirectCameraAvailable, requestEnvironmentCamera, stopCameraStream } from "./cameraService";

describe("cameraService", () => {
  it("detects direct camera support", () => {
    expect(isDirectCameraAvailable(undefined)).toBe(false);
    expect(isDirectCameraAvailable({ getUserMedia: vi.fn() })).toBe(true);
  });

  it("requests the environment-facing camera without audio", async () => {
    const stream = { getTracks: vi.fn(() => []) } as unknown as MediaStream;
    const getUserMedia = vi.fn().mockResolvedValue(stream);

    await expect(requestEnvironmentCamera({ getUserMedia })).resolves.toBe(stream);
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: false,
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
    });
  });

  it("stops every camera track", () => {
    const stopVideo = vi.fn();
    const stopAudio = vi.fn();
    stopCameraStream({
      getTracks: () => [
        { stop: stopVideo },
        { stop: stopAudio },
      ] as unknown as MediaStreamTrack[],
    });
    expect(stopVideo).toHaveBeenCalledOnce();
    expect(stopAudio).toHaveBeenCalledOnce();
  });
});
