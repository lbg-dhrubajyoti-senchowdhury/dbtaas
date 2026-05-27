import { useState, useId } from 'react'
import { Plus, Trash2, Wand2, X, Save } from 'lucide-react'

// ── Types ────────────────────────────────────────────────────────────────────

export type ColumnType =
  | 'string'
  | 'integer'
  | 'decimal'
  | 'boolean'
  | 'date'
  | 'timestamp'

export interface Column {
  id: string
  name: string
  type: ColumnType
}

export interface MockTable {
  alias: string
  rows: string  // JSON string
}

interface Props {
  initial?: MockTable   // undefined = new table
  onSave: (table: MockTable) => void
  onClose: () => void
}

// ── Constants ────────────────────────────────────────────────────────────────

const COLUMN_TYPES: { value: ColumnType; label: string; color: string }[] = [
  { value: 'string',    label: 'String',    color: 'bg-blue-100 text-blue-700' },
  { value: 'integer',   label: 'Integer',   color: 'bg-green-100 text-green-700' },
  { value: 'decimal',   label: 'Decimal',   color: 'bg-emerald-100 text-emerald-700' },
  { value: 'boolean',   label: 'Boolean',   color: 'bg-purple-100 text-purple-700' },
  { value: 'date',      label: 'Date',      color: 'bg-amber-100 text-amber-700' },
  { value: 'timestamp', label: 'Timestamp', color: 'bg-orange-100 text-orange-700' },
]

// ── Mock data generator ───────────────────────────────────────────────────────

const FIRST_NAMES = ['Alice', 'Bob', 'Carol', 'David', 'Eve', 'Frank', 'Grace', 'Henry', 'Iris', 'Jack']
const LAST_NAMES  = ['Smith', 'Jones', 'Brown', 'Taylor', 'Wilson', 'Davies', 'Evans', 'Thomas', 'Roberts', 'Johnson']
const STATUSES    = ['ACTIVE', 'INACTIVE', 'PENDING', 'CLOSED', 'REVIEW']
const TITLES      = ['MR', 'MRS', 'MS', 'DR', 'PROF']
const PRODUCTS    = ['Current Account', 'Savings Account', 'ISA', 'Mortgage', 'Credit Card']

