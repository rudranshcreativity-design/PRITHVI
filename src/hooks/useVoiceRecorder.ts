import { useCallback, useEffect, useRef, useState } from 'react';

export interface VoiceRecorderOptions {
  language: string;
  onTranscript: (transcript: string) => void;
  onError?: (message: string) => void;
  maxDurationSec?: number;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

function pickAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

async function safeReadJson<T>(res: Response): Promise<{ ok: boolean; data: T | null; rawText: string }> {
  const rawText = await res.text();
  try {
    return { ok: res.ok, data: JSON.parse(rawText) as T, rawText };
  } catch {
    return { ok: false, data: null, rawText };
  }
}

export function useVoiceRecorder({
  language,
  onTranscript,
  onError,
  maxDurationSec = 30,
}: VoiceRecorderOptions) {
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [error, setError] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoStopRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speechRecRef = useRef<SpeechRecognitionInstance | null>(null);
  const usingFallbackRef = useRef(false);
  const languageRef = useRef(language);
  const onTranscriptRef = useRef(onTranscript);
  const onErrorRef = useRef(onError);

  languageRef.current = language;
  onTranscriptRef.current = onTranscript;
  onErrorRef.current = onError;

  const emitError = useCallback((msg: string) => {
    setError(msg);
    onErrorRef.current?.(msg);
  }, []);

  const clearTimers = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (autoStopRef.current) {
      clearTimeout(autoStopRef.current);
      autoStopRef.current = null;
    }
  }, []);

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const cleanup = useCallback(() => {
    clearTimers();
    try {
      speechRecRef.current?.stop();
    } catch {
      // Ignore cleanup error
    }
    speechRecRef.current = null;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore cleanup error
      }
    }
    mediaRecorderRef.current = null;
    stopTracks();
  }, [clearTimers, stopTracks]);

  useEffect(() => cleanup, [cleanup]);

  const transcribeBlob = useCallback(
    async (blob: Blob, mimeType: string) => {
      if (!blob || blob.size < 250) {
        emitError('Audio clip was too short. Tap the mic, speak for at least 1 second, then tap Stop.');
        return;
      }
      setTranscribing(true);
      setError('');
      try {
        const audioBase64 = await blobToBase64(blob);
        const res = await fetch('/api/assistant/transcribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audioBase64,
            mimeType: mimeType || blob.type || 'audio/webm',
            language: languageRef.current,
          }),
        });
        const parsed = await safeReadJson<{ transcript?: string; error?: string }>(res);
        if (!res.ok || !parsed.data?.transcript) {
          emitError(
            parsed.data?.error ||
              (res.status === 413
                ? 'Audio clip was too large. Please record a shorter clip.'
                : `Voice transcription failed (${res.status}). Please try again or type your message.`)
          );
          return;
        }
        onTranscriptRef.current(parsed.data.transcript);
      } catch {
        emitError('Could not upload voice clip. Check your connection and try again.');
      } finally {
        setTranscribing(false);
      }
    },
    [emitError]
  );

  const startSpeechFallback = useCallback(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      emitError('Microphone recording is not supported in this browser. Try Chrome, Edge, or Safari, or type directly.');
      return;
    }

    usingFallbackRef.current = true;
    const rec = new Rec();
    rec.lang = languageRef.current;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      const text = ev.results?.[0]?.[0]?.transcript || '';
      if (text.trim()) {
        onTranscriptRef.current(text.trim());
      } else {
        emitError('No speech detected. Please speak closer to the microphone.');
      }
    };
    rec.onerror = (ev) => {
      const code = ev.error || '';
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        emitError('Microphone access is blocked. Please allow microphone permission in your browser settings.');
      } else if (code === 'language-not-supported') {
        emitError('Your browser does not support dictation for this language. Please switch browser or type directly.');
      } else if (code === 'no-speech') {
        emitError('No speech heard. Please tap the mic and speak clearly.');
      } else {
        emitError('Voice input interrupted. Please try again or type directly.');
      }
      setRecording(false);
      clearTimers();
    };
    rec.onend = () => {
      setRecording(false);
      clearTimers();
      usingFallbackRef.current = false;
    };

    speechRecRef.current = rec;
    setElapsedSec(0);
    setRecording(true);
    timerRef.current = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    try {
      rec.start();
    } catch {
      setRecording(false);
      clearTimers();
      emitError('Could not start voice recognition. Please allow microphone access and try again.');
    }
  }, [clearTimers, emitError]);

  const stop = useCallback(() => {
    clearTimers();
    if (usingFallbackRef.current) {
      try {
        speechRecRef.current?.stop();
      } catch {
        // Ignore stop error
      }
      setRecording(false);
      return;
    }
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== 'inactive') {
      try {
        mr.stop();
      } catch {
        setRecording(false);
        stopTracks();
      }
    } else {
      setRecording(false);
      stopTracks();
    }
  }, [clearTimers, stopTracks]);

  const start = useCallback(async () => {
    setError('');
    if (transcribing || recording) return;

    const canRecord =
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined';

    if (!canRecord) {
      startSpeechFallback();
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        emitError('Microphone permission denied. Please allow mic access in your browser site settings and try again.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        emitError('No microphone detected on this device. Please connect a mic or type your message.');
      } else if (name === 'NotReadableError') {
        emitError('Microphone is currently in use by another app. Close it and try again.');
      } else {
        // Try browser speech recognition only as a fallback if getUserMedia errored unexpectedly
        emitError('Could not access microphone. Allow mic access in browser settings or type directly.');
      }
      return;
    }

    const mimeType = pickAudioMimeType();
    let recorder: MediaRecorder;
    try {
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    } catch {
      try {
        recorder = new MediaRecorder(stream);
      } catch {
        stream.getTracks().forEach((t) => t.stop());
        startSpeechFallback();
        return;
      }
    }

    streamRef.current = stream;
    mediaRecorderRef.current = recorder;
    chunksRef.current = [];
    usingFallbackRef.current = false;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunksRef.current.push(ev.data);
      }
    };

    recorder.onstop = () => {
      clearTimers();
      setRecording(false);
      const blobType = recorder.mimeType || mimeType || 'audio/webm';
      const blob = new Blob(chunksRef.current, { type: blobType });
      chunksRef.current = [];
      mediaRecorderRef.current = null;
      stopTracks();
      void transcribeBlob(blob, blobType);
    };

    recorder.onerror = () => {
      clearTimers();
      setRecording(false);
      stopTracks();
      emitError('Recording stopped unexpectedly. Please try again.');
    };

    setElapsedSec(0);
    setRecording(true);
    timerRef.current = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    autoStopRef.current = setTimeout(() => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
    }, maxDurationSec * 1000);

    recorder.start(250);
  }, [clearTimers, emitError, maxDurationSec, recording, startSpeechFallback, stopTracks, transcribeBlob, transcribing]);

  const toggle = useCallback(() => {
    if (recording) {
      stop();
    } else {
      void start();
    }
  }, [recording, start, stop]);

  const clearError = useCallback(() => setError(''), []);

  return {
    recording,
    transcribing,
    elapsedSec,
    error,
    clearError,
    start,
    stop,
    toggle,
  };
}

