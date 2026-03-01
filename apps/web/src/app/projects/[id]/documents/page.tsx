"use client";

import { use, useState, useCallback } from "react";
import { useDocuments, useCreateDocument, useUpdateDocument, useDeleteDocument, useDocumentVersions } from "@/hooks/use-documents";
import { Card, EmptyState } from "@/components/ui";
import { relativeTime } from "@/lib/format";
import { DocumentTree } from "@/components/views/documents/document-tree";
import { MarkdownEditor } from "@/components/views/documents/markdown-editor";
import { DocumentHeader } from "@/components/views/documents/document-header";
import { VersionHistory } from "@/components/views/documents/version-history";
import type { FennecDocument, DocumentVersion } from "@/lib/types";

export default function DocumentsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: projectId } = use(params);
  const { data: documents, isLoading } = useDocuments(projectId);
  const createDoc = useCreateDocument();
  const updateDoc = useUpdateDocument();
  const deleteDoc = useDeleteDocument();

  const [selectedDoc, setSelectedDoc] = useState<FennecDocument | null>(null);
  const [editContent, setEditContent] = useState<string>("");
  const [editTitle, setEditTitle] = useState<string>("");
  const [showVersions, setShowVersions] = useState(false);
  const [viewingVersion, setViewingVersion] = useState<DocumentVersion | null>(null);

  const { data: versions } = useDocumentVersions(selectedDoc?.id ?? "");

  const docList = documents ?? [];

  const hasChanges = selectedDoc
    ? editContent !== selectedDoc.content || editTitle !== selectedDoc.title
    : false;

  const handleSelect = useCallback((doc: FennecDocument) => {
    setSelectedDoc(doc);
    setEditContent(doc.content);
    setEditTitle(doc.title);
    setShowVersions(false);
    setViewingVersion(null);
  }, []);

  const handleNew = useCallback((type: string) => {
    createDoc.mutate(
      { projectId, title: "Untitled", type },
      {
        onSuccess: (doc) => handleSelect(doc),
      },
    );
  }, [projectId, createDoc, handleSelect]);

  const handleSave = useCallback(() => {
    if (!selectedDoc) return;
    const data: { title?: string; content?: string } = {};
    if (editTitle !== selectedDoc.title) data.title = editTitle;
    if (editContent !== selectedDoc.content) data.content = editContent;
    updateDoc.mutate(
      { id: selectedDoc.id, data },
      {
        onSuccess: (doc) => {
          setSelectedDoc(doc);
        },
      },
    );
  }, [selectedDoc, editTitle, editContent, updateDoc]);

  const handleDelete = useCallback(() => {
    if (!selectedDoc) return;
    deleteDoc.mutate(selectedDoc.id, {
      onSuccess: () => {
        setSelectedDoc(null);
        setEditContent("");
        setEditTitle("");
      },
    });
  }, [selectedDoc, deleteDoc]);

  const handleTitleChange = useCallback((title: string) => {
    setEditTitle(title);
  }, []);

  const handleVersionSelect = useCallback((version: DocumentVersion) => {
    setViewingVersion(version);
    setEditContent(version.content);
  }, []);

  // Update local state when documents refetch and selectedDoc changes
  const currentDoc = selectedDoc ? docList.find((d) => d.id === selectedDoc.id) ?? selectedDoc : null;
  if (currentDoc && currentDoc !== selectedDoc && currentDoc.version !== selectedDoc?.version) {
    // Doc was updated externally — sync
    setSelectedDoc(currentDoc);
    if (!hasChanges) {
      setEditContent(currentDoc.content);
      setEditTitle(currentDoc.title);
    }
  }

  return (
    <div className="flex h-full">
      {/* Sidebar */}
      <div className="w-64 shrink-0 border-r border-border-default bg-bg-surface/50">
        {isLoading ? (
          <div className="space-y-2 p-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="h-8 animate-shimmer">{" "}</Card>
            ))}
          </div>
        ) : (
          <DocumentTree
            documents={docList}
            selectedId={selectedDoc?.id ?? null}
            onSelect={handleSelect}
            onNew={handleNew}
          />
        )}
      </div>

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {selectedDoc ? (
          <>
            <DocumentHeader
              document={{ ...selectedDoc, title: editTitle }}
              hasChanges={hasChanges}
              onSave={handleSave}
              onDelete={handleDelete}
              onTitleChange={handleTitleChange}
              onVersionsOpen={() => setShowVersions(!showVersions)}
              saving={updateDoc.isPending}
            />

            {viewingVersion && (
              <div className="flex items-center justify-between bg-fennec-red-900/20 border-b border-fennec-red-700/30 px-4 py-1.5">
                <span className="text-xs text-fennec-red-300">
                  Viewing version {viewingVersion.version} ({relativeTime(viewingVersion.createdAt)})
                </span>
                <button
                  onClick={() => {
                    setViewingVersion(null);
                    setEditContent(selectedDoc.content);
                  }}
                  className="text-xs text-fennec-red-300 hover:text-fennec-red-200 underline"
                >
                  Back to current
                </button>
              </div>
            )}

            <div className="flex flex-1 overflow-hidden">
              {/* Editor area */}
              <div className="flex-1 overflow-hidden">
                {selectedDoc.type === "mermaid" ? (
                  <div className="flex h-full flex-col">
                    <textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      readOnly={!!viewingVersion}
                      className="h-full w-full resize-none bg-transparent p-4 font-mono text-sm text-text-secondary placeholder:text-text-muted/40 focus:outline-none"
                      placeholder="Enter mermaid diagram syntax..."
                      spellCheck={false}
                    />
                  </div>
                ) : (
                  <MarkdownEditor
                    content={editContent}
                    onChange={setEditContent}
                    readOnly={!!viewingVersion}
                  />
                )}
              </div>

              {/* Version history panel */}
              {showVersions && (
                <div className="w-56 shrink-0 border-l border-border-default bg-bg-surface/50">
                  <VersionHistory
                    versions={versions ?? []}
                    currentVersion={selectedDoc.version}
                    onSelect={handleVersionSelect}
                    onClose={() => setShowVersions(false)}
                  />
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-border-default px-4 py-1.5">
              <span className="font-mono text-[10px] text-text-muted/40">
                v{selectedDoc.version}
              </span>
              <span className="font-mono text-[10px] text-text-muted/40">
                updated {relativeTime(selectedDoc.updatedAt)}
              </span>
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <EmptyState
              title="Select a document"
              description="Choose a document from the sidebar or create a new one"
            />
          </div>
        )}
      </div>
    </div>
  );
}
