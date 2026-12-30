import React, {useState} from 'react';
import {
  ArrowRight,
  Clapperboard,
  Film,
  Flame,
  Image as ImageIcon,
  Mic,
  Music,
  Palette,
  Scissors,
  UserCheck,
  Wand2,
  BookOpen,
  Camera,
} from 'lucide-react';
import {
  HERO_BANNER_IMAGE,
  STUDIO_TOOLS,
  type StudioTool,
  type StudioToolId,
} from '../lib/studioConfig';

interface StudioOverviewProps {
  onSelectTool: (toolId: StudioToolId) => void;
  onNavigate: (tab: 'generator' | 'voice' | 'editor' | 'dashboard' | 'plans') => void;
}

const CATEGORIES = ['All', 'Core', 'Cinema', 'Creative', 'Devotional'] as const;

function ToolIcon({id}: {id: StudioToolId}) {
  switch (id) {
    case 'text-to-video':
      return <Film className="w-5 h-5" />;
    case 'image-to-video':
      return <Clapperboard className="w-5 h-5" />;
    case 'text-to-image':
      return <ImageIcon className="w-5 h-5" />;
    case 'image-to-image':
      return <Wand2 className="w-5 h-5" />;
    case 'ai-cartoon-video':
      return <Palette className="w-5 h-5" />;
    case 'ai-movie-maker':
      return <Film className="w-5 h-5" />;
    case 'ai-avatar-video':
      return <UserCheck className="w-5 h-5" />;
    case 'ai-music-video':
      return <Music className="w-5 h-5" />;
    case 'ai-story-video':
      return <BookOpen className="w-5 h-5" />;
    case 'ai-devotional-video':
      return <Flame className="w-5 h-5" />;
    case 'ai-realistic-video':
      return <Camera className="w-5 h-5" />;
    case 'ai-animation-studio':
      return <Palette className="w-5 h-5" />;
  }
}

export const StudioOverview: React.FC<StudioOverviewProps> = ({onSelectTool, onNavigate}) => {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');

  const filteredTools =
    category === 'All' ? STUDIO_TOOLS : STUDIO_TOOLS.filter((t) => t.category === category);

  return (
    <div className="space-y-10 pb-12">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-700/40 bg-[#0d1020]">
        <div className="grid lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-between gap-6 relative z-10">
            <div className="space-y-4">
              <p className="text-xs font-medium tracking-wide text-indigo-300">
                Production Suite · 12 Creation Modes · Hindi &amp; English Voice
              </p>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.08]">
                Direct cinematic videos with <span className="studio-gradient-text">AI precision</span>
              </h1>
              <p className="text-sm sm:text-base text-slate-300/90 max-w-xl leading-relaxed">
                Write stories into timed shot lists, generate expressive Hindi and English voice-overs, assemble scenes in the built-in timeline editor, and connect live video rendering in one dark workspace.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => onSelectTool('text-to-video')}
                className="studio-gradient-btn px-5 py-2.5 rounded-lg text-sm font-semibold text-white flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                Create New Video
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onNavigate('voice')}
                className="px-4 py-2.5 rounded-lg text-sm font-medium text-slate-200 border border-slate-700/80 bg-slate-900/70 hover:bg-slate-800/80 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Mic className="w-4 h-4 text-sky-400" />
                Voice Studio
              </button>
              <button
                onClick={() => onNavigate('editor')}
                className="px-4 py-2.5 rounded-lg text-sm font-medium text-slate-200 border border-slate-700/80 bg-slate-900/70 hover:bg-slate-800/80 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Scissors className="w-4 h-4 text-violet-400" />
                Editing Studio
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[240px] lg:min-h-[340px]">
            <img
              src={HERO_BANNER_IMAGE}
              alt="AI Video Studio dark virtual production stage"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0d1020] via-[#0d1020]/30 to-transparent lg:block hidden" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0d1020]/80 via-transparent to-transparent" />
          </div>
        </div>
      </section>

      {/* Studio Metrics Strip (clean unboxed hairline layout) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border-y border-slate-800/80 divide-y lg:divide-y-0 lg:divide-x divide-slate-800/80">
        <div className="py-5 px-4 sm:px-6 space-y-1">
          <p className="text-2xl font-bold text-white font-mono tabular-nums">12</p>
          <p className="text-xs text-slate-400">Video &amp; image tools</p>
        </div>
        <div className="py-5 px-4 sm:px-6 space-y-1">
          <p className="text-2xl font-bold text-white font-mono tabular-nums">16:9 / 9:16 / 1:1</p>
          <p className="text-xs text-slate-400">Multi-platform framing</p>
        </div>
        <div className="py-5 px-4 sm:px-6 space-y-1">
          <p className="text-2xl font-bold text-white font-mono tabular-nums">hi-IN · en-US</p>
          <p className="text-xs text-slate-400">Studio voice narration</p>
        </div>
        <div className="py-5 px-4 sm:px-6 space-y-1">
          <p className="text-2xl font-bold text-white font-mono tabular-nums">5s–60s</p>
          <p className="text-xs text-slate-400">Timeline &amp; scene stitching</p>
        </div>
      </section>

      {/* Tool Gallery */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold text-white tracking-tight">Creation Suite</h2>
            <p className="text-sm text-slate-400">
              Choose a workflow to open the generator with pre-tuned cinema controls.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter creation tools"
            className="flex items-center gap-1 p-1 rounded-lg bg-slate-900/90 border border-slate-800/90 overflow-x-auto"
          >
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                role="tab"
                aria-selected={category === cat}
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  category === cat
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredTools.map((tool: StudioTool) => (
            <button
              key={tool.id}
              onClick={() => onSelectTool(tool.id)}
              className="studio-surface studio-card-3d rounded-xl overflow-hidden text-left flex flex-col group focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              {tool.image ? (
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-900">
                  <img
                    src={tool.image}
                    alt={tool.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0f1220] via-[#0f1220]/20 to-transparent" />
                </div>
              ) : (
                <div
                  className="aspect-[16/9] w-full p-6 flex items-end relative overflow-hidden"
                  style={{
                    backgroundImage: `radial-gradient(circle at 18% 22%, ${tool.accentFrom}55, transparent 62%), radial-gradient(circle at 86% 78%, ${tool.accentTo}48, transparent 65%), linear-gradient(135deg, #101325 0%, #090b16 100%)`,
                  }}
                >
                  <div className="w-11 h-11 rounded-lg bg-slate-950/55 border border-white/12 flex items-center justify-center text-indigo-200">
                    <ToolIcon id={tool.id} />
                  </div>
                </div>
              )}

              <div className="p-5 flex-1 flex flex-col justify-between gap-4 w-full">
                <div className="space-y-1.5">
                  <div className="text-xs text-slate-400 flex items-center gap-2">
                    <span>{tool.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{tool.mode === 'video' ? 'Video' : 'Image'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{tool.creditCost} credits</span>
                  </div>
                  <h3 className="text-lg font-semibold text-white group-hover:text-indigo-200 transition-colors">
                    {tool.name}
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">{tool.shortDesc}</p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-800/80 text-xs font-medium text-indigo-300">
                  <span>Open studio tool</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
