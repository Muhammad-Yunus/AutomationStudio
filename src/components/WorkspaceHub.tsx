import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Cpu,
  Database,
  FolderOpen,
  Layers,
  Plus,
  Search,
  Trash2,
  User,
} from 'lucide-react';
import { AutomationStudioLogo } from './AutomationStudioLogo.tsx';
import { PRESET_PROJECTS, type PresetDifficulty, type PresetProjectSpec } from '../engine/presetProjects.ts';
import type { AuthUserInfo, SavedProjectSummary } from './AuthProjectModal.tsx';

interface WorkspaceHubProps {
  activeProjectName: string;
  user: AuthUserInfo | null;
  savedProjects: SavedProjectSummary[];
  onOpenPreset: (preset: PresetProjectSpec) => void;
  onOpenSavedProject: (projectId: string) => void;
  onDeleteSavedProject: (projectId: string) => void;
  onCreateBlankProject: () => void;
  onResumeActiveWorkspace: () => void;
  onOpenAuthModal: () => void;
}

const DIFFICULTY_BADGE: Record<PresetDifficulty, string> = {
  Basic: 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]',
  Intermediate: 'bg-[#EFF6FF] text-[#0265B8] border-[#BFDBFE]',
  Advanced: 'bg-[#F5F3FF] text-[#6D28D9] border-[#DDD6FE]',
};

