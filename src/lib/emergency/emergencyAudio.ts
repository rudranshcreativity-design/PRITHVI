// Crash-safe synthesized emergency alert ringtone, vibration & browser Notification helpers.

let audioCtxRef: AudioContext | null = null;
let ringTimerRef: ReturnType<typeof setInterval> | null = null;

function canVibrate(): boolean {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return false;
    const ua = (navigator as unknown as { userActivation?: { hasBeenActive?: boolean } }).userActivation;
    return ua ? Boolean(ua.hasBeenActive) : false;
  } catch {
    return false;
  }
}

export function startEmergencyRingtone(): () => void {
  stopEmergencyRingtone();
  try {
    const AudioCtor =
      typeof window !== 'undefined'
        ? (window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
        : undefined;
    if (!AudioCtor) return () => {};

    const ctx = new AudioCtor();
    audioCtxRef = ctx;

    const playPulse = () => {
      try {
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.exponentialRampToValueAtTime(660, now + 0.18);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.36);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.09, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.44);
      } catch {
        // Ignore audio autoplay / policy errors silently
      }
    };

    playPulse();
    ringTimerRef = setInterval(() => {
      playPulse();
      if (canVibrate()) {
        try {
          navigator.vibrate([250, 120, 250]);
        } catch {
          // Vibration not supported
        }
      }
    }, 1100);
  } catch {
    // Web Audio unsupported
  }

  return stopEmergencyRingtone;
}

export function stopEmergencyRingtone(): void {
  const wasActive = Boolean(ringTimerRef || audioCtxRef);
  if (ringTimerRef) {
    clearInterval(ringTimerRef);
    ringTimerRef = null;
  }
  if (audioCtxRef) {
    try {
      audioCtxRef.close().catch(() => {});
    } catch {
      // Ignore close error
    }
    audioCtxRef = null;
  }
  if (wasActive && canVibrate()) {
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore
    }
  }
}

export async function requestAlertNotificationPermission(): Promise<'granted' | 'denied' | 'default' | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    if (Notification.permission === 'granted') return 'granted';
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return 'denied';
  }
}

export function showPriorityBrowserNotification(title: string, body: string, tag = 'prithvi-emergency'): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  try {
    const n = new Notification(title, {
      body,
      tag,
      requireInteraction: true,
      silent: false,
    });
    n.onclick = () => {
      try {
        window.focus();
        n.close();
      } catch {
        // Ignore focus error
      }
    };
    return true;
  } catch {
    return false;
  }
}
