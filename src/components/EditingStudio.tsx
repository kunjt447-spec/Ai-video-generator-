import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Film,
  Loader2,
  Music,
  Pause,
  Play,
  Plus,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {useStudio} from '../context/StudioContext';

interface TimelineClip {
  id: string;
  name: string;
  type: 'image' | 'video';
  url: string;
  trimStart: number;
  durationSec: number;
}

type EffectPreset = 'none' | 'cinema' | 'devotional' | 'mono' | 'vivid';
type TransitionType = 'none' | 'fade' | 'dissolve';

const RESOLUTIONS = {
  '16:9': {w: 960, h: 540},
  '9:16': {w: 540, h: 960},
  '1:1': {w: 720, h: 720},
} as const;

export const EditingStudio: React.FC = () => {
  const {editorAssets, removeEditorAsset} = useStudio();
  const [clips, setClips] = useState<TimelineClip[]>([
    {
      id: 'starter-1',
      name: 'Studio Stage Intro',
      type: 'image',
      url: '/src/assets/images/hero_studio_stage_1798650356090.jpg',
      trimStart: 0,
      durationSec: 4,
    },
    {
      id: 'starter-2',
      name: 'Himalayan Shrine',
      type: 'image',
      url: '/src/assets/images/tool_devotional_mahadev_1798650356290.jpg',
      trimStart: 0,
      durationSec: 4,
    },
  ]);

  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1'>('16:9');
  const [transition, setTransition] = useState<TransitionType>('fade');
  const [effect, setEffect] = useState<EffectPreset>('cinema');
  const [subtitleText, setSubtitleText] = useState('AI VIDEO STUDIO');
  const [subtitlePos, setSubtitlePos] = useState<'bottom' | 'center' | 'top'>('bottom');
  const [subtitleColor, setSubtitleColor] = useState('#ffffff');

  const [musicUrl, setMusicUrl] = useState<string | null>(null);
  const [musicName, setMusicName] = useState<string | null>(null);
  const [musicVolume, setMusicVolume] = useState(0.5);
  const [voiceUrl, setVoiceUrl] = useState<string | null>(null);
  const [voiceName, setVoiceName] = useState<string | null>(null);
  const [voiceVolume, setVoiceVolume] = useState(1.0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportedUrl, setExportedUrl] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaCacheRef = useRef<Map<string, HTMLImageElement | HTMLVideoElement>>(new Map());
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const startClockRef = useRef<number>(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const musicInputRef = useRef<HTMLInputElement>(null);
  const voiceInputRef = useRef<HTMLInputElement>(null);

  const totalDuration = clips.reduce((sum, c) => sum + Math.max(0.5, c.durationSec), 0);

  // Preload media elements for crisp canvas playback
  useEffect(() => {
    for (const clip of clips) {
      if (mediaCacheRef.current.has(clip.url)) continue;
      if (clip.type === 'image') {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = clip.url;
        mediaCacheRef.current.set(clip.url, img);
      } else {
        const vid = document.createElement('video');
        vid.crossOrigin = 'anonymous';
        vid.src = clip.url;
        vid.muted = true;
        vid.playsInline = true;
        vid.preload = 'auto';
        mediaCacheRef.current.set(clip.url, vid);
      }
    }
  }, [clips]);

  const drawFrame = useCallback(
    (timeSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const {w, h} = RESOLUTIONS[aspectRatio];
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      ctx.fillStyle = '#06070d';
      ctx.fillRect(0, 0, w, h);

      if (clips.length === 0) {
        ctx.fillStyle = '#64748b';
        ctx.font = '600 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Add video clips or images to begin editing', w / 2, h / 2);
        return;
      }

      // Find active clip
      let cursor = 0;
      let activeClip = clips[0];
      let localTime = 0;
      for (const c of clips) {
        const dur = Math.max(0.5, c.durationSec);
        if (timeSec < cursor + dur || c === clips[clips.length - 1]) {
          activeClip = c;
          localTime = Math.max(0, Math.min(dur, timeSec - cursor));
          break;
        }
        cursor += dur;
      }

      // Color filter
      let filterStr = 'none';
      if (effect === 'cinema') filterStr = 'contrast(1.08) saturate(1.12) brightness(0.96)';
      if (effect === 'devotional') filterStr = 'contrast(1.06) sepia(0.22) saturate(1.28)';
      if (effect === 'mono') filterStr = 'grayscale(1) contrast(1.15)';
      if (effect === 'vivid') filterStr = 'saturate(1.38) contrast(1.05)';
      ctx.filter = filterStr;

      // Subtle Ken Burns zoom on images for cinematic motion
      const el = mediaCacheRef.current.get(activeClip.url);
      if (el) {
        const progress = localTime / Math.max(0.5, activeClip.durationSec);
        const drawCover = (source: CanvasImageSource, sw: number, sh: number, alpha = 1) => {
          if (!sw || !sh) return;
          ctx.save();
          ctx.globalAlpha = alpha;
          const zoom = activeClip.type === 'image' ? 1 + progress * 0.06 : 1;
          const scale = Math.max(w / sw, h / sh) * zoom;
          const dw = sw * scale;
          const dh = sh * scale;
          ctx.drawImage(source, (w - dw) / 2, (h - dh) / 2, dw, dh);
          ctx.restore();
        };

        // Transition alpha
        let alpha = 1;
        const fadeDur = 0.55;
        if (transition === 'fade' || transition === 'dissolve') {
          if (localTime < fadeDur) alpha = localTime / fadeDur;
          else if (localTime > activeClip.durationSec - fadeDur)
            alpha = Math.max(0, (activeClip.durationSec - localTime) / fadeDur);
        }

        if (activeClip.type === 'image' && el instanceof HTMLImageElement && el.complete) {
          drawCover(el, el.naturalWidth, el.naturalHeight, alpha);
        } else if (activeClip.type === 'video' && el instanceof HTMLVideoElement) {
          const targetTime = activeClip.trimStart + localTime;
          if (Math.abs(el.currentTime - targetTime) > 0.25 && el.readyState >= 2) {
            el.currentTime = Math.min(el.duration || targetTime, targetTime);
          }
          if (el.readyState >= 2) drawCover(el, el.videoWidth, el.videoHeight, alpha);
        }
      }

      ctx.filter = 'none';

      // Subtle cinema vignette
      if (effect === 'cinema' || effect === 'devotional') {
        const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.28, w / 2, h / 2, w * 0.72);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(0,0,0,0.48)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      // Subtitle / Text Overlay
      if (subtitleText.trim()) {
        const fontSize = Math.round(Math.min(w, h) * 0.055);
        ctx.font = `700 ${fontSize}px Outfit, Plus Jakarta Sans, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const y =
          subtitlePos === 'top' ? h * 0.14 : subtitlePos === 'center' ? h * 0.5 : h * 0.86;
        const measured = ctx.measureText(subtitleText);
        const padX = 22;
        const padY = 12;
        ctx.fillStyle = 'rgba(6, 7, 13, 0.58)';
        ctx.fillRect(
          w / 2 - measured.width / 2 - padX,
          y - fontSize / 2 - padY / 2,
          measured.width + padX * 2,
          fontSize + padY
        );
        ctx.fillStyle = subtitleColor;
        ctx.fillText(subtitleText, w / 2, y);
      }
    },
    [aspectRatio, clips, effect, subtitleColor, subtitlePos, subtitleText, transition]
  );

  // Redraw when static properties change
  useEffect(() => {
    drawFrame(currentTime);
  }, [currentTime, drawFrame]);

  // Playback loop
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      musicAudioRef.current?.pause();
      voiceAudioRef.current?.pause();
      return;
    }

    startClockRef.current = performance.now() - currentTime * 1000;
    if (musicAudioRef.current && musicUrl) {
      musicAudioRef.current.volume = musicVolume;
      musicAudioRef.current.currentTime = currentTime % (musicAudioRef.current.duration || 30);
      void musicAudioRef.current.play().catch(() => {});
    }
    if (voiceAudioRef.current && voiceUrl) {
      voiceAudioRef.current.volume = voiceVolume;
      voiceAudioRef.current.currentTime = currentTime;
      void voiceAudioRef.current.play().catch(() => {});
    }

    const tick = () => {
      const elapsed = (performance.now() - startClockRef.current) / 1000;
      if (elapsed >= totalDuration) {
        setCurrentTime(0);
        setIsPlaying(false);
        return;
      }
      setCurrentTime(elapsed);
      drawFrame(elapsed);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, totalDuration, drawFrame, musicUrl, musicVolume, voiceUrl, voiceVolume]);

  const handleUploadMedia = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    for (const file of files) {
      const url = URL.createObjectURL(file);
      if (file.type.startsWith('video/')) {
        setClips((prev) => [
          ...prev,
          {id: `vid-${Date.now()}-${Math.random()}`, name: file.name, type: 'video', url, trimStart: 0, durationSec: 6},
        ]);
      } else if (file.type.startsWith('image/')) {
        setClips((prev) => [
          ...prev,
          {id: `img-${Date.now()}-${Math.random()}`, name: file.name, type: 'image', url, trimStart: 0, durationSec: 4},
        ]);
      }
    }
    e.target.value = '';
  };

  const handleUploadAudio = (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'music' | 'voice'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (kind === 'music') {
      setMusicUrl(url);
      setMusicName(file.name);
    } else {
      setVoiceUrl(url);
      setVoiceName(file.name);
    }
    e.target.value = '';
  };

  const moveClip = (idx: number, dir: -1 | 1) => {
    setClips((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || clips.length === 0) return;
    if (typeof MediaRecorder === 'undefined') {
      setExportError('Video export via MediaRecorder is not supported in this browser.');
      return;
    }

    setExporting(true);
    setExportError(null);
    setExportProgress(0);
    setExportedUrl(null);
    setIsPlaying(false);

    try {
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, {mimeType, videoBitsPerSecond: 3_500_000});
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, {type: 'video/webm'}));
      });

      recorder.start(250);
      const exportStart = performance.now();
      const targetMs = Math.max(1000, totalDuration * 1000);

      await new Promise<void>((resolve) => {
        const step = () => {
          const elapsedMs = performance.now() - exportStart;
          const t = Math.min(totalDuration, elapsedMs / 1000);
          drawFrame(t);
          setExportProgress(Math.min(99, Math.round((elapsedMs / targetMs) * 100)));
          if (elapsedMs >= targetMs) {
            resolve();
            return;
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });

      recorder.stop();
      const blob = await done;
      const outUrl = URL.createObjectURL(blob);
      setExportedUrl(outUrl);
      setExportProgress(100);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-slate-400">
            Trim &amp; Merge · Transitions · Subtitles · Effects · Voice &amp; Music
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Editing Studio
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,image/*"
            multiple
            onChange={handleUploadMedia}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-700 bg-slate-900/80 text-slate-200 hover:bg-slate-800 flex items-center gap-2 whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Add Media
          </button>
          <button
            onClick={handleExportVideo}
            disabled={exporting || clips.length === 0}
            className="studio-gradient-btn px-4 py-2 rounded-lg text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-60 whitespace-nowrap"
          >
            {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {exporting ? `Exporting ${exportProgress}%` : 'Export Video'}
          </button>
        </div>
      </div>

      {/* Hidden audio tracks for synchronized preview */}
      {musicUrl && <audio ref={musicAudioRef} src={musicUrl} loop />}
      {voiceUrl && <audio ref={voiceAudioRef} src={voiceUrl} />}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Canvas Preview & Transport */}
        <div className="lg:col-span-8 space-y-4">
          <div className="studio-surface rounded-2xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
              <span>Program Monitor</span>
              <span className="font-mono tabular-nums">
                {currentTime.toFixed(1)}s / {totalDuration.toFixed(1)}s · {aspectRatio}
              </span>
            </div>

            <div className="bg-black flex items-center justify-center p-4 min-h-[300px]">
              <canvas
                ref={canvasRef}
                className="max-h-[420px] max-w-full rounded-lg shadow-2xl"
              />
            </div>

            <div className="px-5 py-3.5 border-t border-slate-800/80 flex items-center gap-4">
              <button
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
                className="w-9 h-9 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center shrink-0 transition-colors"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>
              <input
                type="range"
                min={0}
                max={Math.max(0.5, totalDuration)}
                step={0.1}
                value={currentTime}
                onChange={(e) => {
                  setIsPlaying(false);
                  setCurrentTime(Number(e.target.value));
                }}
                aria-label="Timeline scrubber"
                className="flex-1 accent-indigo-500"
              />
              <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                {currentTime.toFixed(1)}s
              </span>
            </div>
          </div>

          {exportError && (
            <div className="rounded-lg border border-amber-500/35 bg-amber-950/35 p-3 text-xs text-amber-100">
              {exportError}
            </div>
          )}

          {exportedUrl && (
            <div className="studio-surface rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm text-white font-medium">
                Finished video exported ({totalDuration.toFixed(0)}s WebM)
              </div>
              <a
                href={exportedUrl}
                download="ai-video-studio-export.webm"
                className="studio-gradient-btn px-4 py-2 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Download Finished Video
              </a>
            </div>
          )}

          {/* Timeline Clips List */}
          <div className="studio-surface rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Timeline Sequence ({clips.length} clips)</h2>
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                Total {totalDuration.toFixed(1)}s
              </span>
            </div>

            {clips.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
                No clips on the timeline yet. Upload photos or videos above.
              </div>
            ) : (
              <div className="space-y-2.5">
                {clips.map((clip, idx) => (
                  <div
                    key={clip.id}
                    className="rounded-xl border border-slate-800 bg-slate-950/55 p-3 flex flex-wrap items-center gap-3"
                  >
                    <div className="w-10 h-10 rounded-lg bg-indigo-500/15 text-indigo-300 flex items-center justify-center shrink-0">
                      <Film className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-[140px]">
                      <p className="text-sm font-medium text-white truncate">{clip.name}</p>
                      <p className="text-xs text-slate-400">
                        {clip.type} · trim starts {clip.trimStart}s
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <label className="text-slate-400">Length</label>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={clip.durationSec}
                        onChange={(e) =>
                          setClips((prev) =>
                            prev.map((c) =>
                              c.id === clip.id
                                ? {...c, durationSec: Math.max(1, Math.min(30, Number(e.target.value) || 1))}
                                : c
                            )
                          )
                        }
                        className="w-14 bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono text-white"
                      />
                      <button
                        onClick={() => moveClip(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move clip earlier"
                        className="p-1.5 text-slate-400 hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => moveClip(idx, 1)}
                        disabled={idx === clips.length - 1}
                        aria-label="Move clip later"
                        className="p-1.5 text-slate-400 hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setClips((prev) => prev.filter((c) => c.id !== clip.id))}
                        aria-label="Remove clip"
                        className="p-1.5 text-rose-400 hover:text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Inspector Controls & Generated Assets */}
        <div className="lg:col-span-4 space-y-4">
          <div className="studio-surface rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-white">Scene &amp; Look</h2>

            <div className="space-y-1.5">
              <label className="text-xs text-slate-400">Frame Ratio</label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-950/80 border border-slate-800">
                {(['16:9', '9:16', '1:1'] as const).map((r) => (
                  <button
                    key={r}
                    onClick={() => setAspectRatio(r)}
                    className={`py-1.5 text-xs font-mono rounded-md ${
                      aspectRatio === r ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ed-transition" className="text-xs text-slate-400">
                Clip Transition
              </label>
              <select
                id="ed-transition"
                value={transition}
                onChange={(e) => setTransition(e.target.value as TransitionType)}
                className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
              >
                <option value="none">Hard Cut</option>
                <option value="fade">Fade to Black</option>
                <option value="dissolve">Smooth Dissolve</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ed-effect" className="text-xs text-slate-400">
                Color Grade / Effect
              </label>
              <select
                id="ed-effect"
                value={effect}
                onChange={(e) => setEffect(e.target.value as EffectPreset)}
                className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
              >
                <option value="none">Original</option>
                <option value="cinema">Cinema Vignette</option>
                <option value="devotional">Warm Golden</option>
                <option value="vivid">Neon Vivid</option>
                <option value="mono">Classic Monochrome</option>
              </select>
            </div>
          </div>

          <div className="studio-surface rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Type className="w-4 h-4 text-indigo-400" />
              <span>Subtitles &amp; Text</span>
            </div>
            <input
              type="text"
              value={subtitleText}
              onChange={(e) => setSubtitleText(e.target.value)}
              placeholder="Enter overlay text or subtitle"
              className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={subtitlePos}
                onChange={(e) => setSubtitlePos(e.target.value as 'bottom' | 'center' | 'top')}
                className="bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
              >
                <option value="bottom">Bottom</option>
                <option value="center">Center</option>
                <option value="top">Top</option>
              </select>
              <input
                type="color"
                aria-label="Subtitle text color"
                value={subtitleColor}
                onChange={(e) => setSubtitleColor(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950 p-1"
              />
            </div>
          </div>

          <div className="studio-surface rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Music className="w-4 h-4 text-sky-400" />
              <span>Music &amp; Voice Tracks</span>
            </div>

            <div className="space-y-2">
              <input
                ref={musicInputRef}
                type="file"
                accept="audio/*"
                onChange={(e) => handleUploadAudio(e, 'music')}
                className="hidden"
              />
              <button
                onClick={() => musicInputRef.current?.click()}
                className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-slate-950/60 hover:bg-slate-900 text-xs text-slate-200 flex items-center justify-between"
              >
                <span className="truncate">{musicName || 'Attach background music'}</span>
                <Plus className="w-3.5 h-3.5 shrink-0" />
              </button>
              {musicUrl && (
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={musicVolume}
                  onChange={(e) => setMusicVolume(Number(e.target.value))}
                  aria-label="Background music volume"
                  className="w-full accent-sky-500"
                />
              )}
            </div>

            <div className="space-y-2">
              <input
                ref={voiceInputRef}
                type="file"
                accept="audio/*"
                onChange={(e) => handleUploadAudio(e, 'voice')}
                className="hidden"
              />
              <button
                onClick={() => voiceInputRef.current?.click()}
                className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-slate-950/60 hover:bg-slate-900 text-xs text-slate-200 flex items-center justify-between"
              >
                <span className="truncate">{voiceName || 'Attach voice-over track'}</span>
                <Plus className="w-3.5 h-3.5 shrink-0" />
              </button>
              {voiceUrl && (
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={voiceVolume}
                  onChange={(e) => setVoiceVolume(Number(e.target.value))}
                  aria-label="Voice-over volume"
                  className="w-full accent-indigo-500"
                />
              )}
            </div>
          </div>

          {editorAssets.length > 0 && (
            <div className="studio-surface rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-white">Studio Tray ({editorAssets.length})</h2>
              <div className="space-y-2 max-h-52 overflow-y-auto">
                {editorAssets.map((asset) => (
                  <div
                    key={asset.id}
                    className="flex items-center justify-between gap-2 text-xs rounded-lg border border-slate-800 bg-slate-950/50 p-2.5"
                  >
                    <span className="truncate text-slate-200">{asset.name}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => {
                          if (asset.type === 'audio') {
                            setVoiceUrl(asset.url);
                            setVoiceName(asset.name);
                          } else {
                            const clipType: 'image' | 'video' = asset.type === 'video' ? 'video' : 'image';
                            setClips((prev) => [
                              ...prev,
                              {
                                id: `tray-${Date.now()}`,
                                name: asset.name,
                                type: clipType,
                                url: asset.url,
                                trimStart: 0,
                                durationSec: asset.durationSec,
                              },
                            ]);
                          }
                        }}
                        className="text-indigo-300 hover:text-indigo-200"
                      >
                        Add
                      </button>
                      <button
                        onClick={() => removeEditorAsset(asset.id)}
                        aria-label="Remove tray asset"
                        className="text-slate-500 hover:text-rose-300"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
