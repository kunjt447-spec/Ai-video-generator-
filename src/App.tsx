import React, {useState} from 'react';
import {
  CreditCard,
  Film,
  FolderOpen,
  Home,
  LogIn,
  Mic,
  Scissors,
  X,
} from 'lucide-react';
import {ErrorBoundary} from './components/ErrorBoundary';
import {StudioProvider, useStudio} from './context/StudioContext';
import {StudioOverview} from './components/StudioOverview';
import {GeneratorStudio} from './components/GeneratorStudio';
import {VoiceStudio} from './components/VoiceStudio';
import {EditingStudio} from './components/EditingStudio';
import {UserDashboard} from './components/UserDashboard';
import {PlansAndCredits} from './components/PlansAndCredits';
import {OfflineBanner, PWAInstallButton} from './components/PWAInstallButton';
import type {StudioToolId} from './lib/studioConfig';

type NavTab = 'home' | 'generator' | 'voice' | 'editor' | 'dashboard' | 'plans';

const NAV_ITEMS: Array<{id: NavTab; label: string; icon: React.ReactNode}> = [
  {id: 'home', label: 'Studio', icon: <Home className="w-4 h-4" />},
  {id: 'generator', label: 'Create', icon: <Film className="w-4 h-4" />},
  {id: 'voice', label: 'Voice', icon: <Mic className="w-4 h-4" />},
  {id: 'editor', label: 'Editor', icon: <Scissors className="w-4 h-4" />},
  {id: 'dashboard', label: 'Projects', icon: <FolderOpen className="w-4 h-4" />},
  {id: 'plans', label: 'Plans', icon: <CreditCard className="w-4 h-4" />},
];

