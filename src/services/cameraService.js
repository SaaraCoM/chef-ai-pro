 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }

export function isDirectCameraAvailable(mediaDevices = navigator.mediaDevices) {
  return typeof _optionalChain([mediaDevices, 'optionalAccess', _ => _.getUserMedia]) === "function";
}

export async function requestEnvironmentCamera(
  mediaDevices = navigator.mediaDevices,
) {
  if (!isDirectCameraAvailable(mediaDevices)) {
    throw new Error("camera_unavailable");
  }
  return mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
    },
  });
}

export function stopCameraStream(stream) {
  _optionalChain([stream, 'optionalAccess', _2 => _2.getTracks, 'call', _3 => _3(), 'access', _4 => _4.forEach, 'call', _5 => _5((track) => track.stop())]);
}
