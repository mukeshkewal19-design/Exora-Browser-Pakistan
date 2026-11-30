import React, { useState } from 'react';
import { Archive, Check, Layers, Play, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useExoraStore } from '../../stores/useExoraStore.ts';

export const WorkspacesPage: React.FC = () => {
  const workspaces = useExoraStore((s) => s.workspaces);
  const activeWorkspaceId = useExoraStore((s) => s.activeWorkspaceId);
  const tabs = useExoraStore((s) => s.tabs);
  const sessions = useExoraStore((s) => s.sessions);
  const switchWorkspace = useExoraStore((s) => s.switchWorkspace);
  const launchFocusEnvironment = useExoraStore((s) => s.launchFocusEnvironment);
  const createWorkspace = useExoraStore((s) => s.createWorkspace);
  const updateWorkspace = useExoraStore((s) => s.updateWorkspace);
  const deleteWorkspace = useExoraStore((s) => s.deleteWorkspace);
  const saveSessionSnapshot = useExoraStore((s) => s.saveSessionSnapshot);
  const restoreSession = useExoraStore((s) => s.restoreSession);
  const addToast = useExoraStore((s) => s.addToast);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#2563eb');
  const [startupUrlsRaw, setStartupUrlsRaw] = useState('https://en.wikipedia.org, exora://notes');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [sessionLabel, setSessionLabel] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      const startupUrls = startupUrlsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await createWorkspace({
        name: name.trim(),
        description: description.trim(),
        color,
        icon: 'layers',
        startupUrls: startupUrls.length ? startupUrls : ['exora://home'],
      });
      setName('');
      setDescription('');
      addToast('Workspace created.', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to create workspace.', 'error');
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6 md:p-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Workspaces & Focus Environments</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Organize independent tab contexts, predefined startup sets, and saved workspace sessions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            value={sessionLabel}
            onChange={(e) => setSessionLabel(e.target.value)}
            placeholder="Session snapshot label..."
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
          />
          <button
            onClick={() =>
              void saveSessionSnapshot(sessionLabel.trim() || `Snapshot · ${new Date().toLocaleTimeString()}`)
            }
            className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium"
          >
            Save Active Session
          </button>
        </div>
      </div>

      {/* Create New Workspace */}
      <form
        onSubmit={handleCreate}
        className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
      >
        <h2 className="font-display text-sm font-semibold">Create Workspace / Focus Environment</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Workspace name (e.g. Thesis)"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
          <input
            value={startupUrlsRaw}
            onChange={(e) => setStartupUrlsRaw(e.target.value)}
            placeholder="Comma-separated startup URLs"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
          />
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-9 h-9 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
              title="Workspace color"
            />
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
            >
              <Plus className="w-3.5 h-3.5" />
              Create
            </button>
          </div>
        </div>
      </form>

      {/* Workspaces Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {workspaces.map((ws) => {
          const wsTabCount = tabs.filter((t) => t.workspaceId === ws.id).length;
          const isCurrent = ws.id === activeWorkspaceId;
          return (
            <div
              key={ws.id}
              className={`p-5 rounded-xl border bg-white dark:bg-slate-900 space-y-3 ${
                isCurrent
                  ? 'border-blue-600'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ backgroundColor: ws.color }}
                  />
                  <div>
                    <h3 className="font-display text-sm font-semibold">
                      {ws.name} {ws.archived && '(Archived)'}
                    </h3>
                    <p className="text-xs text-slate-500">{ws.description || 'Custom workspace'}</p>
                  </div>
                </div>
                <span className="text-xs font-mono text-slate-400 tabular-nums">
                  {wsTabCount} open tab(s)
                </span>
              </div>

              <div className="text-xs text-slate-500 space-y-1">
                <div className="font-medium text-slate-600 dark:text-slate-300">
                  Focus Environment Startup Pages:
                </div>
                <div className="font-mono text-[11px] truncate">
                  {ws.startupUrls.join(' · ') || 'exora://home'}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => switchWorkspace(ws.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    {isCurrent && <Check className="w-3 h-3 text-blue-600" />}
                    Switch
                  </button>
                  <button
                    onClick={() => launchFocusEnvironment(ws.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                  >
                    <Play className="w-3 h-3" />
                    Launch Focus Set
                  </button>
                </div>

                {ws.id !== 'ws-personal' && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => void updateWorkspace(ws.id, { archived: !ws.archived })}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title={ws.archived ? 'Restore workspace' : 'Archive workspace'}
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                    {confirmDeleteId === ws.id ? (
                      <button
                        onClick={async () => {
                          try {
                            await deleteWorkspace(ws.id);
                            setConfirmDeleteId(null);
                            addToast('Workspace deleted.', 'info');
                          } catch (err) {
                            addToast(err instanceof Error ? err.message : 'Failed to delete workspace.', 'error');
                          }
                        }}
                        className="px-2 py-1 rounded bg-red-600 text-white text-xs"
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteId(ws.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Delete workspace"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Saved Sessions */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-blue-600" />
          <h2 className="font-display text-sm font-semibold">Saved Sessions ({sessions.length})</h2>
        </div>
        {sessions.length === 0 ? (
          <p className="text-xs text-slate-500">No saved session snapshots yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {sessions.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-medium">{s.label}</div>
                  <div className="text-slate-500 font-mono tabular-nums">
                    {s.tabs.length} tab(s) · {new Date(s.createdAt).toLocaleString()}
                  </div>
                </div>
                <button
                  onClick={() => restoreSession(s)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                >
                  <RotateCcw className="w-3 h-3" />
                  Restore
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
