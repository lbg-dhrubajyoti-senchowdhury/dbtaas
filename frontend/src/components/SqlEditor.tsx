import Editor from '@monaco-editor/react'

interface SqlEditorProps {
  value: string
  onChange: (value: string) => void
}

export default function SqlEditor({ value, onChange }: SqlEditorProps) {
  return (
    <Editor
      height="100%"
      defaultLanguage="sql"
      theme="vs-dark"
      value={value}
      onChange={(v) => onChange(v || '')}
      options={{
        minimap: { enabled: false },
        fontSize: 14,
        lineNumbers: 'on',
        wordWrap: 'on',
        scrollBeyondLastLine: false,
        automaticLayout: true,
        tabSize: 2,
        padding: { top: 12 },
        suggestOnTriggerCharacters: true,
      }}
    />
  )
}
