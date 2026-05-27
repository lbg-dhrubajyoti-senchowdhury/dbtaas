import { useState, useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import SqlEditor from './components/SqlEditor'
import ResultsPanel from './components/ResultsPanel'
import Sidebar from './components/Sidebar'
import Toolbar from './components/Toolbar'
import MockDataPanel from './components/MockDataPanel'
import MockTableEditor from './components/MockTableEditor'
import FileViewerModal from './components/FileViewerModal'
import { executeSql, compileSql, executeLocal, listProjects, createProject, importProject, getFileContent, type ExecutionResult, type ProjectInfo, type FileNode, type FileContent } from './api/client'
import type { MockTable } from './components/MockTableEditor'

const DEFAULT_SQL = `-- Write SQL + Jinja here. Use:
--   {{ source('source_name', 'table_name') }}  for source references
--   {{ ref('model_name') }}                     for model references
--   {{ macro_name(column) }}                    for project macros
--
-- Click "Run Local" to test with mock data (no BigQuery needed)
-- Click "Compile"   to preview the rendered SQL
-- Click "Run BQ"    to execute against real BigQuery

SELECT
  persistent_party_id,
  {{ clean_title('title_tx') }} AS cleaned_title,
  {{ sanitise_field('first_name_tx') }} AS first_name,
  age_vl
FROM {{ source('dmn01_cus_fdp_schema', 'person_detail_current_view') }}
WHERE age_vl > 18
`

const STORAGE_KEY = 'dbtaas:mock_tables'

const DEFAULT_MOCK: MockTable[] = [
  {
    alias: 'dmn01_cus_fdp_schema__person_detail_current_view',
    rows: JSON.stringify([
      { persistent_party_id: 'P001', title_tx: 'MR', first_name_tx: 'John', age_vl: 35 },
      { persistent_party_id: 'P002', title_tx: '_MS', first_name_tx: 'Jane*', age_vl: 28 },
      { persistent_party_id: 'P003', title_tx: 'M_R', first_name_tx: 'Bob', age_vl: 15 },
    ], null, 2),
  },
]

function loadMockTables(): MockTable[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      const parsed = JSON.parse(stored)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch { /* ignore */ }
  return DEFAULT_MOCK
}

function App() {
  const [sql, setSql] = useState(DEFAULT_SQL)
  const [selectedProject, setSelectedProject] = useState<string | null>(null)
  const [result, setResult] = useState<ExecutionResult | null>(null)
  const [userMacros, setUserMacros] = useState<string[]>([])
  const [showMacroEditor, setShowMacroEditor] = useState(false)
  const [macroEditorContent, setMacroEditorContent] = useState('')
  const [mockTables, setMockTables] = useState<MockTable[]>(loadMockTables)
  const [showMockPanel, setShowMockPanel] = useState(true)

  // Mock table editor state
  const [showTableEditor, setShowTableEditor] = useState(false)
  const [editingTableIdx, setEditingTableIdx] = useState<number | null>(null)
  const [showCreateProject, setShowCreateProject] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')
  const [newProjectDesc, setNewProjectDesc] = useState('')
  const [newProjectDataset, setNewProjectDataset] = useState('dbt_dev')

  // Import project state
  const [showImportProject, setShowImportProject] = useState(false)
  const [importPath, setImportPath] = useState('')

  // File browser state
  const [selectedFilePath, setSelectedFilePath] = useState<string | undefined>()
  const [viewingFile, setViewingFile] = useState<FileContent | null>(null)

  const queryClient = useQueryClient()

  // Persist mock tables to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mockTables))
  }, [mockTables])

  const { data: projects = [] } = useQuery<ProjectInfo[]>({
    queryKey: ['projects'],
    queryFn: listProjects,
  })

  const createProjectMutation = useMutation({
    mutationFn: createProject,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      setSelectedProject(data.id)
      setShowCreateProject(false)
      setNewProjectName('')
      setNewProjectDesc('')
      setNewProjectDataset('dbt_dev')
    },
  })

  const importProjectMutation = useMutation({
    mutationFn: (path: string) => importProject(path),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      setSelectedProject(data.id)
      setShowImportProject(false)
      setImportPath('')
    },
  })

  const executeMutation = useMutation({
    mutationFn: executeSql,
    onSuccess: setResult,
    onError: (e: Error) => setResult({ success: false, compiled_sql: null, duckdb_sql: null, error: e.message, rows: null, row_count: null, execution_time_ms: null, compile_time_ms: null }),
  })

  const compileMutation = useMutation({
    mutationFn: compileSql,
    onSuccess: setResult,
    onError: (e: Error) => setResult({ success: false, compiled_sql: null, duckdb_sql: null, error: e.message, rows: null, row_count: null, execution_time_ms: null, compile_time_ms: null }),
  })

  const localMutation = useMutation({
    mutationFn: executeLocal,
    onSuccess: setResult,
    onError: (e: Error) => setResult({ success: false, compiled_sql: null, duckdb_sql: null, error: e.message, rows: null, row_count: null, execution_time_ms: null, compile_time_ms: null }),
  })

  // Parse mock tables into the dict format the API expects
  const buildMockData = (): Record<string, Record<string, unknown>[]> => {
    const out: Record<string, Record<string, unknown>[]> = {}
    for (const t of mockTables) {
      try {
        out[t.alias] = JSON.parse(t.rows)
      } catch { /* skip invalid */ }
    }
    return out
  }

  const handleExecute = () => {
    executeMutation.mutate({ sql, macros: userMacros.length > 0 ? userMacros : undefined, project_id: selectedProject })
  }

  const handleCompile = () => {
    compileMutation.mutate({ sql, macros: userMacros.length > 0 ? userMacros : undefined, project_id: selectedProject })
  }

  const handleRunLocal = () => {
    localMutation.mutate({
      sql,
      macros: userMacros.length > 0 ? userMacros : undefined,
      project_id: selectedProject,
      mock_data: buildMockData(),
    })
  }

  const handleAddMacro = () => {
    if (macroEditorContent.trim()) {
      setUserMacros([...userMacros, macroEditorContent])
      setMacroEditorContent('')
      setShowMacroEditor(false)
    }
  }

  const handleFileClick = async (node: FileNode) => {
    if (node.type !== 'file' || !selectedProject) return
    setSelectedFilePath(node.path)
    try {
      const fileContent = await getFileContent(selectedProject, node.path)
      setViewingFile(fileContent)
    } catch (e) {
      console.error('Failed to load file', e)
    }
  }

  const handleSaveTable = (table: MockTable) => {
    if (editingTableIdx !== null) {
      const updated = [...mockTables]
      updated[editingTableIdx] = table
      setMockTables(updated)
    } else {
      setMockTables(prev => [...prev, table])
    }
    setShowTableEditor(false)
    setEditingTableIdx(null)
  }

  const isLoading = executeMutation.isPending || compileMutation.isPending || localMutation.isPending

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-lbg-body-bg">
      <Toolbar
        onExecute={handleExecute}
        onCompile={handleCompile}
        onRunLocal={handleRunLocal}
        onCreateProject={() => setShowCreateProject(true)}
        onImportProject={() => setShowImportProject(true)}
        isLoading={isLoading}
        projects={projects}
        selectedProject={selectedProject}
        onProjectChange={setSelectedProject}
      />

      <div className="flex-1 flex overflow-hidden">
        {/* Left sidebar: file explorer + macros/sources */}
        <Sidebar
          selectedProject={selectedProject}
          userMacros={userMacros}
          onRemoveMacro={(idx) => setUserMacros(userMacros.filter((_, i) => i !== idx))}
          onShowMacroEditor={() => setShowMacroEditor(true)}
          onFileClick={handleFileClick}
          selectedFilePath={selectedFilePath}
        />

        {/* Centre: editor + results */}
        <div className="flex-1 flex flex-col overflow-hidden p-3 gap-3">
          <div className="flex-1 min-h-0 rounded-xl overflow-hidden shadow-card border border-lbg-border">
            <SqlEditor value={sql} onChange={setSql} />
          </div>
          <div className="h-[40%] rounded-xl overflow-hidden shadow-card border border-lbg-border bg-white">
            <ResultsPanel result={result} isLoading={isLoading} />
          </div>
        </div>

        {/* Right sidebar: mock data */}
        <div className="w-72 border-l border-lbg-border flex flex-col overflow-hidden bg-white shadow-panel">
          <button
            className="flex items-center justify-between px-4 py-3 bg-lbg-surface-alt border-b border-lbg-border hover:bg-lbg-green/10 text-xs font-bold text-lbg-green uppercase tracking-wider w-full transition-colors"
            onClick={() => setShowMockPanel(!showMockPanel)}
          >
            <span className="flex items-center gap-1.5">
              <span className="text-sm">🧪</span>
              Mock Data
              {mockTables.length > 0 && (
                <span className="bg-lbg-green text-white text-[10px] px-1.5 py-0.5 rounded-full font-bold">{mockTables.length}</span>
              )}
            </span>
            <span className="text-lbg-green/60 text-[10px]">{showMockPanel ? '▲' : '▼'}</span>
          </button>
          {showMockPanel ? (
            <div className="flex-1 overflow-hidden">
              <MockDataPanel
                mockTables={mockTables}
                onUpdate={setMockTables}
                onNewTable={() => { setEditingTableIdx(null); setShowTableEditor(true) }}
                onEditTable={(idx) => { setEditingTableIdx(idx); setShowTableEditor(true) }}
              />
            </div>
          ) : (
            <div className="p-4 text-xs text-lbg-text-light leading-relaxed">
              <p className="font-medium text-lbg-text mb-1">Mock tables for "Run Local" (DuckDB).</p>
              <p className="text-lbg-text-muted">Click above to expand and configure mock data sources.</p>
            </div>
          )}
        </div>
      </div>

      {/* Mock Table Editor */}
      {showTableEditor && (
        <MockTableEditor
          initial={editingTableIdx !== null ? mockTables[editingTableIdx] : undefined}
          onSave={handleSaveTable}
          onClose={() => { setShowTableEditor(false); setEditingTableIdx(null) }}
        />
      )}

      {/* File Viewer Modal */}
      {viewingFile && selectedProject && (
        <FileViewerModal
          file={viewingFile}
          projectId={selectedProject}
          onClose={() => { setViewingFile(null); setSelectedFilePath(undefined) }}
          onLoadToEditor={(content) => setSql(content)}
        />
      )}

      {/* Macro Editor Modal */}
      {showMacroEditor && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-[600px] max-h-[80vh] flex flex-col shadow-2xl border border-lbg-border">
            <h2 className="text-lg font-semibold mb-4 text-lbg-text">Add Custom Macro</h2>
            <textarea
              className="flex-1 bg-lbg-surface-alt text-lbg-text font-mono text-sm p-4 rounded-xl border border-lbg-border resize-none min-h-[200px] focus:outline-none focus:ring-2 focus:ring-lbg-green/40 focus:border-lbg-green"
              placeholder={`{% macro my_macro(column_name) %}\n  UPPER(TRIM({{ column_name }}))\n{% endmacro %}`}
              value={macroEditorContent}
              onChange={(e) => setMacroEditorContent(e.target.value)}
            />
            <div className="flex justify-end gap-3 mt-4">
              <button className="px-4 py-2 bg-lbg-body-bg text-lbg-text rounded-lg hover:bg-lbg-border/50 border border-lbg-border font-medium transition-all" onClick={() => setShowMacroEditor(false)}>Cancel</button>
              <button className="px-4 py-2 bg-lbg-green text-white rounded-lg hover:bg-lbg-green-dark font-medium shadow-sm transition-all hover:shadow-md" onClick={handleAddMacro}>Add Macro</button>
            </div>
          </div>
        </div>
      )}

      {/* Import Project Modal */}
      {showImportProject && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-[560px] shadow-2xl border border-lbg-border">
            <h2 className="text-lg font-semibold mb-1 text-lbg-text">Import Existing Project</h2>
            <p className="text-sm text-lbg-text-light mb-5">
              Point to any directory that contains a <code className="font-mono text-lbg-green bg-lbg-green/10 px-1.5 py-0.5 rounded text-xs">dbt_project.yml</code>. The project will be registered and available in the dropdown.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-lbg-text mb-1">
                  Project Path <span className="text-red-500">*</span>
                </label>
                <input
                  className="w-full px-3 py-2.5 rounded-lg border border-lbg-border text-lbg-text text-sm font-mono focus:outline-none focus:ring-2 focus:ring-lbg-teal/40 focus:border-lbg-teal bg-lbg-surface-alt"
                  placeholder="C:\Users\you\Workspace\my-dbt-project"
                  value={importPath}
                  onChange={(e) => setImportPath(e.target.value)}
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && importPath.trim()) {
                      importProjectMutation.mutate(importPath.trim())
                    }
                    if (e.key === 'Escape') setShowImportProject(false)
                  }}
                />
                <p className="mt-1.5 text-xs text-lbg-text-muted">
                  Paste the full absolute path to the project root directory.
                </p>
              </div>

              {/* Quick suggestions */}
              <div>
                <p className="text-xs font-medium text-lbg-text-light mb-1.5">Common locations:</p>
                <div className="flex flex-wrap gap-2">
                  {[
                    String.raw`C:\Users\SenChowdhuryDhrubajy\Workspace`,
                    String.raw`C:\dbt`,
                    '/home/user/dbt',
                  ].map((hint) => (
                    <button
                      key={hint}
                      className="text-[11px] font-mono text-lbg-teal bg-lbg-teal/10 border border-lbg-teal/20 px-2 py-1 rounded-md hover:bg-lbg-teal/20 transition-colors"
                      onClick={() => setImportPath(hint)}
                    >
                      {hint}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {importProjectMutation.error && (
              <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                {(importProjectMutation.error as Error).message}
              </div>
            )}

            <div className="flex justify-end gap-3 mt-6">
              <button
                className="px-4 py-2.5 bg-lbg-body-bg text-lbg-text rounded-lg hover:bg-lbg-border/50 border border-lbg-border font-medium transition-all"
                onClick={() => { setShowImportProject(false); setImportPath('') }}
              >
                Cancel
              </button>
              <button
                className="px-4 py-2.5 bg-lbg-teal text-white rounded-lg hover:opacity-90 font-semibold shadow-sm transition-all hover:shadow-md disabled:opacity-50 flex items-center gap-2"
                disabled={!importPath.trim() || importProjectMutation.isPending}
                onClick={() => importProjectMutation.mutate(importPath.trim())}
              >
                {importProjectMutation.isPending && (
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                )}
                Import Project
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Project Modal */}
      {showCreateProject && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-[500px] shadow-2xl border border-lbg-border">
            <h2 className="text-lg font-semibold mb-1 text-lbg-text">Create New Project</h2>
            <p className="text-sm text-lbg-text-light mb-5">Scaffold a new dbt project with standard directories and example files.</p>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-lbg-text mb-1">Project Name <span className="text-red-500">*</span></label>
                <input
                  className="w-full px-3 py-2.5 rounded-lg border border-lbg-border text-lbg-text text-sm focus:outline-none focus:ring-2 focus:ring-lbg-green/40 focus:border-lbg-green bg-lbg-surface-alt"
                  placeholder="my-analytics-project"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-lbg-text mb-1">Description</label>
                <input
                  className="w-full px-3 py-2.5 rounded-lg border border-lbg-border text-lbg-text text-sm focus:outline-none focus:ring-2 focus:ring-lbg-green/40 focus:border-lbg-green bg-lbg-surface-alt"
                  placeholder="Analytics project for..."
                  value={newProjectDesc}
                  onChange={(e) => setNewProjectDesc(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-lbg-text mb-1">Target Dataset</label>
                <input
                  className="w-full px-3 py-2.5 rounded-lg border border-lbg-border text-lbg-text text-sm focus:outline-none focus:ring-2 focus:ring-lbg-green/40 focus:border-lbg-green bg-lbg-surface-alt"
                  placeholder="dbt_dev"
                  value={newProjectDataset}
                  onChange={(e) => setNewProjectDataset(e.target.value)}
                />
              </div>
            </div>

            {createProjectMutation.error && (
              <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                {(createProjectMutation.error as Error).message}
              </div>
            )}

            <div className="flex justify-end gap-3 mt-6">
              <button
                className="px-4 py-2.5 bg-lbg-body-bg text-lbg-text rounded-lg hover:bg-lbg-border/50 border border-lbg-border font-medium transition-all"
                onClick={() => setShowCreateProject(false)}
              >
                Cancel
              </button>
              <button
                className="px-4 py-2.5 bg-lbg-green text-white rounded-lg hover:bg-lbg-green-dark font-medium shadow-sm transition-all hover:shadow-md disabled:opacity-50"
                disabled={!newProjectName.trim() || createProjectMutation.isPending}
                onClick={() => createProjectMutation.mutate({
                  name: newProjectName.trim(),
                  description: newProjectDesc.trim(),
                  dataset: newProjectDataset.trim() || 'dbt_dev',
                })}
              >
                {createProjectMutation.isPending ? 'Creating...' : 'Create Project'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
