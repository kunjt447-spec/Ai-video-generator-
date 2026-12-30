import React, {useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  Bookmark,
  Check,
  Download,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Music,
  Plus,
  Scissors,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  ANIMATION_STYLES,
  CAMERA_MOVEMENTS,
  DEVOTIONAL_PRESETS,
  STUDIO_TOOLS,
  type StudioToolId,
} from '../lib/studioConfig';
import {useStudio} from '../context/StudioContext';

interface StoryboardScene {
  index: number;
  durationSec: number;
  shotPrompt: string;
  cameraMovement: string;
  narration: string;
  subtitle: string;
  transition: string;
}

interface StoryboardResult {
  title: string;
  logline: string;
  musicDirection: string;
  scenes: StoryboardScene[];
  modelUsed: string;
}

interface GeneratorStudioProps {
  activeToolId: StudioToolId;
  initialPrompt?: string;
  onChangeTool: (id: StudioToolId) => void;
  onSendToVoice: (text: string, lang: 'en' | 'hi') => void;
  onSendToEditor: () => void;
  onRequireSignIn: () => void;
}

export const GeneratorStudio: React.FC<GeneratorStudioProps> = ({
  activeToolId,
  initialPrompt,
  onChangeTool,
  onSendToVoice,
  onSendToEditor,
  onRequireSignIn,
}) => {
  const {
    user,
    profile,
    capabilities,
    apiFetch,
    saveProject,
    recordGeneration,
    chargeCredits,
    addFavoritePrompt,
    addEditorAsset,
  } = useStudio();

  const tool = STUDIO_TOOLS.find((t) => t.id === activeToolId) || STUDIO_TOOLS[0];

  const [title, setTitle] = useState(tool.name);
  const [prompt, setPrompt] = useState(initialPrompt || tool.defaultPrompt);
  const [negativePrompt, setNegativePrompt] = useState(
    'blurry, distorted anatomy, flickering frames, low resolution, watermark, stray text'
  );
  const [style, setStyle] = useState(tool.defaultStyle);
  const [cameraMovement, setCameraMovement] = useState(tool.defaultCamera);
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1'>(
    profile?.defaultAspectRatio || '16:9'
  );
  const [durationSec, setDurationSec] = useState<number>(10);
  const [quality, setQuality] = useState<'720p' | '1080p' | '4k'>('720p');
  const [language, setLanguage] = useState<'en' | 'hi'>(profile?.preferredLanguage || 'en');

  // Optional uploaded reference image
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<'image/png' | 'image/jpeg' | 'image/webp' | null>(null);

  // Generation states
  const [enhancing, setEnhancing] = useState(false);
  const [lightingNotes, setLightingNotes] = useState<string | null>(null);

  const [storyboarding, setStoryboarding] = useState(false);
  const [storyboard, setStoryboard] = useState<StoryboardResult | null>(null);

  const [rendering, setRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderStatusMsg, setRenderStatusMsg] = useState<string | null>(null);
  const [renderError, setRenderError] = useState<{code?: string; message: string} | null>(null);
  const [renderedVideoUrl, setRenderedVideoUrl] = useState<string | null>(null);
  const [renderedImageUrl, setRenderedImageUrl] = useState<string | null>(null);

  const [musicBusy, setMusicBusy] = useState(false);
  const [musicUrl, setMusicUrl] = useState<string | null>(null);
  const [musicError, setMusicError] = useState<string | null>(null);

  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [favSaved, setFavSaved] = useState(false);
  const pollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setTitle(tool.name);
    setPrompt(initialPrompt || tool.defaultPrompt);
    setStyle(tool.defaultStyle);
    setCameraMovement(tool.defaultCamera);
    setRenderError(null);
    setRenderStatusMsg(null);
    setLightingNotes(null);
    setFavSaved(false);
  }, [activeToolId, initialPrompt]);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) window.clearTimeout(pollTimerRef.current);
    };
  }, []);

  const flashNotice = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(null), 3200);
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setRenderError({message: 'Please upload a PNG, JPG, or WebP image.'});
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setRenderError({message: 'Image must be smaller than 10 MB.'});
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.split(',')[1] || '';
      setImagePreviewUrl(dataUrl);
      setImageBase64(base64);
      setImageMime(file.type as 'image/png' | 'image/jpeg' | 'image/webp');
      setRenderError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleEnhancePrompt = async () => {
    if (!prompt.trim()) return;
    setEnhancing(true);
    setRenderError(null);
    try {
      const res = await apiFetch('/api/ai/enhance-prompt', {
        method: 'POST',
        body: JSON.stringify({prompt, toolId: tool.id, style, cameraMovement, aspectRatio}),
      });
      const data = await res.json();
      if (!res.ok) {
        setRenderError({code: data.code, message: data.message || 'Prompt enhancement failed.'});
        return;
      }
      setPrompt(data.enhancedPrompt);
      if (data.negativePrompt) setNegativePrompt(data.negativePrompt);
      if (data.suggestedCamera) setCameraMovement(data.suggestedCamera);
      setLightingNotes(data.lightingNotes || null);
      if (user) {
        await recordGeneration({
          projectId: '',
          toolId: tool.id,
          mode: 'prompt_enhance',
          prompt,
          status: 'completed',
          creditsCharged: 0,
          modelUsed: data.modelUsed || 'gemini-helium',
          aspectRatio,
          durationSec,
          quality,
          outputSummary: String(data.enhancedPrompt).slice(0, 300),
          errorMessage: '',
        });
      }
      flashNotice('Prompt enhanced with cinema lighting and camera cues.');
    } catch (err) {
      setRenderError({message: err instanceof Error ? err.message : 'Network error.'});
    } finally {
      setEnhancing(false);
    }
  };

  const handleGenerateStoryboard = async () => {
    if (!prompt.trim()) return;
    setStoryboarding(true);
    setRenderError(null);
    try {
      const res = await apiFetch('/api/ai/storyboard', {
        method: 'POST',
        body: JSON.stringify({prompt, toolId: tool.id, durationSec, style, language}),
      });
      const data = await res.json();
      if (!res.ok) {
        setRenderError({code: data.code, message: data.message || 'Storyboard generation failed.'});
        return;
      }
      setStoryboard(data as StoryboardResult);
      if (data.title) setTitle(String(data.title).slice(0, 120));
      if (user) {
        await chargeCredits(1, 'Storyboard generation', `${tool.name} (${data.scenes?.length || 0} scenes)`);
        const pid = await saveProject({
          title: String(data.title || title).slice(0, 120),
          toolId: tool.id,
          prompt,
          negativePrompt,
          style,
          cameraMovement,
          aspectRatio,
          durationSec,
          quality,
          status: 'storyboard_ready',
          saved: true,
          storyboardSummary: `${data.logline || ''}\nMusic: ${data.musicDirection || ''}`.slice(0, 4000),
          sceneCount: Array.isArray(data.scenes) ? data.scenes.length : 0,
        });
        await recordGeneration({
          projectId: pid || '',
          toolId: tool.id,
          mode: 'storyboard',
          prompt,
          status: 'completed',
          creditsCharged: 1,
          modelUsed: data.modelUsed || 'gemini-helium',
          aspectRatio,
          durationSec,
          quality,
          outputSummary: `${data.scenes?.length || 0} scenes generated for "${data.title || title}"`,
          errorMessage: '',
        });
      }
      flashNotice('Multi-scene storyboard ready.');
    } catch (err) {
      setRenderError({message: err instanceof Error ? err.message : 'Network error.'});
    } finally {
      setStoryboarding(false);
    }
  };

  const pollVideoJob = async (jobId: string) => {
    try {
      const res = await apiFetch(`/api/jobs/${jobId}`);
      const data = await res.json();
      if (!res.ok) {
        setRendering(false);
        setRenderError({code: data.code, message: data.message || 'Failed to check job status.'});
        return;
      }
      setRenderProgress(Number(data.progress) || 0);
      setRenderStatusMsg(data.message || 'Processing...');

      if (data.status === 'completed' && data.mediaUrl) {
        setRendering(false);
        setRenderedVideoUrl(data.mediaUrl);
        addEditorAsset({
          id: `vid-${Date.now()}`,
          name: `${title}.mp4`,
          type: 'video',
          url: data.mediaUrl,
          durationSec: data.durationSec || durationSec,
        });
        if (user) {
          await chargeCredits(tool.creditCost, `${tool.name} render`, `${quality} · ${aspectRatio}`);
          await recordGeneration({
            projectId: '',
            toolId: tool.id,
            mode: 'video',
            prompt,
            status: 'completed',
            creditsCharged: tool.creditCost,
            modelUsed: 'gemini-omni-1.2-flash',
            aspectRatio,
            durationSec: data.durationSec || durationSec,
            quality,
            outputSummary: 'Rendered video completed successfully.',
            errorMessage: '',
          });
        }
        return;
      }

      if (data.status === 'needs_config' || data.status === 'failed') {
        setRendering(false);
        setRenderStatusMsg(null);
        setRenderError({code: data.errorCode, message: data.message || 'Video render could not complete.'});
        if (user) {
          await recordGeneration({
            projectId: '',
            toolId: tool.id,
            mode: 'video',
            prompt,
            status: data.status === 'needs_config' ? 'needs_config' : 'failed',
            creditsCharged: 0,
            modelUsed: 'gemini-omni-1.2-flash',
            aspectRatio,
            durationSec,
            quality,
            outputSummary: '',
            errorMessage: String(data.message || '').slice(0, 500),
          });
        }
        return;
      }

      pollTimerRef.current = window.setTimeout(() => void pollVideoJob(jobId), 2400);
    } catch (err) {
      setRendering(false);
      setRenderError({message: err instanceof Error ? err.message : 'Lost connection while polling job.'});
    }
  };

  const handleRenderMedia = async () => {
    if (!prompt.trim()) return;
    if (tool.requiresImage && !imageBase64) {
      setRenderError({message: `Please upload a reference photo first for ${tool.name}.`});
      return;
    }

    setRendering(true);
    setRenderError(null);
    setRenderedVideoUrl(null);
    setRenderedImageUrl(null);
    setRenderProgress(10);
    setRenderStatusMsg(
      tool.mode === 'image' ? 'Submitting image request...' : 'Submitting video render job...'
    );

    try {
      if (tool.mode === 'image') {
        const res = await apiFetch('/api/ai/image', {
          method: 'POST',
          body: JSON.stringify({
            prompt,
            negativePrompt,
            aspectRatio,
            highQuality: quality === '4k',
            sourceImageBase64: imageBase64 || undefined,
            sourceImageMimeType: imageMime || undefined,
          }),
        });
        const data = await res.json();
        setRendering(false);
        if (!res.ok) {
          setRenderStatusMsg(null);
          setRenderError({code: data.code, message: data.message || 'Image generation failed.'});
          if (user) {
            await recordGeneration({
              projectId: '',
              toolId: tool.id,
              mode: 'image',
              prompt,
              status: data.code === 'PAID_KEY_REQUIRED' || data.code === 'KEY_MISSING' ? 'needs_config' : 'failed',
              creditsCharged: 0,
              modelUsed: 'gemini-3.1-flash-lite-image',
              aspectRatio,
              durationSec: 0,
              quality,
              outputSummary: '',
              errorMessage: String(data.message || '').slice(0, 500),
            });
          }
          return;
        }
        const url = `data:${data.mimeType || 'image/png'};base64,${data.imageBase64}`;
        setRenderedImageUrl(url);
        setRenderStatusMsg('Image generated.');
        addEditorAsset({
          id: `img-${Date.now()}`,
          name: `${title}.png`,
          type: 'image',
          url,
          durationSec: 4,
        });
        if (user) {
          await chargeCredits(tool.creditCost, `${tool.name} render`, `${aspectRatio}`);
          await recordGeneration({
            projectId: '',
            toolId: tool.id,
            mode: 'image',
            prompt,
            status: 'completed',
            creditsCharged: tool.creditCost,
            modelUsed: data.modelUsed || 'gemini-3.1-flash-lite-image',
            aspectRatio,
            durationSec: 0,
            quality,
            outputSummary: 'Image generated and added to editor tray.',
            errorMessage: '',
          });
        }
        return;
      }

      // Video generation job
      const res = await apiFetch('/api/ai/video', {
        method: 'POST',
        body: JSON.stringify({
          prompt,
          negativePrompt,
          toolId: tool.id,
          aspectRatio,
          durationSec,
          quality,
          style,
          cameraMovement,
          sourceImageBase64: imageBase64 || undefined,
          sourceImageMimeType: imageMime || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.jobId) {
        setRendering(false);
        setRenderStatusMsg(null);
        setRenderError({code: data.code, message: data.message || 'Could not start video job.'});
        return;
      }
      setRenderProgress(data.progress || 15);
      setRenderStatusMsg(data.note || data.message || 'Job queued...');
      void pollVideoJob(data.jobId);
    } catch (err) {
      setRendering(false);
      setRenderStatusMsg(null);
      setRenderError({message: err instanceof Error ? err.message : 'Network error.'});
    }
  };

  const handleGenerateMusic = async () => {
    setMusicBusy(true);
    setMusicError(null);
    setMusicUrl(null);
    try {
      const res = await apiFetch('/api/ai/music', {
        method: 'POST',
        body: JSON.stringify({
          prompt: `Cinematic background soundtrack matching this scene: ${prompt}`,
          sourceImageBase64: imageBase64 || undefined,
          sourceImageMimeType: imageMime || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMusicError(data.message || 'Music generation failed.');
        return;
      }
      const url = `data:${data.mimeType || 'audio/mpeg'};base64,${data.audioBase64}`;
      setMusicUrl(url);
      addEditorAsset({
        id: `mus-${Date.now()}`,
        name: `${title} Music.mp3`,
        type: 'audio',
        url,
        durationSec: 30,
      });
      flashNotice('Music track generated and sent to Editing Studio.');
    } catch (err) {
      setMusicError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setMusicBusy(false);
    }
  };

  const handleSaveFavorite = async () => {
    if (!user) {
      onRequireSignIn();
      return;
    }
    if (!prompt.trim()) return;
    await addFavoritePrompt(title, prompt, tool.id, style);
    setFavSaved(true);
    flashNotice('Prompt saved to Favorite Prompts.');
  };

  const handleSaveProjectDraft = async () => {
    if (!user) {
      onRequireSignIn();
      return;
    }
    await saveProject({
      title,
      toolId: tool.id,
      prompt,
      negativePrompt,
      style,
      cameraMovement,
      aspectRatio,
      durationSec,
      quality,
      status: storyboard ? 'storyboard_ready' : 'draft',
      saved: true,
      storyboardSummary: storyboard?.logline || '',
      sceneCount: storyboard?.scenes.length || 0,
    });
    flashNotice('Project saved to My Projects.');
  };

  const mediaTier = tool.mode === 'image' ? capabilities?.services.imageRender : capabilities?.services.videoRender;

  return (
    <div className="space-y-6 pb-12">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-slate-400">
            {tool.category} · {tool.mode === 'video' ? 'Video Generator' : 'Image Generator'} ·{' '}
            <span className="font-mono tabular-nums">{tool.creditCost} credits/render</span>
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">{tool.name}</h1>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto">
          <select
            aria-label="Switch generation tool"
            value={activeToolId}
            onChange={(e) => onChangeTool(e.target.value as StudioToolId)}
            className="bg-slate-900 border border-slate-700/80 text-slate-100 text-sm rounded-lg px-3 py-2 min-w-[200px]"
          >
            {STUDIO_TOOLS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <button
            onClick={handleSaveProjectDraft}
            className="px-3.5 py-2 rounded-lg text-sm font-medium border border-slate-700/80 bg-slate-900/70 text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Save Project
          </button>
        </div>
      </div>

      {/* Devotional theme presets */}
      {tool.id === 'ai-devotional-video' && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400 mr-1">Sacred presets:</span>
          {DEVOTIONAL_PRESETS.map((preset) => (
            <button
              key={preset.label}
              onClick={() => {
                setTitle(`${preset.label} Film`);
                setPrompt(preset.prompt);
              }}
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-violet-500/30 bg-violet-950/40 text-violet-200 hover:bg-violet-900/50 transition-colors whitespace-nowrap shrink-0"
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      {savedNotice && (
        <div className="rounded-lg border border-indigo-400/35 bg-indigo-950/60 px-4 py-2.5 text-sm text-indigo-200 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Prompt & Settings Workbench */}
        <div className="lg:col-span-7 space-y-5">
          <div className="studio-surface rounded-2xl p-6 space-y-5">
            <div className="space-y-2">
              <label htmlFor="project-title" className="text-xs font-medium text-slate-400">
                Project Title
              </label>
              <input
                id="project-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                className="w-full bg-slate-950/70 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500"
                placeholder="Name your video project"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="studio-prompt" className="text-xs font-medium text-slate-400">
                  Prompt Description
                </label>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSaveFavorite}
                    className="text-xs text-slate-400 hover:text-indigo-300 flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    {favSaved ? 'Saved' : 'Save prompt'}
                  </button>
                  <button
                    onClick={handleEnhancePrompt}
                    disabled={enhancing || !prompt.trim()}
                    className="text-xs text-indigo-300 hover:text-indigo-200 flex items-center gap-1 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    {enhancing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    Enhance Prompt
                  </button>
                </div>
              </div>
              <textarea
                id="studio-prompt"
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                maxLength={2000}
                placeholder="Describe subject, action, setting, mood, lighting, and camera movement..."
                className="w-full bg-slate-950/70 border border-slate-800 rounded-lg px-3.5 py-3 text-sm text-white leading-relaxed placeholder-slate-500 focus:border-indigo-500 resize-y"
              />
              {lightingNotes && (
                <p className="text-xs text-indigo-300/90">Lighting direction: {lightingNotes}</p>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="negative-prompt" className="text-xs font-medium text-slate-400">
                Negative Prompt
              </label>
              <input
                id="negative-prompt"
                type="text"
                value={negativePrompt}
                onChange={(e) => setNegativePrompt(e.target.value)}
                maxLength={500}
                className="w-full bg-slate-950/70 border border-slate-800 rounded-lg px-3.5 py-2 text-xs text-slate-200 placeholder-slate-500"
                placeholder="Things to avoid in the shot"
              />
            </div>

            {/* Image Upload (required for Image-to-Video & Image-to-Image, optional reference otherwise) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">
                  Reference Image {tool.requiresImage ? '(required)' : '(optional)'}
                </span>
                {imagePreviewUrl && (
                  <button
                    onClick={() => {
                      setImagePreviewUrl(null);
                      setImageBase64(null);
                      setImageMime(null);
                    }}
                    className="text-xs text-rose-300 hover:text-rose-200 flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleImageSelect}
              />
              {imagePreviewUrl ? (
                <div className="relative rounded-lg overflow-hidden border border-slate-700/80 max-h-56 bg-slate-950 flex items-center justify-center">
                  <img
                    src={imagePreviewUrl}
                    alt="Uploaded reference frame"
                    className="max-h-56 w-auto object-contain"
                  />
                </div>
              ) : (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full rounded-lg border border-dashed border-slate-700 bg-slate-950/40 hover:bg-slate-900/60 hover:border-indigo-400/50 transition-colors p-5 flex items-center justify-center gap-3 text-sm text-slate-400"
                >
                  <Upload className="w-4 h-4 text-indigo-400" />
                  <span>Upload PNG, JPG, or WebP (max 10 MB)</span>
                </button>
              )}
            </div>

            {/* Settings Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-800/80">
              <div className="space-y-1.5">
                <label className="text-xs text-slate-400">Aspect Ratio</label>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-950/80 border border-slate-800">
                  {(['16:9', '9:16', '1:1'] as const).map((r) => (
                    <button
                      key={r}
                      onClick={() => setAspectRatio(r)}
                      className={`py-1.5 text-xs font-mono rounded-md transition-colors ${
                        aspectRatio === r ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {tool.mode === 'video' && (
                <div className="space-y-1.5">
                  <label htmlFor="duration-select" className="text-xs text-slate-400">
                    Duration
                  </label>
                  <select
                    id="duration-select"
                    value={durationSec}
                    onChange={(e) => setDurationSec(Number(e.target.value))}
                    className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-xs font-mono text-white"
                  >
                    {[5, 10, 15, 30, 60].map((sec) => (
                      <option key={sec} value={sec}>
                        {sec} seconds {sec > 15 ? '(multi-scene)' : '(native)'}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="quality-select" className="text-xs text-slate-400">
                  Quality
                </label>
                <select
                  id="quality-select"
                  value={quality}
                  onChange={(e) => setQuality(e.target.value as '720p' | '1080p' | '4k')}
                  className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-xs font-mono text-white"
                >
                  <option value="720p">720p HD</option>
                  <option value="1080p">1080p Full HD</option>
                  <option value="4k">4K Ultra HD</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="style-select" className="text-xs text-slate-400">
                  Animation Style
                </label>
                <select
                  id="style-select"
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                >
                  {ANIMATION_STYLES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="camera-select" className="text-xs text-slate-400">
                  Camera Movement
                </label>
                <select
                  id="camera-select"
                  value={cameraMovement}
                  onChange={(e) => setCameraMovement(e.target.value)}
                  className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                >
                  {CAMERA_MOVEMENTS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="lang-select" className="text-xs text-slate-400">
                  Script Language
                </label>
                <select
                  id="lang-select"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'en' | 'hi')}
                  className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi (हिन्दी)</option>
                </select>
              </div>
            </div>

            {tool.mode === 'video' && durationSec > 15 && (
              <p className="text-xs text-slate-400">
                Single API renders support up to 15s natively. Generate a multi-scene storyboard below to plan a {durationSec}s sequence and stitch clips in Editing Studio.
              </p>
            )}

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={handleRenderMedia}
                disabled={rendering || !prompt.trim()}
                className="studio-gradient-btn px-5 py-2.5 rounded-lg text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {rendering ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : tool.mode === 'image' ? (
                  <ImageIcon className="w-4 h-4" />
                ) : (
                  <Film className="w-4 h-4" />
                )}
                {rendering
                  ? 'Rendering...'
                  : tool.mode === 'image'
                    ? `Generate Image`
                    : `Generate Video`}
              </button>

              <button
                onClick={handleGenerateStoryboard}
                disabled={storyboarding || !prompt.trim()}
                className="px-4 py-2.5 rounded-lg text-sm font-medium border border-indigo-400/35 bg-indigo-500/12 text-indigo-100 hover:bg-indigo-500/22 transition-colors flex items-center gap-2 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {storyboarding ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Layers className="w-4 h-4" />
                )}
                Generate Storyboard
              </button>

              {tool.supportsMusic && (
                <button
                  onClick={handleGenerateMusic}
                  disabled={musicBusy || !prompt.trim()}
                  className="px-4 py-2.5 rounded-lg text-sm font-medium border border-slate-700 bg-slate-900/70 text-slate-200 hover:bg-slate-800 transition-colors flex items-center gap-2 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {musicBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Music className="w-4 h-4 text-sky-400" />
                  )}
                  Generate Music
                </button>
              )}
            </div>

            {mediaTier?.tier === 'paid' && (
              <p className="text-xs text-slate-400 leading-relaxed">
                Media rendering connects to <span className="font-mono text-slate-300">{mediaTier.model}</span>, which requires a billing-enabled Gemini API key in Settings &gt; Secrets. Prompt enhancement, multi-scene storyboards, voice generation, and video editing work immediately.
              </p>
            )}
          </div>
        </div>

        {/* Right: Preview Stage & Storyboard Output */}
        <div className="lg:col-span-5 space-y-5">
          {/* Output Monitor */}
          <div className="studio-surface rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
              <span>Output Monitor</span>
              <span className="font-mono tabular-nums">
                {aspectRatio} · {quality}
              </span>
            </div>

            <div className="p-5 space-y-4">
              {renderedVideoUrl ? (
                <div className="space-y-3">
                  <video
                    src={renderedVideoUrl}
                    controls
                    className="w-full rounded-lg bg-black max-h-[360px]"
                  />
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={renderedVideoUrl}
                      download={`${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.mp4`}
                      className="studio-gradient-btn px-4 py-2 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Video
                    </a>
                    <button
                      onClick={onSendToEditor}
                      className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 flex items-center gap-1.5"
                    >
                      <Scissors className="w-3.5 h-3.5" />
                      Open in Editor
                    </button>
                  </div>
                </div>
              ) : renderedImageUrl ? (
                <div className="space-y-3">
                  <img
                    src={renderedImageUrl}
                    alt={title}
                    className="w-full rounded-lg bg-black max-h-[360px] object-contain"
                  />
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={renderedImageUrl}
                      download={`${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`}
                      className="studio-gradient-btn px-4 py-2 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Image
                    </a>
                    <button
                      onClick={onSendToEditor}
                      className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 flex items-center gap-1.5"
                    >
                      <Scissors className="w-3.5 h-3.5" />
                      Use in Editor
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className="aspect-video w-full rounded-xl flex flex-col items-center justify-center p-6 text-center gap-3 relative overflow-hidden"
                  style={{
                    backgroundImage: `radial-gradient(circle at 25% 20%, ${tool.accentFrom}35, transparent 60%), radial-gradient(circle at 80% 80%, ${tool.accentTo}28, transparent 60%), linear-gradient(145deg, #0b0e1c 0%, #070811 100%)`,
                    border: '1px solid rgba(148,163,184,0.12)',
                  }}
                >
                  {rendering ? (
                    <div className="space-y-3 w-full max-w-xs">
                      <Loader2 className="w-8 h-8 text-indigo-400 animate-spin mx-auto" />
                      <p className="text-sm font-medium text-white">
                        {renderStatusMsg || 'Processing render...'}
                      </p>
                      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-violet-500 to-sky-400 transition-all duration-500"
                          style={{width: `${Math.max(8, renderProgress)}%`}}
                        />
                      </div>
                      <p className="text-xs font-mono text-slate-400 tabular-nums">
                        {renderProgress}%
                      </p>
                    </div>
                  ) : (
                    <>
                      <Film className="w-8 h-8 text-slate-500" />
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-slate-200">
                          Ready for generation
                        </p>
                        <p className="text-xs text-slate-400 max-w-xs">
                          Generate a live storyboard, enhance your prompt, or render directly via the configured backend API.
                        </p>
                      </div>
                    </>
                  )}
                </div>
              )}

              {renderError && (
                <div className="rounded-lg border border-amber-500/35 bg-amber-950/35 p-3.5 flex items-start gap-2.5 text-xs text-amber-100 leading-relaxed">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold text-amber-200">
                      {renderError.code === 'PAID_KEY_REQUIRED'
                        ? 'Paid API key required for rendering'
                        : renderError.code === 'KEY_MISSING'
                          ? 'Backend API key not configured'
                          : 'Generation notice'}
                    </p>
                    <p>{renderError.message}</p>
                  </div>
                </div>
              )}

              {musicError && (
                <div className="rounded-lg border border-amber-500/35 bg-amber-950/35 p-3 text-xs text-amber-100">
                  {musicError}
                </div>
              )}

              {musicUrl && (
                <div className="space-y-2 pt-2 border-t border-slate-800/80">
                  <p className="text-xs text-slate-400">Generated Soundtrack</p>
                  <audio src={musicUrl} controls className="w-full h-9" />
                </div>
              )}
            </div>
          </div>

          {/* Storyboard Breakdown */}
          {storyboard && (
            <div className="studio-surface rounded-2xl p-5 space-y-4">
              <div className="space-y-1">
                <p className="text-xs text-indigo-300">
                  Storyboard · {storyboard.scenes.length} scenes · {storyboard.modelUsed}
                </p>
                <h3 className="text-lg font-semibold text-white">{storyboard.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{storyboard.logline}</p>
                <p className="text-xs text-slate-400">Music: {storyboard.musicDirection}</p>
              </div>

              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                {storyboard.scenes.map((scene) => (
                  <div
                    key={scene.index}
                    className="rounded-xl border border-slate-800 bg-slate-950/55 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span className="font-semibold text-slate-200">Scene {scene.index}</span>
                      <span className="font-mono tabular-nums">
                        {scene.durationSec}s · {scene.cameraMovement}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{scene.shotPrompt}</p>
                    <div className="pt-2 border-t border-slate-800/70 space-y-1.5">
                      <p className="text-xs text-indigo-200">
                        <span className="text-slate-400">Voice: </span>
                        {scene.narration}
                      </p>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500">
                          Transition: {scene.transition}
                        </span>
                        <button
                          onClick={() => onSendToVoice(scene.narration, language)}
                          className="text-xs text-sky-300 hover:text-sky-200 flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          Voice this line
                        </button>
                      </div>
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