function generateCell(col: Column, rowIdx: number): string {
  const n = col.name.toLowerCase()
  const i = rowIdx + 1

  if (col.type === 'boolean') {
    return rowIdx % 3 === 0 ? 'false' : 'true'
  }
  if (col.type === 'date') {
    const d = new Date(2024, rowIdx % 12, (rowIdx % 28) + 1)
    return d.toISOString().slice(0, 10)
  }
  if (col.type === 'timestamp') {
    const d = new Date(2024, rowIdx % 12, (rowIdx % 28) + 1, rowIdx % 24, rowIdx % 60)
    return d.toISOString().replace('T', ' ').slice(0, 19)
  }
  if (col.type === 'integer') {
    if (n.includes('age') || n.includes('yr')) return String(20 + (i * 7) % 55)
    if (n.includes('count') || n.includes('qty') || n.includes('quantity')) return String(i * 3)
    if (n.includes('score') || n.includes('rank')) return String((i * 17) % 100)
    return String(1000 + i * 100)
  }
  if (col.type === 'decimal') {
    if (n.includes('amount') || n.includes('balance') || n.includes('total')) return (100.0 + i * 123.45).toFixed(2)
    if (n.includes('rate') || n.includes('percent') || n.includes('pct')) return ((i * 1.23) % 100).toFixed(4)
    return (i * 9.99).toFixed(2)
  }
  // string heuristics
  if (n === 'id' || n.endsWith('_id') || n.endsWith('_pk') || n.endsWith('id')) return `ID_${String(i).padStart(4, '0')}`
  if (n.includes('party') && n.includes('id')) return `P${String(i).padStart(6, '0')}`
  if (n.includes('account') && (n.includes('id') || n.includes('no') || n.includes('num'))) return `ACC${String(i * 100).padStart(8, '0')}`
  if (n.includes('first') && n.includes('name')) return FIRST_NAMES[rowIdx % FIRST_NAMES.length]
  if (n.includes('last') && n.includes('name')) return LAST_NAMES[rowIdx % LAST_NAMES.length]
  if (n === 'name' || n.endsWith('_name') || n.includes('full_name')) return `${FIRST_NAMES[rowIdx % FIRST_NAMES.length]} ${LAST_NAMES[rowIdx % LAST_NAMES.length]}`
  if (n.includes('email')) return `${FIRST_NAMES[rowIdx % FIRST_NAMES.length].toLowerCase()}@example.com`
  if (n.includes('phone') || n.includes('tel') || n.includes('mobile')) return `07${String(700000000 + i * 1111).slice(0, 9)}`
  if (n.includes('postcode') || n.includes('post_code') || n.includes('zip')) return `EC${i}A ${(i % 9) + 1}AB`
  if (n.includes('title') && !n.includes('job')) return TITLES[rowIdx % TITLES.length]
  if (n.includes('status')) return STATUSES[rowIdx % STATUSES.length]
  if (n.includes('product')) return PRODUCTS[rowIdx % PRODUCTS.length]
  if (n.includes('country') || n.includes('nation')) return ['GB', 'US', 'FR', 'DE', 'ES'][rowIdx % 5]
  if (n.includes('sort') && n.includes('code')) return `${String(20 + rowIdx % 80).padStart(2,'0')}-${String(rowIdx % 100).padStart(2,'0')}-${String(rowIdx % 100).padStart(2,'0')}`
  if (n.includes('nino') || n.includes('national_ins')) return `AB${String(100000 + i).slice(0, 6)}C`
  if (n.includes('description') || n.includes('notes') || n.includes('comment')) return `Sample ${col.name} ${i}`
  if (n.includes('flag') || n.includes('active') || n.includes('enabled')) return i % 2 === 0 ? 'N' : 'Y'
  return `value_${i}`
}

