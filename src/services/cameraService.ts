type CameraMediaDevices = Pick<MediaDevices, "getUserMedia">;

export function isDirectCameraAvailable(mediaDevices: CameraMediaDevices | undefined = navigator.mediaDevices): boolean {
  return typeof mediaDevices?.getUserMedia === "function";
}

export async function requestEnvironmentCamera(
  mediaDevices: CameraMediaDevices | undefined = navigator.mediaDevices,
): Promise<MediaStream> {
  if (!isDirectCameraAvailable(mediaDevices)) {
    throw new Error("camera_unavailable");
  }
  return mediaDevices!.getUserMedia({
    audio: false,
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
    },
  });
}

export function stopCameraStream(stream: Pick<MediaStream, "getTracks"> | null | undefined): void {
  stream?.getTracks().forEach((track) => track.stop());
}
