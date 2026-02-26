import { useCallback, useEffect, useRef, useState } from "react";
import { MermaidRenderer } from "./MermaidRenderer.js";
import type { DiagramType } from "../lib/types.js";

const TEMPLATES: Record<DiagramType, string> = {
  flowchart: `flowchart TD
    A[Start] --> B{Decision}
    B -->|Yes| C[Action]
    B -->|No| D[End]
    C --> D`,
  sequence: `sequenceDiagram
    participant U as User
    participant S as Server
    participant D as Database
    U->>S: Request
    S->>D: Query
    D-->>S: Result
    S-->>U: Response`,
  classDiagram: `classDiagram
    class Animal {
        +String name
        +int age
        +makeSound() void
    }
    class Dog {
        +fetch() void
    }
    Animal <|-- Dog`,
  erDiagram: `erDiagram
    PROJECT ||--o{ TASK : contains
    TASK ||--o{ TASK_RUN : has
    PROJECT {
        string id PK
        string name
    }
    TASK {
        string id PK
        string title
        string status
    }`,
  architecture: `flowchart LR
    subgraph Daemon
        Brain --> Worker
        Worker --> Executor
    end
    subgraph Storage
        DB[(Database)]
    end
    Brain --> DB
    Worker --> DB`,
};

interface DiagramEditorProps {
  initialContent?: string;
  initialTitle?: string;
  initialType?: DiagramType;
  onSave?: (data: { title: string; type: DiagramType; content: string }) => void;
  saving?: boolean;
}

export function DiagramEditor({
  initialContent = "",
  initialTitle = "",
  initialType = "flowchart",
  onSave,
  saving = false,
}: DiagramEditorProps) {
  const [title, setTitle] = useState(initialTitle);
  const [type, setType] = useState<DiagramType>(initialType);
  const [content, setContent] = useState(initialContent || TEMPLATES[initialType] || "");
  const [preview, setPreview] = useState(content);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounce preview updates
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setPreview(content);
    }, 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [content]);

  const handleTypeChange = useCallback(
    (newType: DiagramType) => {
      setType(newType);
      // Only apply template if content is empty or matches a template
      const isTemplate = Object.values(TEMPLATES).some(
        (t) => t.trim() === content.trim(),
      );
      if (!content.trim() || isTemplate) {
        setContent(TEMPLATES[newType] || "");
      }
    },
    [content],
  );

  const handleSave = useCallback(() => {
    onSave?.({ title: title || "Untitled Diagram", type, content });
  }, [onSave, title, type, content]);

  return (
    <div className="flex h-full flex-col">
      {/* Toolbar */}
      <div className="flex items-center gap-3 border-b border-zinc-800 px-4 py-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Diagram title..."
          className="flex-1 bg-transparent text-sm text-zinc-200 placeholder-zinc-600 outline-none"
        />
        <select
          value={type}
          onChange={(e) => handleTypeChange(e.target.value as DiagramType)}
          className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-300"
        >
          <option value="flowchart">Flowchart</option>
          <option value="sequence">Sequence</option>
          <option value="classDiagram">Class</option>
          <option value="erDiagram">ER Diagram</option>
          <option value="architecture">Architecture</option>
        </select>
        {onSave && (
          <button
            onClick={handleSave}
            disabled={saving || !content.trim()}
            className="rounded bg-amber-600 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-amber-500 disabled:opacity-40"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        )}
      </div>

      {/* Split pane: editor + preview */}
      <div className="flex flex-1 overflow-hidden">
        {/* Editor */}
        <div className="flex w-1/2 flex-col border-r border-zinc-800">
          <div className="px-3 py-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
            Mermaid Source
          </div>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            spellCheck={false}
            className="flex-1 resize-none bg-zinc-950 px-3 py-2 font-mono text-sm text-zinc-300 outline-none"
            placeholder="Enter mermaid syntax..."
          />
        </div>

        {/* Preview */}
        <div className="flex w-1/2 flex-col">
          <div className="px-3 py-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
            Preview
          </div>
          <MermaidRenderer content={preview} className="flex-1 bg-zinc-950" />
        </div>
      </div>
    </div>
  );
}