export const WorkspaceHub: React.FC<WorkspaceHubProps> = ({
  activeProjectName,
  user,
  savedProjects,
  onOpenPreset,
  onOpenSavedProject,
  onDeleteSavedProject,
  onCreateBlankProject,
  onResumeActiveWorkspace,
  onOpenAuthModal,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | PresetDifficulty>('All');

  const filteredPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PRESET_PROJECTS.filter((p) => {
      if (difficultyFilter !== 'All' && p.difficulty !== difficultyFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.factoryName.toLowerCase().includes(q) ||
        p.featuredOpcodes.some((op) => op.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, difficultyFilter]);

  const filteredSaved = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return savedProjects;
    return savedProjects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.plcModelId.toLowerCase().includes(q) ||
        p.factoryExtensionId.toLowerCase().includes(q)
    );
  }, [savedProjects, searchQuery]);

  return (
    <div className="min-h-screen w-screen flex flex-col bg-[#F1F5F9] text-[#0F172A]">
      {/* Top Studio Navigation Bar */}
      <header className="h-12 bg-[#0265B8] text-white px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0 shadow-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <AutomationStudioLogo size={26} />
          <div className="flex items-baseline gap-2 min-w-0">
            <span className="font-bold text-base tracking-tight whitespace-nowrap">
              Automation Studio
            </span>
            <span className="hidden md:inline text-xs text-white/80 font-mono">
              Workspaces &amp; Factory Templates
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onResumeActiveWorkspace}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white/15 hover:bg-white/25 text-xs font-medium transition-colors cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span className="truncate max-w-[160px]">{activeProjectName}</span>
          </button>

          <button
            type="button"
            onClick={onCreateBlankProject}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white text-[#0265B8] hover:bg-[#EFF6FF] text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Project</span>
          </button>

          <button
            type="button"
            onClick={onOpenAuthModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#014E8F] hover:bg-[#013F73] text-xs font-medium transition-colors cursor-pointer"
          >
            <User className="w-3.5 h-3.5" />
            <span>{user ? user.displayName : 'Sign In'}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-8">
        {/* Intro + Search/Filter Strip */}
        <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white border border-[#E2E8F0] rounded-lg p-4 sm:p-5">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#0F172A]">
              Project Workspace Hub
            </h1>
            <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
              Select a saved SQLite project or launch any of the 10 pre-engineered Mitsubishi FX5U-32MR/ES &amp; Factory I/O 3D cells.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search project, opcode (PID, TONR)..."
                className="w-full sm:w-64 pl-9 pr-3 py-2 text-xs bg-[#F8FAFC] border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0265B8]"
              />
            </div>

            <div className="flex items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-md p-0.5 text-xs">
              {(['All', 'Basic', 'Intermediate', 'Advanced'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setDifficultyFilter(lvl)}
                  className={`px-2.5 py-1.5 rounded font-medium transition-colors cursor-pointer ${
                    difficultyFilter === lvl
                      ? 'bg-[#0265B8] text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Section 1: Saved Projects (SQLite) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#0265B8]" />
              <h2 className="text-sm font-bold tracking-wide uppercase text-[#334155]">
                My Saved Projects (SQLite)
              </h2>
            </div>
            {user && (
              <span className="text-xs font-mono text-[#64748B]">
                {filteredSaved.length} workspace(s)
              </span>
            )}
          </div>

          {!user ? (
            <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-[#475569]">
                Sign in to persist and open your custom Ladder programs, custom PLC hardware profiles, and Factory I/O tag bindings in SQLite.
              </div>
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="px-3.5 py-2 rounded-md bg-[#0265B8] hover:bg-[#015398] text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                Sign In / Register
              </button>
            </div>
          ) : filteredSaved.length === 0 ? (
            <div className="bg-white border border-dashed border-[#CBD5E1] rounded-lg p-5 text-xs text-[#64748B] flex items-center justify-between">
              <span>No saved projects found in SQLite for {user.email}. Open a template and click Write in the IDE to save one.</span>
              <button
                type="button"
                onClick={onCreateBlankProject}
                className="px-3 py-1.5 rounded bg-[#EFF6FF] text-[#0265B8] font-semibold hover:bg-[#DBEAFE] cursor-pointer"
              >
                + Start Blank Project
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredSaved.map((proj) => (
                <div
                  key={proj.id}
                  onClick={() => onOpenSavedProject(proj.id)}
                  className="group bg-white border border-[#CBD5E1] hover:border-[#0265B8] hover:shadow-sm rounded-lg p-4 transition-all cursor-pointer flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono font-bold text-sm text-[#0F172A] group-hover:text-[#0265B8] truncate">
                        {proj.name}
                      </div>
                      <div className="text-[11px] font-mono text-[#64748B] mt-1">
                        PLC: {proj.plcModelId} · Plant: {proj.factoryExtensionId}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteSavedProject(proj.id);
                      }}
                      title="Delete Project"
                      className="p-1.5 rounded text-[#94A3B8] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#F1F5F9] text-[11px] text-[#64748B]">
                    <span>Updated {new Date(proj.updatedAt).toLocaleDateString()}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0265B8]">
                      Open IDE <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Section 2: 10 Factory Automation Presets */}
        <section className="space-y-3 pb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#0265B8]" />
              <h2 className="text-sm font-bold tracking-wide uppercase text-[#334155]">
                Factory Automation Presets ({filteredPresets.length})
              </h2>
            </div>
            <span className="text-xs font-mono text-[#64748B]">
              Click any item to open Ladder + FX5U 3D + Factory 3D
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onOpenPreset(preset)}
                className="group text-left bg-white border border-[#CBD5E1] hover:border-[#0265B8] hover:shadow-md rounded-lg p-4 transition-all cursor-pointer flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5 w-full">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-2 py-0.5 rounded bg-[#0F172A] text-white font-mono text-[11px] font-bold">
                        {preset.code}
                      </span>
                      <span className="text-[11px] font-medium text-[#64748B] truncate">
                        {preset.category}
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold shrink-0 ${
                        DIFFICULTY_BADGE[preset.difficulty]
                      }`}
                    >
                      {preset.difficulty}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A] group-hover:text-[#0265B8] transition-colors">
                      {preset.title}
                    </h3>
                    <p className="text-xs text-[#475569] mt-1 line-clamp-2 leading-relaxed">
                      {preset.summary}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {preset.featuredOpcodes.map((op) => (
                      <span
                        key={op}
                        className="px-1.5 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0] font-mono text-[10px] font-semibold text-[#334155]"
                      >
                        {op}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="w-full pt-2.5 border-t border-[#F1F5F9] flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5 text-[#475569] font-mono truncate">
                    <Cpu className="w-3.5 h-3.5 text-[#0265B8] shrink-0" />
                    <span className="truncate">{preset.factoryName}</span>
                  </div>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#0265B8] shrink-0">
                    Launch <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};
