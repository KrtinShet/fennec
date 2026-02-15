"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { FileText, ImageIcon, X } from "lucide-react";

// ─── Inline Image ───────────────────────────────────────────────────────────

interface InlineImageProps {
  src: string;
  alt?: string;
  className?: string;
}

export function InlineImage({ src, alt, className }: InlineImageProps) {
  const [error, setError] = useState(false);
  const [lightbox, setLightbox] = useState(false);

  if (error) {
    return (
      <div
        className={cn(
          "inline-flex items-center gap-1.5 rounded border border-border/20 bg-muted/20 px-2 py-1 text-xs text-muted-foreground/50",
          className,
        )}
      >
        <ImageIcon className="h-3 w-3" />
        <span>{alt || "Image unavailable"}</span>
      </div>
    );
  }

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt ?? ""}
        onError={() => setError(true)}
        onClick={() => setLightbox(true)}
        className={cn(
          "my-2 max-w-full rounded-lg border border-border/20 cursor-pointer hover:opacity-90 transition-opacity",
          className,
        )}
      />
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
          onClick={() => setLightbox(false)}
        >
          <button
            onClick={() => setLightbox(false)}
            className="absolute top-4 right-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={alt ?? ""}
            className="max-h-[90vh] max-w-[90vw] rounded-lg"
          />
        </div>
      )}
    </>
  );
}

// ─── File Reference ─────────────────────────────────────────────────────────

interface FileReferenceProps {
  path: string;
  className?: string;
}

export function FileReference({ path, className }: FileReferenceProps) {
  const fileName = path.split("/").pop() ?? path;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded border border-border/20 bg-muted/20 px-1.5 py-0.5 text-[11px] font-mono text-muted-foreground hover:text-foreground transition-colors",
        className,
      )}
      title={path}
    >
      <FileText className="h-3 w-3" />
      {fileName}
    </span>
  );
}
