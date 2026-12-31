import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Bot,
  Check,
  Copy,
  Loader2,
  Mic,
  MicOff,
  PhoneCall,
  Send,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { usePrithvi } from '../../context/PrithviContext';
import { useGeminiSpeaker, useVoiceRecorder } from '../../hooks/useVoiceRecorder';
import type { RouteId } from '../../types/prithvi';

export interface AssistantLanguageOption {
  code: 'en-IN' | 'or-IN' | 'hi-IN' | 'bn-IN' | 'te-IN';
  label: string;
  native: string;
}

export const REGIONAL_LANGUAGES: AssistantLanguageOption[] = [
  { code: 'en-IN', label: 'English', native: 'English' },
  { code: 'or-IN', label: 'Odia', native: 'ଓଡ଼ିଆ' },
  { code: 'hi-IN', label: 'Hindi', native: 'हिन्दी' },
  { code: 'bn-IN', label: 'Bengali', native: 'বাংলা' },
  { code: 'te-IN', label: 'Telugu', native: 'తెలుగు' },
];

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  error?: boolean;
}

function getWelcomeMsg(portalMode: 'citizen' | 'command_centre', userName?: string): ChatMsg {
  const greet = userName ? `Namaskar, ${userName}! ` : 'Namaskar! ';
  return {
    id: `welcome_${portalMode}`,
    role: 'assistant',
    text:
      portalMode === 'citizen'
        ? `${greet}I am PRITHVI AI Assistant. Ask about nearby shelters, flood safety, emergency numbers, or tap the mic to speak in Odia, Hindi, Bengali, Telugu, or English.`
        : `${greet}PRITHVI AI Assistant is connected to your scenario snapshot. Ask about Cuttack hazard risks, road closures, Bayesian confidence, hospital beds, or mitigation priorities.`,
  };
}

