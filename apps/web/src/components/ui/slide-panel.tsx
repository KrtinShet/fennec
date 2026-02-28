"use client";

import { useEffect, type ReactNode } from "react";

interface SlidePanelProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  width?: string;
  children: ReactNode;
}

export function SlidePanel({ open, onClose, title, width = "w-[480px]", children }: SlidePanelProps) {
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      {/* Backdrop — only visible on mobile */}
      <div
        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm animate-fade-in lg:hidden"
        onClick={onClose}
      />
      {/* Panel */}
      <div className={`fixed right-0 top-0 bottom-0 z-50 ${width} flex flex-col bg-charcoal-300 border-l border-charcoal-50/30 shadow-2xl animate-slide-in`}>
        {/* Header */}
        {title && (
          <div className="flex items-center justify-between border-b border-charcoal-50/20 px-5 py-4">
            <h2 className="text-sm font-semibold text-cream-100">{title}</h2>
            <button
              onClick={onClose}
              aria-label="Close panel"
              className="rounded-lg p-1.5 text-cream-500 hover:text-cream-200 hover:bg-charcoal-50/30 transition-colors"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        )}
        {/* Close button when no title */}
        {!title && (
          <div className="absolute top-3 right-3 z-10">
            <button
              onClick={onClose}
              aria-label="Close panel"
              className="rounded-lg p-1.5 text-cream-500 hover:text-cream-200 hover:bg-charcoal-50/30 transition-colors"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        )}
        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {children}
        </div>
      </div>
    </>
  );
}
