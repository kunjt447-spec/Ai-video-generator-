import React, {useState} from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  Clock,
  FolderOpen,
  LogOut,
  Plus,
  Search,
  Settings,
  Trash2,
} from 'lucide-react';
import {useStudio} from '../context/StudioContext';
import type {StudioToolId} from '../lib/studioConfig';

interface UserDashboardProps {
  onOpenTool: (toolId: StudioToolId, prompt?: string) => void;
  onCreateNew: () => void;
}

type DashTab = 'projects' | 'saved' | 'history' | 'favorites' | 'profile';

export const UserDashboard: React.FC<UserDashboardProps> = ({onOpenTool, onCreateNew}) => {
  const {
    user,
    profile,
    authBusy,
    authError,
    signInWithGoogle,
    signOut,
    projects,
    generations,
    favorites,
    toggleProjectSaved,
    deleteProject,
    deleteFavoritePrompt,
    updatePreferences,
  } = useStudio();

  const [tab, setTab] = useState<DashTab>('projects');
  const [search, setSearch] = useState('');

  const [nameInput, setNameInput] = useState(profile?.displayName || '');
  const [langInput, setLangInput] = useState<'en' | 'hi'>(profile?.preferredLanguage || 'en');
  const [ratioInput, setRatioInput] = useState<'16:9' | '9:16' | '1:1'>(
    profile?.defaultAspectRatio || '16:9'
  );
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsSaved, setPrefsSaved] = useState(false);

  if (!user) {
    return (
      <div className="py-12 max-w-xl mx-auto">
        <div className="studio-surface-elevated rounded-2xl p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center mx-auto">
            <FolderOpen className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-white">Your Cloud Studio</h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              Sign in with Google to save projects, review generation history, bookmark favorite prompts, and track daily credits across devices.
            </p>
          </div>
          {authError && (
            <p className="text-xs text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-lg p-3">
              {authError}
            </p>
          )}
          <button
            onClick={signInWithGoogle}
            disabled={authBusy}
            className="studio-gradient-btn px-6 py-2.5 rounded-lg text-sm font-semibold text-white disabled:opacity-60"
          >
            {authBusy ? 'Signing in...' : 'Continue with Google'}
          </button>
        </div>
      </div>
    );
  }

  const q = search.trim().toLowerCase();
  const visibleProjects = projects
    .filter((p) => (tab === 'saved' ? p.saved : true))
    .filter(
      (p) =>
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.prompt.toLowerCase().includes(q) ||
        p.toolId.toLowerCase().includes(q)
    );

  const visibleHistory = generations.filter(
    (g) =>
      !q ||
      g.prompt.toLowerCase().includes(q) ||
      g.mode.toLowerCase().includes(q) ||
      g.status.toLowerCase().includes(q)
  );

  const visibleFavs = favorites.filter(
    (f) => !q || f.title.toLowerCase().includes(q) || f.prompt.toLowerCase().includes(q)
  );

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    setPrefsSaved(false);
    await updatePreferences({
      displayName: (nameInput.trim() || profile?.displayName || 'Creator').slice(0, 100),
      preferredLanguage: langInput,
      defaultAspectRatio: ratioInput,
    });
    setSavingPrefs(false);
    setPrefsSaved(true);
    window.setTimeout(() => setPrefsSaved(false), 2600);
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-slate-400">
            {profile?.email || user.email} · Plan:{' '}
            <span className="capitalize text-indigo-300">{profile?.plan || 'free'}</span>
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Creator Dashboard
          </h1>
        </div>
        <button
          onClick={onCreateNew}
          className="studio-gradient-btn px-4 py-2 rounded-lg text-sm font-semibold text-white flex items-center gap-2 whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Create New Video
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-slate-800/80 divide-y lg:divide-y-0 lg:divide-x divide-slate-800/80">
        <div className="py-4 px-4 space-y-0.5">
          <p className="text-2xl font-bold text-white font-mono tabular-nums">{projects.length}</p>
          <p className="text-xs text-slate-400">My projects</p>
        </div>
        <div className="py-4 px-4 space-y-0.5">
          <p className="text-2xl font-bold text-white font-mono tabular-nums">
            {projects.filter((p) => p.saved).length}
          </p>
          <p className="text-xs text-slate-400">Saved videos</p>
        </div>
        <div className="py-4 px-4 space-y-0.5">
          <p className="text-2xl font-bold text-white font-mono tabular-nums">{generations.length}</p>
          <p className="text-xs text-slate-400">Generation jobs</p>
        </div>
        <div className="py-4 px-4 space-y-0.5">
          <p className="text-2xl font-bold text-indigo-300 font-mono tabular-nums">
            {profile?.dailyCredits ?? 20}
          </p>
          <p className="text-xs text-slate-400">Daily credits left</p>
        </div>
      </div>

      {/* Navigation + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div
          role="tablist"
          className="flex items-center gap-1 p-1 rounded-lg bg-slate-900/90 border border-slate-800 overflow-x-auto"
        >
          {(
            [
              ['projects', 'My Projects'],
              ['saved', 'Saved Videos'],
              ['history', 'History'],
              ['favorites', 'Favorite Prompts'],
              ['profile', 'Profile & Settings'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === id ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab !== 'profile' && (
          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              className="w-full bg-slate-950/70 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500"
            />
          </div>
        )}
      </div>

      {/* Tab Views */}
      {(tab === 'projects' || tab === 'saved') && (
        <div className="space-y-3">
          {visibleProjects.length === 0 ? (
            <div className="studio-surface rounded-2xl p-10 text-center space-y-3">
              <p className="text-sm font-medium text-slate-200">
                {tab === 'saved' ? 'No saved videos yet' : 'No projects yet'}
              </p>
              <p className="text-xs text-slate-400">
                Save a draft or generate a storyboard inside the studio to see it synced here.
              </p>
              <button
                onClick={onCreateNew}
                className="studio-gradient-btn px-4 py-2 rounded-lg text-xs font-semibold text-white"
              >
                Open Generator
              </button>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleProjects.map((proj) => (
                <div key={proj.id} className="studio-surface rounded-xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                      <span className="truncate">{proj.aspectRatio} · {proj.durationSec}s · {proj.quality}</span>
                      <span className="capitalize text-indigo-300 shrink-0">{proj.status.replace('_', ' ')}</span>
                    </div>
                    <h3 className="text-base font-semibold text-white truncate">{proj.title}</h3>
                    <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed">{proj.prompt}</p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-800/80 gap-2">
                    <button
                      onClick={() => onOpenTool(proj.toolId, proj.prompt)}
                      className="text-xs font-medium text-indigo-300 hover:text-indigo-200 flex items-center gap-1"
                    >
                      Open
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => toggleProjectSaved(proj.id, !proj.saved)}
                        aria-label={proj.saved ? 'Remove bookmark' : 'Save project'}
                        className={`p-1.5 rounded-md transition-colors ${
                          proj.saved ? 'text-indigo-300 bg-indigo-500/15' : 'text-slate-500 hover:text-slate-200'
                        }`}
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deleteProject(proj.id)}
                        aria-label="Delete project"
                        className="p-1.5 text-slate-500 hover:text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="studio-surface rounded-2xl overflow-hidden">
          {visibleHistory.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Clock className="w-7 h-7 text-slate-500 mx-auto" />
              <p className="text-sm text-slate-300">No generation history yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-3 px-4 font-medium">Mode</th>
                    <th className="py-3 px-4 font-medium">Prompt</th>
                    <th className="py-3 px-4 font-medium">Model</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Credits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {visibleHistory.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-900/50">
                      <td className="py-3 px-4 text-slate-200 capitalize whitespace-nowrap">
                        {item.mode.replace('_', ' ')}
                      </td>
                      <td className="py-3 px-4 text-slate-400 max-w-xs truncate">{item.prompt}</td>
                      <td className="py-3 px-4 font-mono text-slate-400 whitespace-nowrap">
                        {item.modelUsed}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap capitalize text-slate-200">
                        {item.status.replace('_', ' ')}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                        {item.creditsCharged}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'favorites' && (
        <div className="space-y-3">
          {visibleFavs.length === 0 ? (
            <div className="studio-surface rounded-2xl p-10 text-center text-xs text-slate-400">
              No favorite prompts saved yet. Click "Save prompt" inside the generator to build your library.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {visibleFavs.map((fav) => (
                <div key={fav.id} className="studio-surface rounded-xl p-5 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="text-xs text-slate-400">
                      {fav.style} · {fav.toolId}
                    </div>
                    <h3 className="text-sm font-semibold text-white">{fav.title}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed line-clamp-3">{fav.prompt}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                    <button
                      onClick={() => onOpenTool(fav.toolId as StudioToolId, fav.prompt)}
                      className="text-xs font-medium text-indigo-300 hover:text-indigo-200"
                    >
                      Use in Generator
                    </button>
                    <button
                      onClick={() => deleteFavoritePrompt(fav.id)}
                      aria-label="Delete favorite prompt"
                      className="text-slate-500 hover:text-rose-300 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'profile' && (
        <div className="grid md:grid-cols-2 gap-6">
          <form onSubmit={handleSavePrefs} className="studio-surface rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-base font-semibold text-white">
              <Settings className="w-4 h-4 text-indigo-400" />
              <span>Profile &amp; Defaults</span>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pref-name" className="text-xs text-slate-400">
                Display Name
              </label>
              <input
                id="pref-name"
                type="text"
                value={nameInput || profile?.displayName || ''}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={100}
                className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="pref-lang" className="text-xs text-slate-400">
                  Default Language
                </label>
                <select
                  id="pref-lang"
                  value={langInput}
                  onChange={(e) => setLangInput(e.target.value as 'en' | 'hi')}
                  className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi (हिन्दी)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="pref-ratio" className="text-xs text-slate-400">
                  Default Framing
                </label>
                <select
                  id="pref-ratio"
                  value={ratioInput}
                  onChange={(e) => setRatioInput(e.target.value as '16:9' | '9:16' | '1:1')}
                  className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
                >
                  <option value="16:9">16:9</option>
                  <option value="9:16">9:16</option>
                  <option value="1:1">1:1</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={savingPrefs}
                className="studio-gradient-btn px-5 py-2 rounded-lg text-sm font-semibold text-white"
              >
                {savingPrefs ? 'Saving...' : 'Save Preferences'}
              </button>
              {prefsSaved && (
                <span className="text-xs text-emerald-300 flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> Saved
                </span>
              )}
            </div>
          </form>

          <div className="studio-surface rounded-2xl p-6 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-white">Account Session</h2>
              <p className="text-sm text-slate-300">{user.displayName || 'Creator'}</p>
              <p className="text-xs text-slate-400">{user.email}</p>
              <p className="text-xs text-slate-500 pt-2 leading-relaxed">
                Your projects, saved videos, generation logs, and favorite prompts are isolated to your verified Google account inside Cloud Firestore.
              </p>
            </div>
            <button
              onClick={signOut}
              className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 flex items-center justify-center gap-2 self-start"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
