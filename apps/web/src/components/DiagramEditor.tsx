import { useCallback, useEffect, useRef, useState } from "react";
import { MermaidRenderer } from "./MermaidRenderer.js";
import { Button } from "./ui/index.js";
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
      <div className="flex items-center gap-3 border-b border-charcoal-50/20 px-4 py-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Diagram title..."
          className="flex-1 bg-transparent text-sm text-cream-200 placeholder:text-cream-500/40 outline-none"
        />
        <select
          value={type}
          onChange={(e) => handleTypeChange(e.target.value as DiagramType)}
          className="rounded-lg border border-charcoal-50/30 bg-charcoal-200 px-2.5 py-1 text-xs text-cream-300"
        >
          <option value="flowchart">Flowchart</option>
          <option value="sequence">Sequence</option>
          <option value="classDiagram">Class</option>
          <option value="erDiagram">ER Diagram</option>
          <option value="architecture">Architecture</option>
        </select>
        {onSave && (
          <Button
            variant="primary"
            size="sm"
            onClick={handleSave}
            disabled={saving || !content.trim()}
          >
            {saving ? "Saving..." : "Save"}
          </Button>
        )}
      </div>

      {/* Split pane: editor + preview */}
      <div className="flex flex-1 overflow-hidden">
        {/* Editor */}
        <div className="flex w-1/2 flex-col border-r border-charcoal-50/20">
          <div className="px-3 py-1.5 text-[10px] font-medium uppercase tracking-wider text-cream-500">
            Mermaid Source
          </div>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            spellCheck={false}
            className="flex-1 resize-none bg-charcoal-500 px-3 py-2 font-mono text-sm text-cream-300 outline-none"
            placeholder="Enter mermaid syntax..."
          />
        </div>

        {/* Preview */}
        <div className="flex w-1/2 flex-col">
          <div className="px-3 py-1.5 text-[10px] font-medium uppercase tracking-wider text-cream-500">
            Preview
          </div>
          <MermaidRenderer content={preview} className="flex-1 bg-charcoal-500" />
        </div>
      </div>
    </div>
  );
}
