import { Plus, Trash2, Pencil } from 'lucide-react'
import type { MockTable } from './MockTableEditor'

interface MockDataPanelProps {
  mockTables: MockTable[]
  onUpdate: (tables: MockTable[]) => void
  onNewTable: () => void
  onEditTable: (idx: number) => void
}

function getColumnNames(rows: string): string[] {
  try {
    const parsed: Record<string, unknown>[] = JSON.parse(rows)
    if (parsed.length) return Object.keys(parsed[0])
  } catch { /* ignore */ }
  return []
}

function getRowCount(rows: string): number {
  try {
    const parsed = JSON.parse(rows)
    return Array.isArray(parsed) ? parsed.length : 0
  } catch { return 0 }
}

export default function MockDataPanel({ mockTables, onUpdate, onNewTable, onEditTable }: MockDataPanelProps) {
  const removeTable = (idx: number) => onUpdate(mockTables.filter((_, i) => i !== idx))

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 bg-lbg-surface-alt border-b border-lbg-border shrink-0">
        <h3 className="text-xs font-bold text-lbg-text uppercase tracking-wider">Tables</h3>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-medium text-lbg-text-light bg-lbg-green/10 px-2 py-0.5 rounded-full">
            {mockTables.length} table{mockTables.length !== 1 ? 's' : ''}
          </span>
          <button
            className="flex items-center gap-1 text-xs text-lbg-green hover:text-lbg-green-dark font-semibold transition-colors"
            onClick={onNewTable}
            title="Create new mock table"
          >
            <Plus className="w-3.5 h-3.5" /> New
          </button>
        </div>
      </div>

      {/* Table list */}
      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {mockTables.length === 0 && (
          <div className="p-4 text-center">
            <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-lbg-teal/10 flex items-center justify-center">
              <span className="text-2xl">🧪</span>
            </div>
            <p className="text-xs font-medium text-lbg-text mb-1">No mock tables yet</p>
            <p className="text-[11px] text-lbg-text-muted leading-relaxed mb-3">
              Create a table to test your SQL queries locally without needing BigQuery.
            </p>
            <button
              className="text-xs px-3 py-1.5 bg-lbg-green text-white rounded-lg font-medium hover:bg-lbg-green-dark transition-colors shadow-sm"
              onClick={onNewTable}
            >
              + Create first table
            </button>
          </div>
        )}

        {mockTables.map((table, idx) => {
          const cols = getColumnNames(table.rows)
          const rowCount = getRowCount(table.rows)
          const isValid = rowCount > 0 || cols.length > 0

          return (
            <div
              key={idx}
              className="bg-white rounded-xl border border-lbg-border hover:border-lbg-teal/30 shadow-card hover:shadow-card-hover transition-all group"
            >
              {/* Table header */}
              <div className="flex items-start gap-2 px-3 pt-2.5 pb-2">
                <div className="flex-1 min-w-0">
                  <p className="font-mono text-xs font-semibold text-lbg-text truncate" title={table.alias}>
                    {table.alias}
                  </p>
                  <p className="text-[11px] text-lbg-text-muted mt-0.5">
                    {rowCount} row{rowCount !== 1 ? 's' : ''} · {cols.length} col{cols.length !== 1 ? 's' : ''}
                    {!isValid && <span className="text-amber-500 ml-1">⚠ no data</span>}
                  </p>
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                  <button
                    className="p-1.5 rounded-lg text-lbg-text-muted hover:text-lbg-teal hover:bg-lbg-teal/10 transition-colors"
                    onClick={() => onEditTable(idx)}
                    title="Edit table"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    className="p-1.5 rounded-lg text-lbg-text-muted hover:text-red-500 hover:bg-red-50 transition-colors"
                    onClick={() => removeTable(idx)}
                    title="Delete table"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Column chips */}
              {cols.length > 0 && (
                <div className="px-3 pb-2.5 flex flex-wrap gap-1">
                  {cols.slice(0, 6).map(col => (
                    <span key={col} className="text-[10px] font-mono bg-lbg-surface-alt text-lbg-text-light px-1.5 py-0.5 rounded border border-lbg-border/50">
                      {col}
                    </span>
                  ))}
                  {cols.length > 6 && (
                    <span className="text-[10px] text-lbg-text-muted px-1">+{cols.length - 6} more</span>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export type { MockTable }
