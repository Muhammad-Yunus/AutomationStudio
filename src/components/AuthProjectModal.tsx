import React, { useEffect, useState } from 'react';
import { X, LogIn, UserPlus, FolderOpen, Save, Trash2, Check } from 'lucide-react';

export interface AuthUserInfo {
  id: string;
  email: string;
  displayName: string;
  role: string;
}

export interface SavedProjectSummary {
  id: string;
  name: string;
  plcModelId: string;
  factoryExtensionId: string;
  createdAt: number;
  updatedAt: number;
}

interface AuthProjectModalProps {
  open: boolean;
  initialTab: 'auth' | 'projects';
  user: AuthUserInfo | null;
  token: string | null;
  currentProjectName: string;
  currentProjectId?: string;
  projects: SavedProjectSummary[];
  onClose: () => void;
  onAuthSuccess: (user: AuthUserInfo, token: string) => void;
  onLogout: () => void;
  onSaveProject: (projectName: string, asNew: boolean) => Promise<void>;
  onLoadProject: (projectId: string) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
}

export const AuthProjectModal: React.FC<AuthProjectModalProps> = ({
  open,
  initialTab,
  user,
  currentProjectName,
  currentProjectId,
  projects,
  onClose,
  onAuthSuccess,
  onLogout,
  onSaveProject,
  onLoadProject,
  onDeleteProject,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [projectNameInput, setProjectNameInput] = useState(currentProjectName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setProjectNameInput(currentProjectName);
      setError(null);
      setStatusMsg(null);
    }
  }, [open, currentProjectName]);

  if (!open) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        authMode === 'login'
          ? { email, password }
          : { email, displayName, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
      } else {
        onAuthSuccess(data.user, data.token);
        setPassword('');
        setStatusMsg('Signed in successfully.');
      }
    } catch {
      setError('Network error while contacting server.');
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (asNew: boolean) => {
    setError(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      await onSaveProject(projectNameInput.trim() || currentProjectName, asNew);
      setStatusMsg('Project saved to SQLite database.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
      <div className="w-full max-w-lg bg-white rounded-lg border border-[#CBD5E1] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 bg-[#0265B8] text-white">
          <div className="font-semibold text-sm">
            {user ? `Engineering Workspace — ${user.displayName}` : 'Automation Studio Account'}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/15 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="px-3 py-2 rounded bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
              {error}
            </div>
          )}
          {statusMsg && (
            <div className="px-3 py-2 rounded bg-[#F0FDF4] border border-[#BBF7D0] text-xs text-[#15803D] flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>{statusMsg}</span>
            </div>
          )}

          {!user ? (
            <>
              <div className="flex border border-[#E2E8F0] rounded-md p-0.5 bg-[#F8FAFC]">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setError(null);
                  }}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                    authMode === 'login' ? 'bg-white text-[#0265B8] shadow-sm' : 'text-[#64748B]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setError(null);
                  }}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                    authMode === 'register' ? 'bg-white text-[#0265B8] shadow-sm' : 'text-[#64748B]'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-3">
                {authMode === 'register' && (
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Engineer Name
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. Alex Rivera"
                      className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="engineer@company.com"
                    className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    Password (min 8 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2 px-4 bg-[#0265B8] hover:bg-[#015398] disabled:opacity-50 text-white text-xs font-semibold rounded inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {authMode === 'login' ? <LogIn className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                  {busy ? 'Please wait...' : authMode === 'login' ? 'Sign In' : 'Create Account'}
                </button>
              </form>
            </>
          ) : (
            <div className="space-y-4">
              {/* Account summary */}
              <div className="flex items-center justify-between p-2.5 rounded bg-[#F8FAFC] border border-[#E2E8F0]">
                <div className="text-xs">
                  <div className="font-semibold text-[#0F172A]">{user.displayName}</div>
                  <div className="text-[#64748B] font-mono text-[11px]">{user.email}</div>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="px-2.5 py-1 text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] rounded border border-[#FECACA] cursor-pointer"
                >
                  Sign Out
                </button>
              </div>

              {/* Save Project Section */}
              <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                <label className="block text-xs font-semibold text-[#0F172A]">
                  Save Active PLC Project ({initialTab === 'projects' ? 'SQLite' : 'Cloud'})
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={projectNameInput}
                    onChange={(e) => setProjectNameInput(e.target.value)}
                    className="flex-1 px-3 py-1.5 text-xs font-mono border border-[#CBD5E1] rounded focus:outline-none focus:border-[#0265B8]"
                  />
                  {currentProjectId && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSave(false)}
                      className="px-3 py-1.5 bg-[#0265B8] hover:bg-[#015398] text-white text-xs font-semibold rounded inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSave(true)}
                    className="px-3 py-1.5 bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold rounded inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save Copy
                  </button>
                </div>
              </div>

              {/* Saved Projects List */}
              <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                <div className="text-xs font-semibold text-[#0F172A]">
                  Saved Projects ({projects.length})
                </div>
                {projects.length === 0 ? (
                  <div className="p-4 text-center text-xs text-[#64748B] bg-[#F8FAFC] rounded border border-dashed border-[#CBD5E1]">
                    No saved projects yet. Save your active ladder & 3D configuration above.
                  </div>
                ) : (
                  <div className="max-h-52 overflow-y-auto divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded">
                    {projects.map((p) => (
                      <div key={p.id} className="flex items-center justify-between px-3 py-2 hover:bg-[#F8FAFC]">
                        <div className="min-w-0">
                          <div className="text-xs font-mono font-semibold text-[#0F172A] truncate">
                            {p.name}
                          </div>
                          <div className="text-[10px] text-[#64748B] font-mono">
                            {p.plcModelId} · {p.factoryExtensionId}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onLoadProject(p.id)}
                            className="px-2 py-1 text-[11px] font-medium bg-[#EFF6FF] text-[#0265B8] hover:bg-[#DBEAFE] rounded inline-flex items-center gap-1 cursor-pointer"
                          >
                            <FolderOpen className="w-3 h-3" />
                            Load
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProject(p.id)}
                            className="p-1 text-[#94A3B8] hover:text-[#DC2626] rounded cursor-pointer"
                            title="Delete Project"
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
          )}
        </div>
      </div>
    </div>
  );
};
