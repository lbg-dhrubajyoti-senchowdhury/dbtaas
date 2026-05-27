import { useState, useCallback } from 'react'
import { useMutation } from '@tanstack/react-query'
import MonacoEditor from '@monaco-editor/react'
import { X, Save, ArrowUpRight, CheckCircle, Loader2 } from 'lucide-react'
import { type FileContent, saveFileContent } from '../api/client'

interface FileViewerModalProps {
  file: FileContent
  projectId: string
  onClose: () => void
  onLoadToEditor: (content: string) => void
}

const EDITABLE_LANGS = new Set(['sql', 'yaml'])

export default function FileViewerModal({
  file,
  projectId,
  onClose,
  onLoadToEditor,
}: FileViewerModalProps) {
  const [content, setContent] = useState(file.content)
  const [saved, setSaved] = useState(false)
  const isEditable = EDITABLE_LANGS.has(file.language)
  const isDirty = content !== file.content

  const saveMutation = useMutation({
    mutationFn: () => saveFileContent(projectId, file.path, content),
    onSuccess: () => {
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    },
  })

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault()
        if (isEditable && isDirty) saveMutation.mutate()
      }
      if (e.key === 'Escape') onClose()
    },
    [isEditable, isDirty, saveMutation, onClose]
  )

  const langLabel: Record<string, string> = {
    sql: 'SQL',
    yaml: 'YAML',
    markdown: 'Markdown',
    plaintext: 'Text',
    python: 'Python',
    json: 'JSON',
    toml: 'TOML',
  }

  const langBadgeColor: Record<string, string> = {
    sql: 'bg-emerald-500/20 text-emerald-300',
    yaml: 'bg-amber-500/20 text-amber-300',
    markdown: 'bg-blue-500/20 text-blue-300',
    python: 'bg-yellow-500/20 text-yellow-300',
    json: 'bg-purple-500/20 text-purple-300',
  }

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-stretch justify-end z-50"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
      onKeyDown={handleKeyDown}
    >
      {/* Slide-over panel */}
      <div className="flex flex-col bg-slate-900 w-[55vw] min-w-[640px] shadow-2xl animate-slide-in-right">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 bg-slate-800 border-b border-slate-700 shrink-0">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white truncate">{file.name}</span>
              <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${langBadgeColor[file.language] ?? 'bg-white/10 text-white/60'}`}>
                {langLabel[file.language] ?? file.language}
              </span>
              {isEditable && !isDirty && !saved && (
                <span className="text-[10px] text-white/40">read/write</span>
              )}
              {isDirty && (
                <span className="text-[10px] text-amber-400">● unsaved</span>
              )}
              {saved && (
                <span className="text-[10px] text-emerald-400 flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" /> saved
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 font-mono mt-0.5 truncate">{file.path}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {file.language === 'sql' && (
              <button
                className="flex items-center gap-1.5 px-3 py-1.5 bg-lbg-teal hover:bg-lbg-teal-light text-white rounded-lg text-xs font-medium transition-all shadow-sm hover:shadow-md"
                onClick={() => { onLoadToEditor(content); onClose() }}
                title="Load this SQL into the main editor"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                Load into Editor
              </button>
            )}
            {isEditable && isDirty && (
              <button
                className="flex items-center gap-1.5 px-3 py-1.5 bg-lbg-green hover:bg-lbg-green-dark text-white rounded-lg text-xs font-medium transition-all shadow-sm hover:shadow-md disabled:opacity-50"
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending}
                title="Save file (Ctrl+S)"
              >
                {saveMutation.isPending
                  ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  : <Save className="w-3.5 h-3.5" />
                }
                Save
              </button>
            )}
            <button
              className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              onClick={onClose}
              title="Close (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Error bar */}
        {saveMutation.error && (
          <div className="px-4 py-2 bg-red-900/50 border-b border-red-700 text-xs text-red-300">
            {(saveMutation.error as Error).message}
          </div>
        )}

        {/* Monaco editor */}
        <div className="flex-1 min-h-0">
          <MonacoEditor
            height="100%"
            language={file.language === 'yaml' ? 'yaml' : file.language}
            value={content}
            theme="vs-dark"
            options={{
              readOnly: !isEditable,
              minimap: { enabled: true },
              fontSize: 13,
              lineNumbers: 'on',
              scrollBeyondLastLine: false,
              wordWrap: 'on',
              folding: true,
              renderLineHighlight: 'line',
              scrollbar: { verticalScrollbarSize: 6, horizontalScrollbarSize: 6 },
              padding: { top: 12, bottom: 12 },
            }}
            onChange={(val) => {
              if (isEditable) setContent(val ?? '')
            }}
          />
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-2 bg-slate-800 border-t border-slate-700 text-[11px] text-slate-500 shrink-0">
          <span>{file.path}</span>
          {isEditable && <span>Ctrl+S to save</span>}
        </div>
      </div>
    </div>
  )
}