function getQuickPrompts(
  portalMode: 'citizen' | 'command_centre',
  language: AssistantLanguageOption['code']
): string[] {
  if (portalMode === 'citizen') {
    if (language === 'or-IN') {
      return [
        'କଟକରେ ନିକଟତମ ଆଶ୍ରୟସ୍ଥଳ କେଉଁଠି?',
        'ବନ୍ୟା ସମୟରେ କଣ ସତର୍କତା ନେବି?',
        'ଜରୁରୀକାଳୀନ ନମ୍ବରଗୁଡ଼ିକ କଣ?',
      ];
    }
    if (language === 'hi-IN') {
      return [
        'कटक में सबसे नज़दीकी आश्रय स्थल कहाँ है?',
        'जलभराव के समय क्या सावधानी रखें?',
        'आपातकालीन नंबर क्या हैं?',
      ];
    }
    if (language === 'bn-IN') {
      return [
        'কটকে কাছাকাছি আশ্রয়কেন্দ্র কোথায়?',
        'বন্যার সময় কী সতর্কতা নেব?',
        'জরুরি যোগাযোগের নম্বর কী?',
      ];
    }
    if (language === 'te-IN') {
      return [
        'కటక్‌లో సమీప ఆశ్రయం ఎక్కడ ఉంది?',
        'వరద సమయంలో ఏ జాగ్రత్తలు తీసుకోవాలి?',
        'అత్యవసర ఫోన్ నంబర్లు ఏమిటి?',
      ];
    }
    return [
      'Where is the nearest safe shelter in Cuttack?',
      'What should I do during urban waterlogging?',
      'Emergency contacts in Odisha',
    ];
  }
  return [
    'Summarize current simulated risks in Cuttack',
    'Which corridor needs drain clearance first?',
    'Explain confidence vs. response priority',
  ];
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function AiAssistantDrawer({
  open,
  onClose,
  portalMode,
}: {
  open: boolean;
  onClose: () => void;
  portalMode: 'citizen' | 'command_centre';
}) {
  const {
    alerts,
    regions,
    hospitals,
    shelters,
    sensors,
    roadEdges,
    citizenReports,
    hazards,
    twinTimeHour,
    activeRoute,
    setActiveRoute,
    accountProfile,
    user,
    preferredLanguage: language,
    setPreferredLanguage: setLanguage,
  } = usePrithvi();

  const userName = accountProfile?.fullName || user?.displayName || '';
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>(() => [getWelcomeMsg(portalMode, userName)]);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const prevPortalRef = useRef(portalMode);

  const speaker = useGeminiSpeaker();
  const speakerStop = speaker.stop;

  const voice = useVoiceRecorder({
    language,
    onTranscript: (transcript) => {
      setInput((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
    },
  });
  const voiceStop = voice.stop;
  const isRecording = voice.recording;

  useEffect(() => {
    if (prevPortalRef.current !== portalMode) {
      prevPortalRef.current = portalMode;
      speakerStop();
      voiceStop();
      setMessages([getWelcomeMsg(portalMode, userName)]);
    }
  }, [portalMode, speakerStop, userName, voiceStop]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    if (!open) {
      speakerStop();
      if (isRecording) voiceStop();
    }
  }, [isRecording, open, speakerStop, voiceStop]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  if (!open) return null;

  const quickPrompts = getQuickPrompts(portalMode, language);
  const activeLang = REGIONAL_LANGUAGES.find((l) => l.code === language) || REGIONAL_LANGUAGES[0];

  const contextSummary = [
    userName ? `User: ${userName}${accountProfile?.locality ? ` (${accountProfile.locality})` : ''}.` : '',
    `View: ${portalMode === 'citizen' ? 'Citizen Portal' : `Command Centre (${activeRoute})`}.`,
    `Digital Twin Hour: T+${twinTimeHour}h.`,
    `Active Hazards: ${hazards.filter((h) => h.status === 'Active').map((h) => `${h.category} in ${h.regionName} (score=${h.riskScore})`).join('; ') || 'none'}.`,
    `Regions: ${regions.map((r) => `${r.name} (vuln=${Math.round(r.vulnerabilityIndex * 100)})`).join('; ')}.`,
    `Active Alerts: ${alerts.filter((a) => a.status === 'Active' || a.status === 'Awaiting Approval').map((a) => `${a.severity}: ${a.title}`).join('; ') || 'none'}.`,
    `Closed Roads: ${roadEdges.filter((e) => e.closed).map((e) => e.name).join(', ') || 'none'}.`,
    `Hospitals: ${hospitals.length} open, ${hospitals.reduce((a, h) => a + h.availableBeds, 0)} free beds, ${hospitals.reduce((a, h) => a + h.icuAvailable, 0)} ICU free (demo).`,
    `Shelters: ${shelters.map((s) => `${s.name} (${s.capacity - s.occupied} free)`).join(', ')}.`,
    `Citizen Reports: ${citizenReports.length} total (${citizenReports.filter((r) => r.status === 'Submitted').length} awaiting review).`,
    `Faulty/Stale Sensors: ${sensors.filter((s) => s.status !== 'online').map((s) => `${s.deviceId}:${s.status}`).join(', ') || 'none'}.`,
  ]
    .filter(Boolean)
    .join(' ');

  const sendMessage = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || loading) return;
    setInput('');
    voice.clearError();
    speaker.clearError();

    const userMsg: ChatMsg = { id: `u_${Date.now()}`, role: 'user', text: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setLoading(true);

    try {
      const resp = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          language,
          portalMode,
          contextSummary,
          history: nextHistory
            .filter((m) => !m.error && !m.id.startsWith('welcome_'))
            .slice(-6)
            .map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const rawText = await resp.text();
      let data: { reply?: string; error?: string } = {};
      try {
        data = JSON.parse(rawText) as { reply?: string; error?: string };
      } catch {
        data = {
          error: resp.ok
            ? 'Received an unexpected response from the server.'
            : `Assistant service error (HTTP ${resp.status}). Please retry in a moment.`,
        };
      }

      if (!resp.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: 'assistant',
            text: data.error || `Could not reach PRITHVI AI Assistant (HTTP ${resp.status}).`,
            error: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { id: `a_${Date.now()}`, role: 'assistant', text: data.reply || '' },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: 'Network connection interrupted while contacting PRITHVI AI Assistant. Please try again.',
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const copyMessage = async (msg: ChatMsg) => {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const clearChat = () => {
    speaker.stop();
    voice.clearError();
    speaker.clearError();
    setMessages([getWelcomeMsg(portalMode, userName)]);
  };

  const jumpToModule = (route: RouteId) => {
    setActiveRoute(route);
    onClose();
  };

  const activeError = voice.error || speaker.error;

  return (
    <div className="fixed inset-0 z-50 flex justify-end no-print" role="dialog" aria-label="PRITHVI AI Assistant">
      <div className="flex-1 bg-black/60" onClick={onClose} aria-hidden="true" />
      <div className="w-full max-w-md bg-[#060C18]/95 backdrop-blur-md border-l border-white/12 shadow-[0_0_60px_rgba(0,0,0,0.75)] flex flex-col animate-drawer-in h-full">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2 bg-white/[0.03]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300 shrink-0 shadow-[0_0_18px_rgba(56,189,248,0.22)]">
              <Bot className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white truncate">PRITHVI AI Assistant</div>
              <div className="text-[11px] text-slate-300/80 truncate">
                AI chat, voice input &amp; read-aloud · 5 languages
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={clearChat}
              aria-label="Clear conversation"
              title="Clear conversation"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Assistant"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Regional language selector */}
        <div className="px-4 py-2.5 border-b border-white/10 bg-black/25 flex items-center gap-1.5 overflow-x-auto">
          {REGIONAL_LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              type="button"
              onClick={() => setLanguage(lang.code)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                language === lang.code
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/50'
                  : 'text-slate-400 hover:text-white border border-transparent hover:border-white/15'
              }`}
            >
              {lang.native}
            </button>
          ))}
        </div>

        {/* Quick module jumps */}
        <div className="px-4 py-2 border-b border-white/10 bg-white/[0.02] flex items-center gap-1.5 overflow-x-auto text-[11px]">
          {portalMode === 'command_centre' ? (
            <>
              <button
                type="button"
                onClick={() => jumpToModule('ambulance-router')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/[0.05] border border-white/10 text-slate-200 hover:border-sky-400/50 hover:text-sky-200 whitespace-nowrap shrink-0"
              >
                Ambulance Router <ArrowUpRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => jumpToModule('digital-twin-4d')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/[0.05] border border-white/10 text-slate-200 hover:border-sky-400/50 hover:text-sky-200 whitespace-nowrap shrink-0"
              >
                4D Twin <ArrowUpRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => jumpToModule('report-verification')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/[0.05] border border-white/10 text-slate-200 hover:border-sky-400/50 hover:text-sky-200 whitespace-nowrap shrink-0"
              >
                Verify Reports <ArrowUpRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => jumpToModule('pmie-dashboard')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/[0.05] border border-white/10 text-slate-200 hover:border-sky-400/50 hover:text-sky-200 whitespace-nowrap shrink-0"
              >
                PMIE Math <ArrowUpRight className="w-3 h-3" />
              </button>
            </>
          ) : (
            <>
              <a
                href="tel:112"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-600/20 border border-rose-400/45 text-rose-200 whitespace-nowrap shrink-0"
              >
                <PhoneCall className="w-3 h-3" /> Call 112
              </a>
              <a
                href="tel:108"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-600/20 border border-sky-400/45 text-sky-200 whitespace-nowrap shrink-0"
              >
                <PhoneCall className="w-3 h-3" /> Ambulance 108
              </a>
            </>
          )}
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'} animate-fade-up`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-sky-600 text-white rounded-br-sm shadow-[0_6px_18px_rgba(2,132,199,0.3)]'
                    : m.error
                      ? 'bg-rose-500/12 border border-rose-400/45 text-rose-200 rounded-bl-sm'
                      : 'bg-white/[0.06] border border-white/12 text-slate-100 rounded-bl-sm'
                }`}
              >
                {m.text}
              </div>
              {m.role === 'assistant' && !m.error && (
                <div className="mt-1 ml-1 flex items-center gap-3 text-[10px] text-slate-400">
                  <button
                    type="button"
                    onClick={() => void speaker.speak(m.id, m.text, language)}
                    className="inline-flex items-center gap-1 hover:text-sky-300 transition-colors"
                  >
                    {speaker.loadingId === m.id ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin text-sky-300" /> Loading voice…
                      </>
                    ) : speaker.speakingId === m.id ? (
                      <>
                        <VolumeX className="w-3 h-3 text-sky-300" /> Stop
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3 h-3" /> Listen
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyMessage(m)}
                    className="inline-flex items-center gap-1 hover:text-sky-300 transition-colors"
                  >
                    {copiedId === m.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-300 bg-white/[0.06] border border-white/12 rounded-2xl rounded-bl-sm px-3.5 py-2.5 w-fit">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
              Thinking…
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Quick prompts */}
        {messages.length <= 2 && (
          <div className="px-4 pb-2 flex flex-wrap gap-1.5">
            {quickPrompts.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => void sendMessage(p)}
                className="text-left text-[11px] px-2.5 py-1.5 rounded-lg bg-white/[0.05] border border-white/12 text-slate-200 hover:border-sky-400/50 hover:text-sky-200 transition-colors"
              >
                {p}
              </button>
            ))}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="p-3 border-t border-white/10 bg-black/35 space-y-2"
        >
          {voice.recording && (
            <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-400/40 text-[11px] text-rose-100">
              <span className="flex items-center gap-2">
                <span className="flex items-end gap-0.5 h-3.5">
                  <span className="w-1 h-2 bg-rose-300 rounded-full voice-bar" />
                  <span className="w-1 h-3.5 bg-rose-300 rounded-full voice-bar" style={{ animationDelay: '0.15s' }} />
                  <span className="w-1 h-2.5 bg-rose-300 rounded-full voice-bar" style={{ animationDelay: '0.3s' }} />
                </span>
                Recording in {activeLang.label} · {formatTimer(voice.elapsedSec)}
              </span>
              <button type="button" onClick={voice.stop} className="font-semibold underline">
                Stop &amp; Transcribe
              </button>
            </div>
          )}

          {voice.transcribing && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-sky-500/15 border border-sky-400/40 text-[11px] text-sky-100">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-300 shrink-0" />
              Transcribing your {activeLang.label} voice…
            </div>
          )}

          {activeError && (
            <div className="flex items-start justify-between gap-2 px-3 py-2 rounded-lg bg-amber-500/12 border border-amber-400/40 text-[11px] text-amber-100 leading-snug">
              <span className="flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-300" />
                {activeError}
              </span>
              <button
                type="button"
                onClick={() => {
                  voice.clearError();
                  speaker.clearError();
                }}
                aria-label="Dismiss voice notice"
                className="text-amber-200/80 hover:text-white shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={voice.toggle}
              disabled={voice.transcribing}
              aria-label={voice.recording ? 'Stop voice recording' : `Speak in ${activeLang.label}`}
              title={voice.recording ? 'Stop & transcribe' : `Speak in ${activeLang.label}`}
              className={`p-2.5 rounded-xl border transition-colors shrink-0 disabled:opacity-50 ${
                voice.recording
                  ? 'bg-rose-600 border-rose-400 text-white shadow-[0_0_16px_rgba(244,63,94,0.45)]'
                  : 'bg-white/[0.06] border-white/15 text-slate-200 hover:border-sky-400/60 hover:text-sky-200'
              }`}
            >
              {voice.transcribing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : voice.recording ? (
                <MicOff className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask in ${activeLang.native}…`}
              aria-label="Message PRITHVI AI Assistant"
              className="flex-1 bg-white/[0.05] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              aria-label="Send message"
              className="p-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white transition-colors shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          <div className="text-[10px] text-slate-400 text-center">
            Emergency: call <strong className="text-amber-300">112</strong> / <strong className="text-amber-300">108</strong>. AI gives guidance, not official dispatch.
          </div>
        </form>
      </div>
    </div>
  );
}