function StudioShell() {
  const {user, profile, authBusy, authError, signInWithGoogle} = useStudio();
  const [tab, setTab] = useState<NavTab>('home');
  const [activeToolId, setActiveToolId] = useState<StudioToolId>('text-to-video');
  const [generatorSeedPrompt, setGeneratorSeedPrompt] = useState<string | undefined>(undefined);
  const [voiceSeedText, setVoiceSeedText] = useState<string | undefined>(undefined);
  const [voiceSeedLang, setVoiceSeedLang] = useState<'en' | 'hi'>('en');
  const [showSignInModal, setShowSignInModal] = useState(false);

  const openTool = (toolId: StudioToolId, prompt?: string) => {
    setActiveToolId(toolId);
    setGeneratorSeedPrompt(prompt);
    setTab('generator');
  };

  const openVoice = (text: string, lang: 'en' | 'hi') => {
    setVoiceSeedText(text);
    setVoiceSeedLang(lang);
    setTab('voice');
  };

  return (
    <div className="min-h-screen studio-canvas-bg bg-[#06070d] text-[#f1f3f9] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-[244px] shrink-0 flex-col border-r border-slate-800/80 bg-[#080a14]/90 backdrop-blur-md sticky top-0 h-screen p-5 justify-between">
        <div className="space-y-8">
          <button
            onClick={() => setTab('home')}
            className="text-left text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 flex items-center gap-2.5"
            style={{fontFamily: 'var(--font-display)'}}
          >
            <img src="/icon.svg" alt="" className="w-7 h-7 rounded-md shrink-0" />
            <span>AI VIDEO STUDIO</span>
          </button>

          <nav className="space-y-1" aria-label="Studio navigation">
            {NAV_ITEMS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-indigo-600/20 text-white border border-indigo-500/35'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/70 border border-transparent'
                  }`}
                >
                  <span className={active ? 'text-indigo-300' : 'text-slate-500'}>{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-slate-800/80">
          {user && profile ? (
            <button
              onClick={() => setTab('dashboard')}
              className="w-full rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-left hover:border-slate-700 transition-colors"
            >
              <p className="text-xs font-semibold text-white truncate">
                {profile.displayName || user.displayName || 'Creator'}
              </p>
              <p className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                {profile.dailyCredits} daily credits
              </p>
            </button>
          ) : (
            <button
              onClick={signInWithGoogle}
              disabled={authBusy}
              className="w-full studio-gradient-btn rounded-lg py-2.5 px-3 text-xs font-semibold text-white flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-60"
            >
              <LogIn className="w-3.5 h-3.5" />
              {authBusy ? 'Signing in...' : 'Sign in with Google'}
            </button>
          )}
          <PWAInstallButton compact />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Mobile Header */}
        <header className="md:hidden sticky top-0 z-30 flex items-center justify-between gap-4 px-4 py-3 border-b border-slate-800/80 bg-[#070913]/92 backdrop-blur-md">
          <button
            onClick={() => setTab('home')}
            className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0 flex items-center gap-2"
            style={{fontFamily: 'var(--font-display)'}}
          >
            <img src="/icon.svg" alt="" className="w-6 h-6 rounded" />
            <span>AI VIDEO STUDIO</span>
          </button>
          {user && profile ? (
            <button
              onClick={() => setTab('dashboard')}
              className="text-xs font-mono text-indigo-300 tabular-nums whitespace-nowrap shrink-0"
            >
              {profile.dailyCredits} cr
            </button>
          ) : (
            <button
              onClick={signInWithGoogle}
              disabled={authBusy}
              className="studio-gradient-btn px-3 py-1.5 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0"
            >
              Sign in
            </button>
          )}
        </header>

        <main className="flex-1 w-full max-w-[1220px] mx-auto px-4 sm:px-8 pt-6 sm:pt-8 pb-24 md:pb-8">
          {tab === 'home' && (
            <StudioOverview onSelectTool={openTool} onNavigate={(t) => setTab(t)} />
          )}
          {tab === 'generator' && (
            <GeneratorStudio
              activeToolId={activeToolId}
              initialPrompt={generatorSeedPrompt}
              onChangeTool={(id) => {
                setActiveToolId(id);
                setGeneratorSeedPrompt(undefined);
              }}
              onSendToVoice={openVoice}
              onSendToEditor={() => setTab('editor')}
              onRequireSignIn={() => setShowSignInModal(true)}
            />
          )}
          {tab === 'voice' && (
            <VoiceStudio
              initialText={voiceSeedText}
              initialLang={voiceSeedLang}
              onSendToEditor={() => setTab('editor')}
            />
          )}
          {tab === 'editor' && <EditingStudio />}
          {tab === 'dashboard' && (
            <UserDashboard onOpenTool={openTool} onCreateNew={() => openTool('text-to-video')} />
          )}
          {tab === 'plans' && <PlansAndCredits />}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (<= 64px, compact for Android & iOS) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-slate-800/90 bg-[#070913]/95 backdrop-blur-md grid grid-cols-6 h-16 px-1"
      >
        {NAV_ITEMS.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                active ? 'text-indigo-300' : 'text-slate-500 hover:text-slate-200'
              }`}
            >
              {item.icon}
              <span className="truncate max-w-full px-0.5">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Sign-In Prompt Modal */}
      {showSignInModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="studio-surface-elevated max-w-sm w-full rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">Sign in required</h3>
              <button
                onClick={() => setShowSignInModal(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              Sign in with Google to save projects, favorite prompts, and sync your credit balance in the cloud.
            </p>
            {authError && <p className="text-xs text-amber-300">{authError}</p>}
            <button
              onClick={async () => {
                await signInWithGoogle();
                setShowSignInModal(false);
              }}
              disabled={authBusy}
              className="studio-gradient-btn w-full py-2.5 rounded-lg text-sm font-semibold text-white"
            >
              {authBusy ? 'Signing in...' : 'Continue with Google'}
            </button>
          </div>
        </div>
      )}

      <OfflineBanner />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudioProvider>
        <StudioShell />
      </StudioProvider>
    </ErrorBoundary>
  );
}
