import axios from 'axios'

const API_BASE = '/api'

export interface ExecuteRequest {
  sql: string
  macros?: string[]
  project_id?: string | null
  target_dataset?: string
  target_project?: string
  compile_only?: boolean
  full_refresh?: boolean
}

export interface ExecutionResult {
  success: boolean
  compiled_sql: string | null
  duckdb_sql: string | null
  error: string | null
  rows: Record<string, unknown>[] | null
  row_count: number | null
  execution_time_ms: number | null
  compile_time_ms: number | null
}

export interface LocalExecuteRequest {
  sql: string
  macros?: string[]
  project_id?: string | null
  mock_data?: Record<string, Record<string, unknown>[]>
  row_limit?: number
}

export interface ProjectInfo {
  id: string
  name: string
  path: string
  version?: string
  profile?: string
  macro_count?: number
  model_count?: number
  imported?: boolean
}

export interface MacroInfo {
  name: string
  file?: string
  body: string
  description?: string
}

// Execute SQL
export async function executeSql(request: ExecuteRequest): Promise<ExecutionResult> {
  const response = await axios.post<ExecutionResult>(`${API_BASE}/execute/`, request)
  return response.data
}

// Compile SQL only
export async function compileSql(request: { sql: string; macros?: string[]; project_id?: string | null }): Promise<ExecutionResult> {
  const response = await axios.post<ExecutionResult>(`${API_BASE}/compile/`, request)
  return response.data
}

// Projects
export async function listProjects(): Promise<ProjectInfo[]> {
  const response = await axios.get<{ projects: ProjectInfo[] }>(`${API_BASE}/projects/`)
  return response.data.projects
}

export interface CreateProjectRequest {
  name: string
  description?: string
  profile?: string
  dataset?: string
}

export async function createProject(request: CreateProjectRequest): Promise<ProjectInfo> {
  const response = await axios.post<{ project: ProjectInfo }>(`${API_BASE}/projects/`, request)
  return response.data.project
}

export async function importProject(path: string): Promise<ProjectInfo> {
  const response = await axios.post<{ project: ProjectInfo }>(`${API_BASE}/projects/import`, { path })
  return response.data.project
}

export async function removeImportedProject(path: string): Promise<void> {
  await axios.delete(`${API_BASE}/projects/import`, { params: { path } })
}

export async function getProjectMacros(projectId: string): Promise<MacroInfo[]> {
  const response = await axios.get<{ macros: MacroInfo[] }>(`${API_BASE}/projects/${projectId}/macros`)
  return response.data.macros
}

export async function getProjectSources(projectId: string): Promise<{ name: string; tables: string[] }[]> {
  const response = await axios.get<{ sources: { name: string; tables: string[] }[] }>(`${API_BASE}/projects/${projectId}/sources`)
  return response.data.sources
}

// File browser
export interface FileNode {
  name: string
  path: string
  type: 'file' | 'directory'
  language?: string
  children?: FileNode[]
}

export interface FileContent {
  path: string
  name: string
  language: string
  content: string
}

export async function getProjectFiles(projectId: string): Promise<FileNode[]> {
  const response = await axios.get<{ tree: FileNode[] }>(`${API_BASE}/projects/${projectId}/files`)
  return response.data.tree
}

export async function getFileContent(projectId: string, filePath: string): Promise<FileContent> {
  const response = await axios.get<FileContent>(`${API_BASE}/projects/${projectId}/file`, {
    params: { path: filePath },
  })
  return response.data
}

export async function saveFileContent(projectId: string, filePath: string, content: string): Promise<void> {
  await axios.put(`${API_BASE}/projects/${projectId}/file`, { path: filePath, content })
}

// User macros
export async function listUserMacros(): Promise<MacroInfo[]> {
  const response = await axios.get<MacroInfo[]>(`${API_BASE}/macros/`)
  return response.data
}

export async function createUserMacro(macro: MacroInfo): Promise<void> {
  await axios.post(`${API_BASE}/macros/`, macro)
}

export async function deleteUserMacro(name: string): Promise<void> {
  await axios.delete(`${API_BASE}/macros/${name}`)
}

// Local execution via DuckDB (no BQ credentials)
export async function executeLocal(request: LocalExecuteRequest): Promise<ExecutionResult> {
  const response = await axios.post<ExecutionResult>(`${API_BASE}/local/`, request)
  return response.data
}

export async function transpileToDuckDB(request: LocalExecuteRequest): Promise<ExecutionResult> {
  const response = await axios.post<ExecutionResult>(`${API_BASE}/local/transpile`, request)
  return response.data
}

// Health check
export async function healthCheck(): Promise<{ status: string }> {
  const response = await axios.get<{ status: string }>('/health')
  return response.data
}
