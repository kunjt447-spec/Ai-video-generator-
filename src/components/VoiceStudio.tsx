import React, {useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  Download,
  Loader2,
  Mic,
  Scissors,
  Upload,
  Volume2,
} from 'lucide-react';
import {VOICE_PRESETS} from '../lib/studioConfig';
import {useStudio} from '../context/StudioContext';

const STYLE_OPTIONS = [
  'Clear, natural studio narrator',
  'Warm dramatic movie storyteller',
  'Serene, reverent devotional narrator',
  'Energetic, playful cartoon character',
  'Deep epic cinema trailer voice',
  'Crisp modern YouTube presenter',
];

interface VoiceStudioProps {
  initialText?: string;
  initialLang?: 'en' | 'hi';
  onSendToEditor: () => void;
}

export const VoiceStudio: React.FC<VoiceStudioProps> = ({
  initialText,
  initialLang = 'en',
  onSendToEditor,
}) => {
  const {apiFetch, addEditorAsset, user, recordGeneration} = useStudio();
  const [text, setText] = useState(
    initialText ||
      (initialLang === 'hi'
        ? 'नमस्ते! एआई वीडियो स्टूडियो में आपका स्वागत है। आइए मिलकर एक अद्भुत कहानी रचें।'
        : 'Welcome to AI Video Studio. Every great film begins with a single vivid voice and a clear frame.')
  );
  const [language, setLanguage] = useState<'en-US' | 'hi-IN'>(
    initialLang === 'hi' ? 'hi-IN' : 'en-US'
  );
  const [voice, setVoice] = useState<'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir'>('Kore');
  const [style, setStyle] = useState(STYLE_OPTIONS[0]);
  const [expressive, setExpressive] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioMime, setAudioMime] = useState('audio/wav');
  const [modelUsed, setModelUsed] = useState<string | null>(null);

  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const uploadRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialText) setText(initialText);
    if (initialLang) setLanguage(initialLang === 'hi' ? 'hi-IN' : 'en-US');
  }, [initialText, initialLang]);

  const handleGenerateVoice = async () => {
    if (!text.trim()) return;
    setGenerating(true);
    setError(null);
    setAudioUrl(null);
    try {
      const res = await apiFetch('/api/ai/voice', {
        method: 'POST',
        body: JSON.stringify({text, language, voice, style, expressive}),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Voice synthesis failed.');
        if (user) {
          await recordGeneration({
            projectId: '',
            toolId: 'voice-studio',
            mode: 'voice',
            prompt: text.slice(0, 500),
            status: 'failed',
            creditsCharged: 0,
            modelUsed: expressive ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts',
            aspectRatio: 'audio',
            durationSec: 0,
            quality: '24kHz',
            outputSummary: '',
            errorMessage: String(data.message || '').slice(0, 500),
          });
        }
        return;
      }

      const mime = data.mimeType || 'audio/wav';
      const url = `data:${mime};base64,${data.audioBase64}`;
      setAudioUrl(url);
      setAudioMime(mime);
      setModelUsed(data.modelUsed || 'gemini-3.8-flash-lite-tts');
      addEditorAsset({
        id: `vo-${Date.now()}`,
        name: `Voiceover (${voice} · ${language}).wav`,
        type: 'audio',
        url,
        durationSec: Math.max(4, Math.round(text.split(/\s+/).length / 2.4)),
      });
      if (user) {
        await recordGeneration({
          projectId: '',
          toolId: 'voice-studio',
          mode: 'voice',
          prompt: text.slice(0, 500),
          status: 'completed',
          creditsCharged: 0,
          modelUsed: data.modelUsed || 'gemini-3.8-flash-lite-tts',
          aspectRatio: 'audio',
          durationSec: Math.max(4, Math.round(text.split(/\s+/).length / 2.4)),
          quality: '24kHz',
          outputSummary: `${voice} (${language}) synthesized.`,
          errorMessage: '',
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setGenerating(false);
    }
  };

  const handleUploadVoiceOver = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('audio/')) {
      setError('Please upload an MP3, WAV, M4A, or WebM audio file.');
      return;
    }
    const url = URL.createObjectURL(file);
    setAudioUrl(url);
    setAudioMime(file.type);
    setUploadedName(file.name);
    setModelUsed('Uploaded voice-over');
    addEditorAsset({
      id: `up-vo-${Date.now()}`,
      name: file.name,
      type: 'audio',
      url,
      durationSec: 15,
    });
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="space-y-1">
        <p className="text-xs text-slate-400">
          Hindi &amp; English · Male, Female, Cartoon &amp; Narration · Real WAV Export
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
          AI Voice Generator
        </h1>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 studio-surface rounded-2xl p-6 space-y-5">
          {/* Language switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950/80 border border-slate-800">
              <button
                onClick={() => {
                  setLanguage('en-US');
                  if (text.startsWith('नमस्ते')) {
                    setText('Welcome to AI Video Studio. Every great film begins with a clear voice and compelling story.');
                  }
                }}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  language === 'en-US' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                English (en-US)
              </button>
              <button
                onClick={() => {
                  setLanguage('hi-IN');
                  if (text.startsWith('Welcome to AI Video Studio')) {
                    setText('नमस्ते! एआई वीडियो स्टूडियो में आपका स्वागत है। आइए आज एक यादगार कहानी तैयार करें।');
                  }
                }}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  language === 'hi-IN' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Hindi (hi-IN)
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={expressive}
                onChange={(e) => setExpressive(e.target.checked)}
                className="accent-indigo-500 rounded"
              />
              Expressive character mode
            </label>
          </div>

          {/* Script text */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <label htmlFor="voice-script">Voice-Over Script</label>
              <span className="font-mono tabular-nums">{text.length} / 2500</span>
            </div>
            <textarea
              id="voice-script"
              rows={5}
              maxLength={2500}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write your narration or dialogue in English or Hindi..."
              className="w-full bg-slate-950/70 border border-slate-800 rounded-lg px-3.5 py-3 text-sm text-white leading-relaxed placeholder-slate-500 focus:border-indigo-500 resize-y"
            />
          </div>

          {/* Voice Selection */}
          <div className="space-y-2">
            <span className="text-xs text-slate-400">Select Voice</span>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {VOICE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => setVoice(preset.id)}
                  className={`rounded-xl p-3 text-left border transition-colors ${
                    voice === preset.id
                      ? 'border-indigo-500 bg-indigo-500/15'
                      : 'border-slate-800 bg-slate-950/50 hover:border-slate-700'
                  }`}
                >
                  <p className="text-sm font-medium text-white">{preset.label}</p>
                  <p className="text-xs text-slate-400">
                    {preset.gender} · {preset.role}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Style Direction */}
          <div className="space-y-2">
            <label htmlFor="voice-style" className="text-xs text-slate-400">
              Delivery Style
            </label>
            <select
              id="voice-style"
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-white"
            >
              {STYLE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={handleGenerateVoice}
              disabled={generating || !text.trim()}
              className="studio-gradient-btn px-5 py-2.5 rounded-lg text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-60 whitespace-nowrap"
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Volume2 className="w-4 h-4" />}
              {generating ? 'Synthesizing...' : 'Generate Voice'}
            </button>

            <input
              ref={uploadRef}
              type="file"
              accept="audio/*"
              onChange={handleUploadVoiceOver}
              className="hidden"
            />
            <button
              onClick={() => uploadRef.current?.click()}
              className="px-4 py-2.5 rounded-lg text-sm font-medium border border-slate-700 bg-slate-900/70 text-slate-200 hover:bg-slate-800 flex items-center gap-2 whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              Upload Voice-Over
            </button>
          </div>
        </div>

        {/* Right Audio Monitor */}
        <div className="lg:col-span-5 studio-surface rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Audio Preview</span>
            {modelUsed && <span className="font-mono text-indigo-300">{modelUsed}</span>}
          </div>

          {audioUrl ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-5 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-indigo-500/20 text-indigo-300 flex items-center justify-center">
                    <Mic className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">
                      {uploadedName || `${voice} · ${language}`}
                    </p>
                    <p className="text-xs text-slate-400 truncate">{style}</p>
                  </div>
                </div>
                <audio src={audioUrl} controls className="w-full" />
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={audioUrl}
                  download={
                    uploadedName ||
                    `voice-${voice.toLowerCase()}-${language}.${audioMime.includes('wav') ? 'wav' : 'mp3'}`
                  }
                  className="studio-gradient-btn px-4 py-2 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Audio
                </a>
                <button
                  onClick={onSendToEditor}
                  className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 flex items-center gap-1.5"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  Send to Editing Studio
                </button>
              </div>
              <p className="text-xs text-slate-400">
                This audio clip is also queued in your Editing Studio asset tray so you can layer it directly onto your timeline.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-800 bg-slate-950/45 py-12 px-6 text-center space-y-2">
              <Volume2 className="w-8 h-8 text-slate-500 mx-auto" />
              <p className="text-sm font-medium text-slate-200">No voice clip yet</p>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                Click Generate Voice for real 24kHz studio narration or upload your own voice-over file.
              </p>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-amber-500/35 bg-amber-950/35 p-3.5 flex items-start gap-2.5 text-xs text-amber-100 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