export function useGeminiSpeaker() {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId((prev) => (prev === null ? prev : null));
    setLoadingId((prev) => (prev === null ? prev : null));
  }, []);

  useEffect(() => stop, [stop]);

  const speak = useCallback(
    async (id: string, text: string, language: string) => {
      setError('');
      if (speakingId === id || loadingId === id) {
        stop();
        return;
      }
      stop();
      setLoadingId(id);

      try {
        const res = await fetch('/api/assistant/speak', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, language }),
        });
        const parsed = await safeReadJson<{ audioBase64?: string; mimeType?: string; error?: string }>(res);
        if (!res.ok || !parsed.data?.audioBase64) {
          setLoadingId(null);
          setError(parsed.data?.error || `Voice playback failed (${res.status}).`);
          return;
        }

        const audio = new Audio(
          `data:${parsed.data.mimeType || 'audio/wav'};base64,${parsed.data.audioBase64}`
        );
        audioRef.current = audio;
        audio.onended = () => {
          setSpeakingId(null);
          audioRef.current = null;
        };
        audio.onerror = () => {
          setSpeakingId(null);
          audioRef.current = null;
          setError('Your browser could not play the generated audio.');
        };
        setLoadingId(null);
        setSpeakingId(id);
        await audio.play();
      } catch {
        setLoadingId(null);
        setSpeakingId(null);
        setError('Audio playback was blocked by the browser. Tap Listen again.');
      }
    },
    [loadingId, speakingId, stop]
  );

  return {
    speakingId,
    loadingId,
    error,
    clearError: () => setError(''),
    speak,
    stop,
  };
}
