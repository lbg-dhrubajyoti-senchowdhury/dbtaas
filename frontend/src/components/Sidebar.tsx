import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  getProjectMacros,
  getProjectSources,
  getProjectFiles,
  type MacroInfo,
  type FileNode,
} from '../api/client'
import { Plus, Trash2, FileCode, Database, FolderTree, Loader2 } from 'lucide-react'
import FileTree from './FileTree'

interface SidebarProps {
  selectedProject: string | null
  userMacros: string[]
  onRemoveMacro: (index: number) => void
  onShowMacroEditor: () => void
  onFileClick: (node: FileNode) => void
  selectedFilePath?: string
}

type Tab = 'explorer' | 'context'

export default function Sidebar({
  selectedProject,
  userMacros,
  onRemoveMacro,
  onShowMacroEditor,
  onFileClick,
  selectedFilePath,
}: SidebarProps) {
  const [activeTab, setActiveTab] = useState<Tab>('explorer')

  const { data: projectMacros = [] } = useQuery<MacroInfo[]>({
    queryKey: ['projectMacros', selectedProject],
    queryFn: () => getProjectMacros(selectedProject!),
    enabled: !!selectedProject,
  })

  const { data: projectSources = [] } = useQuery<{ name: string; tables: string[] }[]>({
    queryKey: ['projectSources', selectedProject],
    queryFn: () => getProjectSources(selectedProject!),
    enabled: !!selectedProject,
  })

  const { data: projectFiles = [], isLoading: filesLoading } = useQuery<FileNode[]>({
    queryKey: ['projectFiles', selectedProject],
    queryFn: () => getProjectFiles(selectedProject!),
    enabled: !!selectedProject && activeTab === 'explorer',
    staleTime: 30_000,
  })

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'explorer', label: 'Explorer', icon: <FolderTree className="w-3.5 h-3.5" /> },
    { id: 'context', label: 'Context', icon: <FileCode className="w-3.5 h-3.5" /> },
  ]

  return (
    <div className="w-60 bg-gradient-sidebar flex flex-col text-white shadow-panel overflow-hidden">
      {/* Tab bar */}
      <div className="flex shrink-0 border-b border-white/15">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold transition-all ${
              activeTab === tab.id
                ? 'text-white bg-white/15 border-b-2 border-emerald-300'
                : 'text-white/50 hover:text-white/80 hover:bg-white/10'
            }`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Explorer tab */}
      {activeTab === 'explorer' && (
        <div className="flex-1 overflow-y-auto">
          {!selectedProject ? (
            <div className="p-4 text-center mt-4">
              <FolderTree className="w-8 h-8 text-white/20 mx-auto mb-2" />
              <p className="text-xs text-white/40">Select a project to browse its files</p>
            </div>
          ) : filesLoading ? (
            <div className="flex items-center justify-center py-8 gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-300" />
              <span className="text-xs text-white/60">Loading files…</span>
            </div>
          ) : (
            <FileTree
              nodes={projectFiles}
              onFileClick={onFileClick}
              selectedPath={selectedFilePath}
            />
          )}
        </div>
      )}

      {/* Context tab */}
      {activeTab === 'context' && (
        <div className="flex-1 overflow-y-auto">
          {/* User Macros */}
          <div className="p-3 border-b border-white/15">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-emerald-200 uppercase tracking-wider">
                Custom Macros
              </h3>
              <button
                className="text-emerald-200/70 hover:text-white hover:scale-110 transition-all"
                onClick={onShowMacroEditor}
                title="Add custom macro"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            {userMacros.length === 0 ? (
              <p className="text-xs text-white/50 italic">No custom macros defined</p>
            ) : (
              <ul className="space-y-1">
                {userMacros.map((macro, i) => (
                  <li key={i} className="flex items-center justify-between text-xs text-white bg-white/10 rounded-lg px-2.5 py-2 hover:bg-white/15 transition-colors">
                    <span className="truncate font-mono">
                      {macro.match(/\{%\s*macro\s+(\w+)/)?.[1] || `macro_${i}`}
                    </span>
                    <button
                      className="text-white/50 hover:text-red-300 ml-1 transition-colors"
                      onClick={() => onRemoveMacro(i)}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Project Macros */}
          {selectedProject && (
            <div className="p-3 border-b border-white/15">
              <h3 className="text-xs font-semibold text-emerald-200 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <FileCode className="w-3.5 h-3.5" />
                Project Macros
              </h3>
              {projectMacros.length === 0 ? (
                <p className="text-xs text-white/50 italic">No macros found</p>
              ) : (
                <ul className="space-y-0.5">
                  {projectMacros.map((macro) => (
                    <li key={macro.name} className="text-xs text-white/80 font-mono px-2.5 py-1.5 hover:bg-white/10 rounded-lg cursor-default transition-colors" title={macro.body}>
                      {macro.name}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Project Sources */}
          {selectedProject && (
            <div className="p-3">
              <h3 className="text-xs font-semibold text-emerald-200 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5" />
                Sources
              </h3>
              {projectSources.length === 0 ? (
                <p className="text-xs text-white/50 italic">No sources found</p>
              ) : (
                <ul className="space-y-2">
                  {projectSources.map((source) => (
                    <li key={source.name}>
                      <p className="text-xs font-medium text-white/95">{source.name}</p>
                      <ul className="ml-3 mt-0.5 space-y-0.5">
                        {source.tables.map((table) => (
                          <li key={table} className="text-xs text-white/60 font-mono hover:text-white/80 transition-colors">
                            {table}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {!selectedProject && (
            <div className="p-4 text-center mt-4">
              <p className="text-xs text-white/40">
                Select a dbt project to browse macros and sources
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
