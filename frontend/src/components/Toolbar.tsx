import { Play, Code, Loader2, FlaskConical, FolderPlus, FolderInput } from 'lucide-react'
import { type ProjectInfo } from '../api/client'

interface ToolbarProps {
  onExecute: () => void
  onCompile: () => void
  onRunLocal: () => void
  onCreateProject: () => void
  onImportProject: () => void
  isLoading: boolean
  projects: ProjectInfo[]
  selectedProject: string | null
  onProjectChange: (id: string | null) => void
}

export default function Toolbar({
  onExecute,
  onCompile,
  onRunLocal,
  onCreateProject,
  onImportProject,
  isLoading,
  projects,
  selectedProject,
  onProjectChange,
}: ToolbarProps) {
  return (
    <div className="flex items-center justify-between px-5 py-3 bg-gradient-green shadow-toolbar z-50">
      {/* Left: Logo + Brand */}
      <div className="flex items-center gap-4">
        <img
          src="/lloyds-logo.png"
          alt="Lloyds Banking Group"
          className="h-8 object-contain drop-shadow-sm"
        />
        <div className="h-6 w-px bg-white/30" />
        <h1 className="text-lg font-bold text-white tracking-tight">
          dbt<span className="text-emerald-200/80">aaS</span>
        </h1>

        {/* Project selector */}
        <select
          className="bg-white/15 text-white rounded-lg px-3 py-1.5 text-sm border border-white/25 backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-white/40 cursor-pointer"
          value={selectedProject || ''}
          onChange={(e) => onProjectChange(e.target.value || null)}
        >
          <option value="" className="text-lbg-text bg-white">No project connected</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id} className="text-lbg-text bg-white">
              {p.imported ? '↗ ' : ''}{p.name}
            </option>
          ))}
        </select>

        {/* New Project button */}
        <button
          className="flex items-center gap-1.5 px-3 py-1.5 bg-white/15 text-white rounded-lg hover:bg-white/25 text-sm font-medium border border-white/25 transition-all hover:scale-[1.02]"
          onClick={onCreateProject}
          title="Create a new dbt project"
        >
          <FolderPlus className="w-4 h-4" />
          New Project
        </button>

        {/* Import Project button */}
        <button
          className="flex items-center gap-1.5 px-3 py-1.5 bg-white/15 text-white rounded-lg hover:bg-white/25 text-sm font-medium border border-white/25 transition-all hover:scale-[1.02]"
          onClick={onImportProject}
          title="Import an existing dbt project by path"
        >
          <FolderInput className="w-4 h-4" />
          Import
        </button>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-3">
        <button
          className="flex items-center gap-2 px-4 py-2 bg-white/15 text-white rounded-lg hover:bg-white/25 text-sm font-medium disabled:opacity-50 border border-white/20 transition-all hover:scale-[1.02]"
          onClick={onCompile}
          disabled={isLoading}
          title="Compile Jinja → SQL (no execution)"
        >
          {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Code className="w-4 h-4" />}
          Compile
        </button>
        <button
          className="flex items-center gap-2 px-4 py-2 bg-gradient-teal text-white rounded-lg hover:opacity-90 text-sm font-semibold disabled:opacity-50 shadow-sm transition-all hover:scale-[1.02] hover:shadow-md"
          onClick={onRunLocal}
          disabled={isLoading}
          title="Execute locally via DuckDB — no BigQuery needed"
        >
          {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FlaskConical className="w-4 h-4" />}
          Run Local
        </button>
        <button
          className="flex items-center gap-2 px-4 py-2 bg-white text-lbg-green rounded-lg hover:bg-emerald-50 text-sm font-bold disabled:opacity-50 shadow-sm transition-all hover:scale-[1.02] hover:shadow-md"
          onClick={onExecute}
          disabled={isLoading}
          title="Execute against BigQuery (requires credentials)"
        >
          {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
          Run BQ
        </button>
      </div>
    </div>
  )
}
