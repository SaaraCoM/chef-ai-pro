import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";

export interface TimerAlertContext {
  stepNumber?: number;
  stepLabel?: string;
  recipeTitle?: string;
  timerName?: string;
}

export interface TimerAlertCopy {
  title: string;
  body: string;
  spoken: string;
}

const ANDROID_CHANNEL_ID = "notcooked-timers";
let sharedAudioCtx: AudioContext | null = null;
let channelReady = false;

function compactStepText(text?: string, maxLen = 80): string {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 30 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

export function buildTimerAlertCopy(ctx: TimerAlertContext): TimerAlertCopy {
  const stepPart = ctx.stepNumber ? `Paso ${ctx.stepNumber}` : (ctx.timerName || "Temporizador");
  const shortLabel = compactStepText(ctx.stepLabel);
  const title = ctx.stepNumber
    ? `Temporizador listo · Paso ${ctx.stepNumber}`
    : `Temporizador listo · ${stepPart}`;

  const prefix = ctx.recipeTitle ? `${ctx.recipeTitle}: ` : "";
  const body = shortLabel
    ? `${prefix}ha finalizado el ${stepPart.toLowerCase()} (${shortLabel}).`
    : `${prefix}ha finalizado el ${stepPart.toLowerCase()}.`;

  const spoken = shortLabel
    ? `Atención. Ha finalizado el ${stepPart.toLowerCase()}: ${shortLabel}`
    : `Atención. Ha finalizado el temporizador del ${stepPart.toLowerCase()}.`;

  return { title, body, spoken };
}

export function makeNotificationId(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (Math.abs(hash) % 2_000_000_000) + 1;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

export function unlockTimerAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended") {
    void ctx.resume().catch(() => undefined);
  }
}

/** Plays a cheerful warm kitchen chime melody (C major arpeggio + sparkle). Returns duration in ms. */
export function playCompletionMelody(): number {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate([180, 80, 180, 80, 320]);
    } catch {
      // Ignore vibration errors
    }
  }

  const ctx = getAudioContext();
  if (!ctx) return 0;

  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => undefined);
  }

  const notes = [
    { freq: 523.25, start: 0.0, dur: 0.22, gain: 0.20 },   // C5
    { freq: 659.25, start: 0.16, dur: 0.22, gain: 0.22 },  // E5
    { freq: 783.99, start: 0.32, dur: 0.24, gain: 0.24 },  // G5
    { freq: 1046.5, start: 0.50, dur: 0.42, gain: 0.26 },  // C6
    { freq: 783.99, start: 0.86, dur: 0.18, gain: 0.18 },  // G5
    { freq: 1046.5, start: 1.04, dur: 0.52, gain: 0.26 },  // C6 resolve
  ];

  const base = ctx.currentTime + 0.02;
  for (const n of notes) {
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(n.freq, base + n.start);

    overtone.type = "sine";
    overtone.frequency.setValueAtTime(n.freq * 2, base + n.start);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.18, base + n.start);

    amp.gain.setValueAtTime(0.0001, base + n.start);
    amp.gain.linearRampToValueAtTime(n.gain, base + n.start + 0.02);
    amp.gain.exponentialRampToValueAtTime(0.0001, base + n.start + n.dur);

    osc.connect(amp);
    overtone.connect(overtoneGain);
    overtoneGain.connect(amp);
    amp.connect(ctx.destination);

    osc.start(base + n.start);
    overtone.start(base + n.start);
    osc.stop(base + n.start + n.dur + 0.05);
    overtone.stop(base + n.start + n.dur + 0.05);
  }

  return 1500;
}

export function speakStepFinished(ctx: TimerAlertContext, delayMs = 0): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const { spoken } = buildTimerAlertCopy(ctx);

  const runSpeak = () => {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(spoken);
      utterance.lang = "es-ES";
      utterance.rate = 1.0;
      utterance.pitch = 1.04;
      const voices = window.speechSynthesis.getVoices();
      const esVoice = voices.find((v) => v.lang.toLowerCase().startsWith("es"));
      if (esVoice) utterance.voice = esVoice;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore speech synthesis errors on restricted WebViews
    }
  };

  if (delayMs > 0) {
    window.setTimeout(runSpeak, delayMs);
  } else {
    runSpeak();
  }
}

async function ensureAndroidChannel(): Promise<void> {
  if (channelReady || Capacitor.getPlatform() !== "android") return;
  try {
    await LocalNotifications.createChannel({
      id: ANDROID_CHANNEL_ID,
      name: "Temporizadores de cocina",
      description: "Avisos cuando finaliza un paso de receta o batch cooking",
      importance: 5,
      visibility: 1,
      vibration: true,
      lights: true,
    });
    channelReady = true;
  } catch {
    // Non-fatal
  }
}

export async function requestTimerNotificationPermission(): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      const current = await LocalNotifications.checkPermissions();
      if (current.display === "granted") {
        await ensureAndroidChannel();
        return true;
      }
      const next = await LocalNotifications.requestPermissions();
      if (next.display === "granted") {
        await ensureAndroidChannel();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  if (typeof window !== "undefined" && "Notification" in window) {
    if (Notification.permission === "granted") return true;
    if (Notification.permission === "default") {
      try {
        const res = await Notification.requestPermission();
        return res === "granted";
      } catch {
        return false;
      }
    }
  }
  return false;
}

export async function scheduleNativeTimerNotification(
  notificationId: number,
  ctx: TimerAlertContext,
  remainingSeconds: number,
): Promise<void> {
  if (!Capacitor.isNativePlatform() || remainingSeconds <= 0) return;
  const granted = await requestTimerNotificationPermission();
  if (!granted) return;

  const { title, body } = buildTimerAlertCopy(ctx);
  try {
    await LocalNotifications.cancel({ notifications: [{ id: notificationId }] });
    await LocalNotifications.schedule({
      notifications: [
        {
          id: notificationId,
          title,
          body,
          channelId: ANDROID_CHANNEL_ID,
          schedule: { at: new Date(Date.now() + remainingSeconds * 1000), allowWhileIdle: true },
          autoCancel: true,
        },
      ],
    });
  } catch {
    // Ignore scheduling errors
  }
}

export async function cancelNativeTimerNotification(notificationId: number): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.cancel({ notifications: [{ id: notificationId }] });
  } catch {
    // Ignore cancel errors
  }
}

export function fireWebTimerNotification(ctx: TimerAlertContext): void {
  if (Capacitor.isNativePlatform()) return;
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  const { title, body } = buildTimerAlertCopy(ctx);
  try {
    new Notification(title, {
      body,
      icon: "/logo.png",
      tag: `notcooked-timer-${ctx.stepNumber ?? "step"}`,
    });
  } catch {
    // Ignore Notification constructor restrictions in some WebViews
  }
}

export function triggerTimerCompletionAlert(
  ctx: TimerAlertContext,
  options: { soundEnabled?: boolean } = {},
): TimerAlertCopy {
  const copy = buildTimerAlertCopy(ctx);
  if (options.soundEnabled !== false) {
    const melodyMs = playCompletionMelody();
    speakStepFinished(ctx, melodyMs > 0 ? Math.min(melodyMs, 1350) : 0);
  }
  fireWebTimerNotification(ctx);
  return copy;
}
