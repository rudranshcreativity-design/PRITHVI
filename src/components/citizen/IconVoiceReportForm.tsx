import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Building2,
  Car,
  CheckCircle2,
  Crosshair,
  Droplets,
  Flame,
  HeartPulse,
  Leaf,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  Mountain,
  ShieldAlert,
  Sparkles,
  Trees,
  Waves,
  Zap,
} from 'lucide-react';
import type { CitizenReport, ReportCategory } from '../../types/prithvi';
import { useVoiceRecorder } from '../../hooks/useVoiceRecorder';
import { REGIONAL_LANGUAGES, type AssistantLanguageOption } from '../assistant/AiAssistantDrawer';

export interface CategoryTile {
  id: ReportCategory;
  label: string;
  odia: string;
  hindi: string;
  tone: string;
  icon: React.ReactNode;
}

export const REPORT_CATEGORY_TILES: CategoryTile[] = [
  { id: 'Flood', label: 'Flood / Waterlog', odia: 'ବନ୍ୟା / ଜଳବନ୍ଦୀ', hindi: 'बाढ़ / जलभराव', tone: 'text-sky-400 border-sky-500/40 bg-sky-500/10', icon: <Waves className="w-5 h-5" /> },
  { id: 'Road blockage', label: 'Road Blocked', odia: 'ରାସ୍ତା ଅବରୋଧ', hindi: 'सड़क बंद', tone: 'text-amber-400 border-amber-500/40 bg-amber-500/10', icon: <Car className="w-5 h-5" /> },
  { id: 'Fallen tree', label: 'Fallen Tree', odia: 'ଗଛ ପଡ଼ିଛି', hindi: 'पेड़ गिरा', tone: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10', icon: <Trees className="w-5 h-5" /> },
  { id: 'Power outage', label: 'Power Outage', odia: 'ବିଦ୍ୟୁତ ବିଚ୍ଛିନ୍ନ', hindi: 'बिजली कटौती', tone: 'text-yellow-300 border-yellow-500/40 bg-yellow-500/10', icon: <Zap className="w-5 h-5" /> },
  { id: 'Fire incident', label: 'Fire Incident', odia: 'ଅଗ୍ନିକାଣ୍ଡ', hindi: 'आग की घटना', tone: 'text-rose-400 border-rose-500/40 bg-rose-500/10', icon: <Flame className="w-5 h-5" /> },
  { id: 'Damaged building', label: 'Building Damage', odia: 'ଘର କ୍ଷତିଗ୍ରସ୍ତ', hindi: 'भवन क्षतिग्रस्त', tone: 'text-orange-400 border-orange-500/40 bg-orange-500/10', icon: <Building2 className="w-5 h-5" /> },
  { id: 'Landslide', label: 'Landslide', odia: 'ଭୂସ୍ଖଳନ', hindi: 'भूस्खलन', tone: 'text-amber-300 border-amber-400/40 bg-amber-400/10', icon: <Mountain className="w-5 h-5" /> },
  { id: 'Water contamination', label: 'Unsafe Water', odia: 'ଦୂଷିତ ଜଳ', hindi: 'गंदा पानी', tone: 'text-cyan-400 border-cyan-500/40 bg-cyan-500/10', icon: <Droplets className="w-5 h-5" /> },
  { id: 'Medical emergency', label: 'Medical Help', odia: 'ଚିକିତ୍ସା ସହାୟତା', hindi: 'चिकित्सा सहायता', tone: 'text-rose-300 border-rose-400/45 bg-rose-500/15', icon: <HeartPulse className="w-5 h-5" /> },
  { id: 'Missing facility', label: 'Shelter / Aid Gap', odia: 'ଆଶ୍ରୟ ଅଭାବ', hindi: 'आश्रय समस्या', tone: 'text-indigo-300 border-indigo-500/40 bg-indigo-500/10', icon: <ShieldAlert className="w-5 h-5" /> },
  { id: 'Environmental hazard', label: 'Env. Hazard', odia: 'ପରିବେଶ ବିପଦ', hindi: 'पर्यावरण खतरा', tone: 'text-teal-400 border-teal-500/40 bg-teal-500/10', icon: <Leaf className="w-5 h-5" /> },
];

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function IconVoiceReportForm({
  coords,
  initialCategory,
  detectedLocality,
  locationStatus,
  locationAccuracy,
  onLocateNow,
  onSubmitReport,
  onSuccess,
  defaultLanguage = 'or-IN',
}: {
  coords: [number, number];
  initialCategory?: ReportCategory;
  detectedLocality?: string;
  locationStatus?: string;
  locationAccuracy?: number | null;
  onLocateNow?: () => void;
  onSubmitReport: (input: {
    category: ReportCategory;
    description: string;
    locality: string;
    coordinates: [number, number];
    severity: 'Low' | 'Moderate' | 'High' | 'Urgent';
    anonymous: boolean;
    hasPhoto: boolean;
    consentGiven: boolean;
  }) => Promise<{ ok: boolean; errors?: string[]; report?: CitizenReport }>;
  onSuccess?: (report: CitizenReport) => void;
  defaultLanguage?: AssistantLanguageOption['code'];
}) {
  const [category, setCategory] = useState<ReportCategory>(initialCategory || 'Flood');
  const [severity, setSeverity] = useState<'Low' | 'Moderate' | 'High' | 'Urgent'>('High');
  const [locality, setLocality] = useState(detectedLocality || '');
  const [description, setDescription] = useState('');
  const [anonymous, setAnonymous] = useState(true);
  const [hasPhoto, setHasPhoto] = useState(false);
  const [consentGiven, setConsentGiven] = useState(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [submittedReport, setSubmittedReport] = useState<CitizenReport | null>(null);

  const [voiceLang, setVoiceLang] = useState<AssistantLanguageOption['code']>(defaultLanguage);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [voiceIsError, setVoiceIsError] = useState(false);
  const [parsingAi, setParsingAi] = useState(false);

  const voice = useVoiceRecorder({
    language: voiceLang,
    onTranscript: (text) => {
      const langLabel = REGIONAL_LANGUAGES.find((l) => l.code === voiceLang)?.label || 'voice';
      setDescription((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
      setVoiceIsError(false);
      setVoiceNotice(`Captured in ${langLabel}. Tap "Auto-Fill with AI" to organize the report fields.`);
    },
    onError: (msg) => {
      setVoiceIsError(true);
      setVoiceNotice(msg);
    },
  });

  useEffect(() => {
    if (initialCategory) {
      setCategory(initialCategory);
    }
  }, [initialCategory]);

  useEffect(() => {
    setVoiceLang(defaultLanguage);
  }, [defaultLanguage]);

  useEffect(() => {
    if (detectedLocality && !locality.trim()) {
      setLocality(detectedLocality);
    }
  }, [detectedLocality, locality]);

  const handleToggleVoice = () => {
    if (!voice.recording) {
      setVoiceNotice('');
      setVoiceIsError(false);
    }
    voice.toggle();
  };

  const handleSmartParse = async () => {
    if (description.trim().length < 3 || parsingAi) return;
    setVoiceNotice('');
    setVoiceIsError(false);
    setParsingAi(true);
    try {
      const res = await fetch('/api/assistant/parse-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: description, language: voiceLang }),
      });
      const rawText = await res.text();
      let data: {
        category?: ReportCategory;
        severity?: 'Low' | 'Moderate' | 'High' | 'Urgent';
        locality?: string;
        descriptionEnglish?: string;
        error?: string;
      } = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        data = { error: `AI parser error (HTTP ${res.status}). Please retry.` };
      }
      if (!res.ok) {
        setVoiceIsError(true);
        setVoiceNotice(data.error || `Could not auto-structure the report (HTTP ${res.status}).`);
        return;
      }
      if (data.category) setCategory(data.category);
      if (data.severity) setSeverity(data.severity);
      if (data.locality && !locality.trim()) setLocality(data.locality);
      if (data.descriptionEnglish) setDescription(data.descriptionEnglish);
      setVoiceIsError(false);
      setVoiceNotice('AI structured your report fields. Please review and confirm before submitting.');
    } catch {
      setVoiceIsError(true);
      setVoiceNotice('Network error while contacting AI parser. Please try again.');
    } finally {
      setParsingAi(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormErrors([]);
    setSubmittedReport(null);
    const res = await onSubmitReport({
      category,
      description,
      locality,
      coordinates: coords,
      severity,
      anonymous,
      hasPhoto,
      consentGiven,
    });
    if (!res.ok && res.errors) {
      setFormErrors(res.errors);
      return;
    }
    if (res.report) {
      setSubmittedReport(res.report);
      onSuccess?.(res.report);
    }
    setLocality('');
    setDescription('');
    setHasPhoto(false);
    setConsentGiven(false);
    setVoiceNotice('');
    setVoiceIsError(false);
  };

  const activeLang = REGIONAL_LANGUAGES.find((l) => l.code === voiceLang) || REGIONAL_LANGUAGES[0];

  return (
    <form
      onSubmit={handleSubmit}
      className="prithvi-panel rounded-xl p-4 sm:p-5 space-y-4 animate-fade-up"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div>
          <h2 className="text-sm font-semibold text-white">Icon &amp; Voice Incident Report</h2>
          <p className="text-[11px] text-slate-300/80 mt-0.5">
            Tap an incident icon and speak in your language — AI transcribes automatically
          </p>
        </div>
        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-sky-300">
          <MapPin className="w-3 h-3" />
          {coords[0].toFixed(3)}°N, {coords[1].toFixed(3)}°E
          {locationAccuracy ? ` · ±${locationAccuracy}m` : ''}
        </span>
      </div>

      {submittedReport && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-xs text-emerald-200 flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
          <div>
            <div className="font-semibold">Report {submittedReport.id} received</div>
            <div className="text-emerald-200/80 mt-0.5">
              Queued for human verification · Priority {Math.round(submittedReport.responsePriority * 100)}%.
            </div>
          </div>
        </div>
      )}

      {formErrors.length > 0 && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-xs text-rose-200 space-y-1">
          {formErrors.map((er) => (
            <div key={er}>• {er}</div>
          ))}
        </div>
      )}

      {/* 1. Icon-based category picker */}
      <div>
        <div className="text-xs font-medium text-slate-300 mb-2">
          1. Tap what happened
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {REPORT_CATEGORY_TILES.map((tile) => {
            const active = category === tile.id;
            const localSub =
              voiceLang === 'or-IN' ? tile.odia : voiceLang === 'hi-IN' ? tile.hindi : '';
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => setCategory(tile.id)}
                className={`flex flex-col items-center justify-center gap-1 p-2.5 rounded-xl border text-center transition-all duration-150 min-h-[72px] ${
                  active
                    ? `${tile.tone} ring-1 ring-sky-400/50 scale-[1.02]`
                    : 'bg-black/30 border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <span className={active ? '' : 'text-slate-300'}>{tile.icon}</span>
                <span className="text-[11px] font-medium leading-tight">{tile.label}</span>
                {localSub && (
                  <span className="text-[9px] opacity-80 leading-tight">{localSub}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Severity selector */}
      <div>
        <div className="text-xs font-medium text-slate-300 mb-2">2. How urgent is it?</div>
        <div className="grid grid-cols-4 gap-2">
          {(['Low', 'Moderate', 'High', 'Urgent'] as const).map((level) => {
            const active = severity === level;
            const activeStyle =
              level === 'Urgent'
                ? 'bg-rose-600 text-white border-rose-500'
                : level === 'High'
                  ? 'bg-amber-500/20 text-amber-200 border-amber-500/60'
                  : level === 'Moderate'
                    ? 'bg-sky-500/20 text-sky-200 border-sky-500/60'
                    : 'bg-emerald-500/20 text-emerald-200 border-emerald-500/60';
            return (
              <button
                key={level}
                type="button"
                onClick={() => setSeverity(level)}
                className={`py-2 px-2 rounded-lg border text-xs font-medium transition-colors ${
                  active
                    ? activeStyle
                    : 'bg-black/30 border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                {level}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Regional voice input bar */}
      <div className="p-3 rounded-xl bg-black/30 border border-white/10 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-200">3. Speak in Regional Language</span>
          <div className="flex items-center gap-1 overflow-x-auto">
            {REGIONAL_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => setVoiceLang(lang.code)}
                className={`px-2 py-1 rounded text-[10px] font-medium whitespace-nowrap transition-colors ${
                  voiceLang === lang.code
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-500/45'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {lang.native}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleVoice}
            disabled={voice.transcribing}
            className={`flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold transition-all disabled:opacity-60 ${
              voice.recording
                ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/40'
                : 'bg-sky-600 hover:bg-sky-500 text-white'
            }`}
          >
            {voice.transcribing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Transcribing {activeLang.native}…
              </>
            ) : voice.recording ? (
              <>
                <span className="flex items-end gap-0.5 h-3.5">
                  <span className="w-1 h-2 bg-white rounded-full voice-bar" />
                  <span className="w-1 h-3.5 bg-white rounded-full voice-bar" style={{ animationDelay: '0.15s' }} />
                  <span className="w-1 h-2.5 bg-white rounded-full voice-bar" style={{ animationDelay: '0.3s' }} />
                </span>
                Recording {formatTimer(voice.elapsedSec)} · Stop
                <MicOff className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" />
                Speak in {activeLang.native}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleSmartParse()}
            disabled={description.trim().length < 3 || parsingAi}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl border border-white/15 bg-white/[0.06] hover:border-sky-400/60 text-xs font-medium text-sky-200 disabled:opacity-40 transition-colors"
          >
            {parsingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Auto-Fill with AI
          </button>
        </div>

        {voiceNotice && (
          <div
            className={`text-[11px] leading-snug flex items-start gap-1.5 ${
              voiceIsError ? 'text-amber-200' : 'text-sky-300'
            }`}
          >
            {voiceIsError && <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-300" />}
            <span>{voiceNotice}</span>
          </div>
        )}
      </div>

      {/* 4. Locality & Description */}
      <div className="text-xs">
        <div className="flex items-center justify-between mb-1">
          <label htmlFor="rep-loc" className="text-slate-300">
            Approximate Locality / Landmark
          </label>
          {onLocateNow && (
            <button
              type="button"
              onClick={() => {
                setLocality('');
                onLocateNow();
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-300 hover:text-sky-200"
            >
              {locationStatus === 'locating' ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Crosshair className="w-3 h-3" />
              )}
              {locationStatus === 'tracking' ? 'GPS Tracking · Refresh' : 'Auto-Detect GPS'}
            </button>
          )}
        </div>
        <input
          id="rep-loc"
          type="text"
          value={locality}
          onChange={(e) => setLocality(e.target.value)}
          placeholder="e.g. Badambadi Underpass, CDA Sector 7, Puri Road"
          className="w-full bg-white/[0.05] border border-white/15 rounded-lg px-3 py-2.5 text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
        />
      </div>

      <div className="text-xs">
        <label htmlFor="rep-desc" className="block text-slate-300 mb-1">
          Description (spoken or typed)
        </label>
        <textarea
          id="rep-desc"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Speak above or describe what you see objectively. Avoid names or faces."
          className="w-full bg-white/[0.05] border border-white/15 rounded-lg px-3 py-2.5 text-white placeholder:text-slate-400 resize-none focus:outline-none focus:border-sky-400"
        />
      </div>

      {/* Privacy & consent */}
      <div className="space-y-2 text-xs text-slate-300">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={anonymous}
            onChange={(e) => setAnonymous(e.target.checked)}
            className="accent-sky-500"
          />
          Submit anonymously (recommended)
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={hasPhoto}
            onChange={(e) => setHasPhoto(e.target.checked)}
            className="accent-sky-500"
          />
          Attach field photo reference (metadata stripped)
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={consentGiven}
            onChange={(e) => setConsentGiven(e.target.checked)}
            className="accent-sky-500"
          />
          I consent to privacy-safe verification and generalized map display.
        </label>
      </div>

      <button
        type="submit"
        className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors"
      >
        Submit Report to Verification Queue
      </button>
    </form>
  );
}
