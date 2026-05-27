import { useState } from 'react'
import { ChevronDown, ChevronRight, FileCode, FileText, File, FolderOpen, Folder } from 'lucide-react'
import { type FileNode } from '../api/client'

interface FileTreeProps {
  nodes: FileNode[]
  onFileClick: (node: FileNode) => void
  selectedPath?: string
}

function getFileIcon(node: FileNode) {
  if (node.type === 'directory') return null
  switch (node.language) {
    case 'sql': return <FileCode className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
    case 'yaml': return <FileText className="w-3.5 h-3.5 text-amber-300 shrink-0" />
    case 'markdown': return <FileText className="w-3.5 h-3.5 text-blue-300 shrink-0" />
    default: return <File className="w-3.5 h-3.5 text-white/50 shrink-0" />
  }
}

function TreeNode({
  node,
  depth,
  onFileClick,
  selectedPath,
}: {
  node: FileNode
  depth: number
  onFileClick: (node: FileNode) => void
  selectedPath?: string
}) {
  const [open, setOpen] = useState(depth < 1)

  const indent = depth * 12

  if (node.type === 'directory') {
    return (
      <div>
        <button
          className="flex items-center gap-1.5 w-full px-2 py-1 hover:bg-white/10 rounded-md text-xs text-white/90 font-medium transition-colors"
          style={{ paddingLeft: `${8 + indent}px` }}
          onClick={() => setOpen(!open)}
        >
          {open
            ? <FolderOpen className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            : <Folder className="w-3.5 h-3.5 text-amber-300/70 shrink-0" />
          }
          <span className="truncate">{node.name}</span>
          <span className="ml-auto">
            {open ? <ChevronDown className="w-3 h-3 text-white/40" /> : <ChevronRight className="w-3 h-3 text-white/40" />}
          </span>
        </button>
        {open && node.children && node.children.length > 0 && (
          <div>
            {node.children.map((child) => (
              <TreeNode
                key={child.path}
                node={child}
                depth={depth + 1}
                onFileClick={onFileClick}
                selectedPath={selectedPath}
              />
            ))}
          </div>
        )}
        {open && node.children?.length === 0 && (
          <p
            className="text-xs text-white/30 italic px-2 py-1"
            style={{ paddingLeft: `${20 + indent}px` }}
          >
            empty
          </p>
        )}
      </div>
    )
  }

  const isSelected = selectedPath === node.path

  return (
    <button
      className={`flex items-center gap-1.5 w-full px-2 py-1 rounded-md text-xs transition-colors ${
        isSelected
          ? 'bg-white/20 text-white font-medium'
          : 'text-white/75 hover:bg-white/10 hover:text-white'
      }`}
      style={{ paddingLeft: `${8 + indent}px` }}
      onClick={() => onFileClick(node)}
      title={node.path}
    >
      {getFileIcon(node)}
      <span className="truncate">{node.name}</span>
    </button>
  )
}

export default function FileTree({ nodes, onFileClick, selectedPath }: FileTreeProps) {
  if (nodes.length === 0) {
    return (
      <p className="text-xs text-white/40 italic px-3 py-2">No files found in this project.</p>
    )
  }

  return (
    <div className="py-1">
      {nodes.map((node) => (
        <TreeNode
          key={node.path}
          node={node}
          depth={0}
          onFileClick={onFileClick}
          selectedPath={selectedPath}
        />
      ))}
    </div>
  )
}
