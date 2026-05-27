import { useState } from 'react'
import { type ExecutionResult } from '../api/client'

interface ResultsPanelProps {
  result: ExecutionResult | null
  isLoading: boolean
}

type Tab = 'results' | 'compiled' | 'duckdb'

export default function ResultsPanel({ result, isLoading }: ResultsPanelProps) {
  const [activeTab, setActiveTab] = useState<Tab>('results')

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center bg-white">
        <div className="flex items-center gap-3">
          <div className="animate-spin rounded-full h-6 w-6 border-[3px] border-lbg-green/20 border-t-lbg-green" />
          <span className="text-lbg-text font-medium">Executing query...</span>
        </div>
      </div>
    )
  }

  if (!result) {
    return (
      <div className="h-full flex items-center justify-center bg-gradient-to-b from-white to-lbg-surface-alt">
        <div className="text-center px-8">
          <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-lbg-green/10 flex items-center justify-center">
            <svg className="w-7 h-7 text-lbg-green" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </div>
          <p className="text-base font-semibold text-lbg-text">No results yet</p>
          <p className="text-sm mt-2 text-lbg-text-light max-w-sm">
            Click <span className="font-semibold text-lbg-text">Compile</span> to preview SQL ·
            <span className="font-semibold text-lbg-teal"> Run Local</span> to execute via DuckDB ·
            <span className="font-semibold text-lbg-green"> Run BQ</span> for BigQuery
          </p>
        </div>
      </div>
    )
  }

  const tabs: { id: Tab; label: string; show: boolean }[] = [
    { id: 'results', label: `Results${result.row_count != null ? ` (${result.row_count})` : ''}`, show: true },
    { id: 'compiled', label: 'Compiled SQL', show: !!result.compiled_sql },
    { id: 'duckdb', label: 'DuckDB SQL', show: !!result.duckdb_sql },
  ]

  return (
    <div className="h-full flex flex-col bg-white overflow-hidden">
      {/* Tab bar + status */}
      <div className="flex items-center bg-lbg-surface-alt border-b border-lbg-border shrink-0">
        <div className="flex">
          {tabs.filter(t => t.show).map(tab => (
            <button
              key={tab.id}
              className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
                activeTab === tab.id
                  ? 'border-lbg-green text-lbg-green bg-white'
                  : 'border-transparent text-lbg-text-light hover:text-lbg-text hover:bg-white/50'
              }`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4 ml-auto px-4 text-xs">
          <span className={`font-semibold ${result.success ? 'text-lbg-green' : 'text-red-600'}`}>
            {result.success ? '✓ Success' : '✗ Error'}
          </span>
          {result.execution_time_ms != null && (
            <span className="text-lbg-text-light bg-lbg-body-bg px-2 py-0.5 rounded-full">{result.execution_time_ms.toFixed(0)}ms</span>
          )}
          {result.compile_time_ms != null && result.duckdb_sql && (
            <span className="text-lbg-text-light bg-lbg-body-bg px-2 py-0.5 rounded-full">{result.compile_time_ms.toFixed(0)}ms compile</span>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4">
        {result.error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-4">
            <pre className="text-red-700 text-sm whitespace-pre-wrap font-mono">{result.error}</pre>
          </div>
        )}

        {/* Results tab */}
        {activeTab === 'results' && (
          <>
            {result.rows && result.rows.length > 0 ? (
              <div className="overflow-auto rounded-xl border border-lbg-border shadow-card">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-lbg-surface-alt">
                      {Object.keys(result.rows[0]).map(col => (
                        <th key={col} className="px-4 py-2.5 text-left text-lbg-text font-semibold border-b border-lbg-border whitespace-nowrap text-xs uppercase tracking-wider">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.map((row, i) => (
                      <tr key={i} className="hover:bg-lbg-surface-alt/50 transition-colors">
                        {Object.values(row).map((val, j) => (
                          <td key={j} className="px-4 py-2 text-lbg-text border-b border-lbg-border/50 whitespace-nowrap max-w-xs truncate">
                            {val === null ? <span className="text-lbg-text-muted italic">NULL</span> : String(val)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : result.success && !result.error ? (
              <p className="text-lbg-text-light italic text-sm">
                {result.duckdb_sql ? 'Query executed — no rows returned' : 'Compiled successfully — click "Run Local" to execute'}
              </p>
            ) : null}
          </>
        )}

        {/* Compiled SQL tab */}
        {activeTab === 'compiled' && result.compiled_sql && (
          <div>
            <p className="text-xs font-medium text-lbg-text-light mb-2">Jinja rendered → BigQuery SQL</p>
            <pre className="bg-slate-900 rounded-xl p-4 text-sm text-slate-200 overflow-auto font-mono whitespace-pre-wrap shadow-inner border border-slate-700">
              {result.compiled_sql}
            </pre>
          </div>
        )}

        {/* DuckDB SQL tab */}
        {activeTab === 'duckdb' && result.duckdb_sql && (
          <div>
            <p className="text-xs font-medium text-lbg-text-light mb-2">BigQuery SQL transpiled → DuckDB SQL</p>
            <pre className="bg-slate-900 rounded-xl p-4 text-sm text-emerald-300 overflow-auto font-mono whitespace-pre-wrap shadow-inner border border-slate-700">
              {result.duckdb_sql}
            </pre>
          </div>
        )}
      </div>
    </div>
  )
}
