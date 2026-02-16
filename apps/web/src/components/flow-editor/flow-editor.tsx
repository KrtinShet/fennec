"use client";

import { useCallback, useRef, useState, useEffect } from "react";
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  BackgroundVariant,
  useNodesState,
  useEdgesState,
  addEdge,
  type Connection,
  type Node,
  type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Save, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TriggerNode } from "./trigger-node";
import { ActionNode } from "./action-node";
import { ConditionNode } from "./condition-node";
import { FlowEditorToolbar } from "./flow-editor-toolbar";
import { useGetFlow, useUpdateFlow } from "@/api/flow";

const nodeTypes = {
  trigger: TriggerNode,
  action: ActionNode,
  condition: ConditionNode,
};

interface FlowEditorProps {
  flowId: string;
  projectId: string;
}

export function FlowEditor({ flowId, projectId }: FlowEditorProps) {
  const { flow, flowLoading } = useGetFlow(flowId, projectId);

  if (flowLoading || !flow) {
    return (
      <div className="flex h-full items-center justify-center">
        <span className="text-muted-foreground text-xs">
          Loading flow editor...
        </span>
      </div>
    );
  }

  return (
    <FlowEditorInner
      key={flow.id}
      flowId={flowId}
      projectId={projectId}
      flow={flow}
    />
  );
}

interface FlowData {
  id: string;
  name: string;
  description?: string | null;
  config?: unknown;
}

function FlowEditorInner({
  flowId,
  projectId,
  flow,
}: {
  flowId: string;
  projectId: string;
  flow: FlowData;
}) {
  const updateFlow = useUpdateFlow(projectId);

  const config = flow.config as {
    nodes?: Node[];
    edges?: Edge[];
  } | null;

  const initialMaxId = (config?.nodes ?? []).reduce((max, n) => {
    const num = parseInt(n.id.replace(/\D/g, ""), 10);
    return isNaN(num) ? max : Math.max(max, num);
  }, 0);

  const [nodes, setNodes, onNodesChange] = useNodesState(config?.nodes ?? []);
  const [edges, setEdges, onEdgesChange] = useEdgesState(config?.edges ?? []);
  const [flowName, setFlowName] = useState(flow.name);
  const [flowDescription, setFlowDescription] = useState(
    flow.description ?? "",
  );
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">(
    "idle",
  );

  const nodeIdCounter = useRef(initialMaxId + 1);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleSave = useCallback(async () => {
    if (!flowId) return;

    setSaveStatus("saving");
    try {
      await updateFlow.mutateAsync({
        id: flowId,
        updates: {
          name: flowName,
          description: flowDescription,
          config: {
            nodes,
            edges,
            version: 1,
          },
        } as Record<string, unknown>,
      });
      setHasUnsavedChanges(false);
      setSaveStatus("saved");
      setTimeout(() => setSaveStatus("idle"), 2000);
    } catch {
      setSaveStatus("idle");
    }
  }, [flowId, flowName, flowDescription, nodes, edges, updateFlow]);

  // Auto-save with debounce
  useEffect(() => {
    if (!hasUnsavedChanges) return;

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = setTimeout(() => {
      handleSave();
    }, 2000);

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, [nodes, edges, hasUnsavedChanges, handleSave]);

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((eds) => addEdge(connection, eds));
      setHasUnsavedChanges(true);
    },
    [setEdges],
  );

  const handleNodesChange: typeof onNodesChange = useCallback(
    (changes) => {
      onNodesChange(changes);
      setHasUnsavedChanges(true);
    },
    [onNodesChange],
  );

  const handleEdgesChange: typeof onEdgesChange = useCallback(
    (changes) => {
      onEdgesChange(changes);
      setHasUnsavedChanges(true);
    },
    [onEdgesChange],
  );

  function handleAddNode(type: string, nodeData: Record<string, unknown>) {
    const id = `node-${nodeIdCounter.current++}`;
    const newNode: Node = {
      id,
      type,
      position: {
        x: 250 + Math.random() * 100,
        y: 100 + nodes.length * 120,
      },
      data: nodeData,
    };
    setNodes((nds) => [...nds, newNode]);
    setHasUnsavedChanges(true);
  }

  return (
    <div className="relative h-full w-full">
      {/* Header toolbar */}
      <div className="absolute top-0 left-0 right-0 z-10 flex items-center gap-3 border-b border-border/50 bg-card/95 backdrop-blur-sm px-4 py-2">
        <Input
          value={flowName}
          onChange={(e) => {
            setFlowName(e.target.value);
            setHasUnsavedChanges(true);
          }}
          className="h-7 w-48 text-xs font-medium border-none bg-transparent px-1"
          placeholder="Flow name"
        />
        <Input
          value={flowDescription}
          onChange={(e) => {
            setFlowDescription(e.target.value);
            setHasUnsavedChanges(true);
          }}
          className="h-7 flex-1 text-xs text-muted-foreground border-none bg-transparent px-1"
          placeholder="Description"
        />
        <div className="flex items-center gap-2">
          {hasUnsavedChanges && (
            <span className="text-muted-foreground text-[10px]">
              Unsaved changes
            </span>
          )}
          {saveStatus === "saved" && (
            <span className="flex items-center gap-1 text-green-500 text-[10px]">
              <Check className="h-3 w-3" />
              Saved
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            onClick={handleSave}
            disabled={!hasUnsavedChanges || saveStatus === "saving"}
          >
            <Save className="mr-1 h-3.5 w-3.5" />
            {saveStatus === "saving" ? "Saving..." : "Save"}
          </Button>
        </div>
      </div>

      {/* Canvas */}
      <div className="h-full pt-10">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={handleNodesChange}
          onEdgesChange={handleEdgesChange}
          onConnect={onConnect}
          nodeTypes={nodeTypes}
          fitView
          deleteKeyCode={["Backspace", "Delete"]}
          className="bg-background"
          defaultEdgeOptions={{
            type: "smoothstep",
            style: {
              stroke: "hsl(var(--muted-foreground))",
              strokeWidth: 1.5,
            },
          }}
        >
          <Controls
            className="!border-border/50 !bg-card/95 !shadow-sm [&>button]:!border-border/50 [&>button]:!bg-card [&>button]:!fill-foreground"
            position="bottom-right"
          />
          <MiniMap
            className="!border-border/50 !bg-card/80"
            nodeColor="hsl(var(--muted-foreground))"
            maskColor="hsl(var(--background) / 0.7)"
            position="bottom-right"
            style={{ marginBottom: 50 }}
          />
          <Background
            variant={BackgroundVariant.Dots}
            gap={20}
            size={1}
            color="hsl(var(--muted-foreground) / 0.15)"
          />
        </ReactFlow>

        {/* Node palette */}
        <FlowEditorToolbar onAddNode={handleAddNode} />
      </div>
    </div>
  );
}