function generateRows(columns: Column[], count: number): Record<string, unknown>[] {
  return Array.from({ length: count }, (_, i) => {
    const row: Record<string, unknown> = {}
    for (const col of columns) {
      const raw = generateCell(col, i)
      if (col.type === 'integer')   row[col.name] = parseInt(raw)
      else if (col.type === 'decimal') row[col.name] = parseFloat(raw)
      else if (col.type === 'boolean') row[col.name] = raw === 'true'
      else                              row[col.name] = raw
    }
    return row
  })
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function parseTableToGrid(rows: string, columns: Column[]): string[][] {
  try {
    const parsed: Record<string, unknown>[] = JSON.parse(rows)
    return parsed.map(row => columns.map(col => {
      const v = row[col.name]
      return v === null || v === undefined ? '' : String(v)
    }))
  } catch {
    return []
  }
}

function gridToJson(columns: Column[], grid: string[][]): string {
  const rows = grid.map(row => {
    const obj: Record<string, unknown> = {}
    columns.forEach((col, ci) => {
      const raw = row[ci] ?? ''
      if (col.type === 'integer') obj[col.name] = raw === '' ? null : parseInt(raw) || 0
      else if (col.type === 'decimal') obj[col.name] = raw === '' ? null : parseFloat(raw) || 0
      else if (col.type === 'boolean') obj[col.name] = raw === 'true' || raw === '1' || raw === 'yes'
      else obj[col.name] = raw
    })
    return obj
  })
  return JSON.stringify(rows, null, 2)
}

function inferColumns(rows: string): Column[] {
  try {
    const parsed: Record<string, unknown>[] = JSON.parse(rows)
    if (!parsed.length) return []
    return Object.entries(parsed[0]).map(([name, val], i) => ({
      id: `col_${i}`,
      name,
      type: typeof val === 'number'
        ? (Number.isInteger(val) ? 'integer' : 'decimal')
        : typeof val === 'boolean'
          ? 'boolean'
          : 'string',
    }))
  } catch {
    return []
  }
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function MockTableEditor({ initial, onSave, onClose }: Props) {
  const uid = useId()

  // Alias
  const [alias, setAlias] = useState(initial?.alias ?? '')

  // Schema
  const [columns, setColumns] = useState<Column[]>(() => {
    if (initial?.rows) {
      const inferred = inferColumns(initial.rows)
      if (inferred.length) return inferred
    }
    return [
      { id: `${uid}_0`, name: 'id', type: 'integer' },
      { id: `${uid}_1`, name: 'name', type: 'string' },
      { id: `${uid}_2`, name: 'status', type: 'string' },
    ]
  })

  // Grid data — rows × columns
  const [grid, setGrid] = useState<string[][]>(() => {
    if (initial?.rows && columns.length) {
      const g = parseTableToGrid(initial.rows, columns)
      if (g.length) return g
    }
    return []
  })

  // Active tab
  const [activeTab, setActiveTab] = useState<'visual' | 'json'>('visual')
  const [jsonText, setJsonText] = useState(() => initial?.rows ?? '[]')
  const [jsonError, setJsonError] = useState('')

  // ── Column ops ────────────────────────────────────────────────────────────

  const addColumn = () => {
    const newCol: Column = { id: `${uid}_${Date.now()}`, name: `col_${columns.length + 1}`, type: 'string' }
    const updatedCols = [...columns, newCol]
    setColumns(updatedCols)
    setGrid(g => g.map(row => [...row, '']))
  }

  const removeColumn = (id: string) => {
    const idx = columns.findIndex(c => c.id === id)
    if (idx === -1) return
    setColumns(cols => cols.filter(c => c.id !== id))
    setGrid(g => g.map(row => row.filter((_, ci) => ci !== idx)))
  }

  const updateColumn = (id: string, patch: Partial<Column>) => {
    setColumns(cols => cols.map(c => c.id === id ? { ...c, ...patch } : c))
  }

  // ── Row ops ───────────────────────────────────────────────────────────────

  const addRow = () => {
    setGrid(g => [...g, columns.map(() => '')])
  }

  const removeRow = (ri: number) => {
    setGrid(g => g.filter((_, i) => i !== ri))
  }

  const updateCell = (ri: number, ci: number, val: string) => {
    setGrid(g => {
      const next = g.map(r => [...r])
      next[ri][ci] = val
      return next
    })
  }

  const generateSampleRows = (count = 5) => {
    const generated = generateRows(columns, count)
    setGrid(generated.map(row => columns.map(col => {
      const v = row[col.name]
      return v === null || v === undefined ? '' : String(v)
    })))
  }

  // ── Tab switching ─────────────────────────────────────────────────────────

  const switchToJson = () => {
    setJsonText(gridToJson(columns, grid))
    setJsonError('')
    setActiveTab('json')
  }

  const switchToVisual = () => {
    try {
      const parsed = JSON.parse(jsonText)
      if (!Array.isArray(parsed)) throw new Error('Expected a JSON array')
      const inferred = inferColumns(jsonText)
      if (inferred.length) {
        setColumns(inferred)
        setGrid(parseTableToGrid(jsonText, inferred))
      }
      setJsonError('')
      setActiveTab('visual')
    } catch (e) {
      setJsonError((e as Error).message)
    }
  }

  // ── Save ──────────────────────────────────────────────────────────────────

  const handleSave = () => {
    if (!alias.trim()) return
    const rowsJson = activeTab === 'json' ? jsonText : gridToJson(columns, grid)
    onSave({ alias: alias.trim(), rows: rowsJson })
  }

  const typeInfo = (type: ColumnType) => COLUMN_TYPES.find(t => t.value === type)!

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-lbg-border flex flex-col w-full max-w-5xl h-[90vh]">

        {/* Header */}
        <div className="flex items-center gap-4 px-6 py-4 border-b border-lbg-border shrink-0">
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-lbg-text-light uppercase tracking-wider mb-1">Table Alias <span className="text-red-500">*</span></p>
            <input
              className="w-full max-w-md font-mono text-sm px-3 py-1.5 rounded-lg border border-lbg-border focus:border-lbg-teal focus:ring-2 focus:ring-lbg-teal/20 outline-none text-lbg-text"
              placeholder="source_name__table_name"
              value={alias}
              onChange={e => setAlias(e.target.value)}
            />
            <p className="text-[11px] text-lbg-text-muted mt-1">
              Matches <code className="font-mono bg-lbg-green/10 text-lbg-green px-1 rounded">{'{{ source(\'source_name\', \'table_name\') }}'}</code>
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-lbg-body-bg text-lbg-text-muted hover:text-lbg-text transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab bar */}
        <div className="flex gap-1 px-6 pt-3 pb-0 border-b border-lbg-border shrink-0">
          {(['visual', 'json'] as const).map(tab => (
            <button
              key={tab}
              className={`px-4 py-2 text-sm font-medium rounded-t-lg border-b-2 transition-all ${
                activeTab === tab
                  ? 'border-lbg-teal text-lbg-teal bg-lbg-teal/5'
                  : 'border-transparent text-lbg-text-light hover:text-lbg-text'
              }`}
              onClick={() => tab === 'json' ? switchToJson() : switchToVisual()}
            >
              {tab === 'visual' ? '📊 Visual Editor' : '{ } JSON'}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-hidden flex flex-col">

          {activeTab === 'visual' && (
            <div className="flex flex-1 overflow-hidden">

              {/* Left: Schema */}
              <div className="w-64 shrink-0 border-r border-lbg-border flex flex-col overflow-hidden bg-lbg-surface-alt">
                <div className="flex items-center justify-between px-4 py-3 border-b border-lbg-border">
                  <p className="text-xs font-bold text-lbg-text uppercase tracking-wider">Columns</p>
                  <button
                    className="flex items-center gap-1 text-xs text-lbg-green hover:text-lbg-green-dark font-medium transition-colors"
                    onClick={addColumn}
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                  {columns.map((col, ci) => (
                    <div key={col.id} className="bg-white rounded-lg border border-lbg-border p-2 shadow-card">
                      <div className="flex items-center gap-1 mb-1.5">
                        <input
                          className="flex-1 min-w-0 font-mono text-xs px-2 py-1 rounded border border-lbg-border focus:border-lbg-green outline-none text-lbg-text"
                          value={col.name}
                          onChange={e => updateColumn(col.id, { name: e.target.value })}
                          placeholder={`col_${ci + 1}`}
                        />
                        <button
                          className="text-lbg-text-muted hover:text-red-500 transition-colors shrink-0"
                          onClick={() => removeColumn(col.id)}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                      <select
                        className={`w-full text-xs px-2 py-1 rounded border border-lbg-border focus:border-lbg-teal outline-none font-medium ${typeInfo(col.type).color}`}
                        value={col.type}
                        onChange={e => updateColumn(col.id, { type: e.target.value as ColumnType })}
                      >
                        {COLUMN_TYPES.map(t => (
                          <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                  {columns.length === 0 && (
                    <p className="text-xs text-lbg-text-muted italic p-2">No columns. Click Add.</p>
                  )}
                </div>
              </div>

              {/* Right: Data grid */}
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-lbg-border bg-white shrink-0">
                  <p className="text-xs font-bold text-lbg-text uppercase tracking-wider">
                    Rows <span className="text-lbg-text-light font-normal">({grid.length})</span>
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-lbg-purple/10 text-lbg-purple border border-lbg-purple/20 rounded-lg hover:bg-lbg-purple/20 font-medium transition-colors"
                      onClick={() => generateSampleRows(5)}
                      title="Auto-generate 5 rows based on column names and types"
                    >
                      <Wand2 className="w-3.5 h-3.5" /> Generate 5 rows
                    </button>
                    <button
                      className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-lbg-green/10 text-lbg-green border border-lbg-green/20 rounded-lg hover:bg-lbg-green/20 font-medium transition-colors"
                      onClick={addRow}
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Row
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-auto">
                  {columns.length === 0 ? (
                    <div className="flex items-center justify-center h-full text-lbg-text-muted text-sm">
                      Define columns first, then add rows.
                    </div>
                  ) : (
                    <table className="w-full text-xs border-collapse">
                      <thead className="sticky top-0 z-10">
                        <tr className="bg-lbg-surface-alt">
                          <th className="w-8 px-2 py-2 text-left text-lbg-text-muted font-medium border-b border-lbg-border">#</th>
                          {columns.map(col => (
                            <th key={col.id} className="px-3 py-2 text-left border-b border-lbg-border min-w-[120px]">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono font-semibold text-lbg-text">{col.name}</span>
                                <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${typeInfo(col.type).color}`}>
                                  {typeInfo(col.type).label}
                                </span>
                              </div>
                            </th>
                          ))}
                          <th className="w-8 border-b border-lbg-border" />
                        </tr>
                      </thead>
                      <tbody>
                        {grid.length === 0 ? (
                          <tr>
                            <td colSpan={columns.length + 2} className="text-center py-12 text-lbg-text-muted italic">
                              No rows yet — click "Add Row" or "Generate 5 rows"
                            </td>
                          </tr>
                        ) : grid.map((row, ri) => (
                          <tr key={ri} className="hover:bg-lbg-surface-alt/50 group">
                            <td className="px-2 py-1 text-lbg-text-muted text-center">{ri + 1}</td>
                            {columns.map((col, ci) => (
                              <td key={col.id} className="px-1 py-1 border-b border-lbg-border/40">
                                <input
                                  className={`w-full px-2 py-1 rounded border text-lbg-text outline-none font-mono text-xs ${
                                    col.type === 'boolean'
                                      ? 'border-purple-200 focus:border-purple-400 bg-purple-50/30'
                                      : 'border-transparent focus:border-lbg-teal bg-transparent focus:bg-white'
                                  }`}
                                  value={row[ci] ?? ''}
                                  onChange={e => updateCell(ri, ci, e.target.value)}
                                  placeholder={col.type === 'boolean' ? 'true/false' : ''}
                                />
                              </td>
                            ))}
                            <td className="px-1 py-1 border-b border-lbg-border/40">
                              <button
                                className="opacity-0 group-hover:opacity-100 text-lbg-text-muted hover:text-red-500 transition-all"
                                onClick={() => removeRow(ri)}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'json' && (
            <div className="flex-1 flex flex-col p-4 gap-2">
              {jsonError && (
                <div className="px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                  {jsonError} — fix the JSON then click "Visual Editor" to switch back.
                </div>
              )}
              <textarea
                className="flex-1 font-mono text-xs p-4 rounded-xl border border-lbg-border focus:border-lbg-teal focus:ring-2 focus:ring-lbg-teal/20 outline-none resize-none text-lbg-text bg-lbg-surface-alt"
                value={jsonText}
                onChange={e => setJsonText(e.target.value)}
                placeholder='[{"id": 1, "name": "Alice"}]'
                spellCheck={false}
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-lbg-border bg-lbg-surface-alt shrink-0 rounded-b-2xl">
          <p className="text-xs text-lbg-text-muted">
            {activeTab === 'visual'
              ? `${columns.length} column${columns.length !== 1 ? 's' : ''} · ${grid.length} row${grid.length !== 1 ? 's' : ''}`
              : 'Edit JSON directly'}
          </p>
          <div className="flex gap-3">
            <button
              className="px-4 py-2 bg-lbg-body-bg text-lbg-text rounded-lg hover:bg-lbg-border/50 border border-lbg-border font-medium transition-all"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              className="flex items-center gap-2 px-4 py-2 bg-lbg-green text-white rounded-lg hover:bg-lbg-green-dark font-semibold shadow-sm transition-all hover:shadow-md disabled:opacity-50"
              disabled={!alias.trim()}
              onClick={handleSave}
            >
              <Save className="w-4 h-4" /> Save Table
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
