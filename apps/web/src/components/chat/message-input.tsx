"use client";

import {
  useCallback,
  useRef,
  useState,
  useEffect,
  useImperativeHandle,
  forwardRef,
  KeyboardEvent,
  DragEvent,
} from "react";
import {
  ArrowUp,
  Loader2,
  Paperclip,
  Command,
  Map,
  FileText,
  BarChart3,
  DollarSign,
  ListTodo,
  Zap,
  HelpCircle,
  Plus,
  X,
  File,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ModelSelector } from "./model-selector";
import type { MessageAttachment } from "@/types/chat";

// ─── Slash commands ──────────────────────────────────────────────────────────

interface SlashCommand {
  command: string;
  label: string;
  description: string;
  icon: React.ElementType;
  color: string;
}

const SLASH_COMMANDS: SlashCommand[] = [
  {
    command: "/prd",
    label: "Generate PRD",
    description: "Generate a PRD from requirements or attached files",
    icon: FileText,
    color: "text-violet-400",
  },
  {
    command: "/task",
    label: "Create task",
    description: "Create a new task from chat",
    icon: ListTodo,
    color: "text-orange-400",
  },
  {
    command: "/sprint",
    label: "Create sprint",
    description: "Plan and create a new sprint",
    icon: Zap,
    color: "text-cyan-400",
  },
  {
    command: "/plan",
    label: "Planning mode",
    description: "Break down a feature into tasks",
    icon: Map,
    color: "text-blue-400",
  },
  {
    command: "/notes",
    label: "Meeting notes",
    description: "Extract requirements from notes",
    icon: FileText,
    color: "text-amber-400",
  },
  {
    command: "/status",
    label: "Status report",
    description: "Get a project status summary",
    icon: BarChart3,
    color: "text-emerald-400",
  },
  {
    command: "/cost",
    label: "Cost estimate",
    description: "Estimate cost for a task or sprint",
    icon: DollarSign,
    color: "text-purple-400",
  },
  {
    command: "/help",
    label: "Help",
    description: "Show available commands and tips",
    icon: HelpCircle,
    color: "text-muted-foreground",
  },
];

// ─── Component ───────────────────────────────────────────────────────────────

export interface MessageInputHandle {
  insertCommand: (command: string) => void;
}

interface MessageInputProps {
  onSend: (content: string, attachments?: MessageAttachment[]) => void;
  disabled?: boolean;
  showQuickActions?: boolean;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const ACCEPTED_TYPES = ".txt,.pdf,.md,.docx,.csv";
const TEXT_EXTENSIONS = [".txt", ".md", ".csv"];

export const MessageInput = forwardRef<MessageInputHandle, MessageInputProps>(
  function MessageInput({ onSend, disabled, showQuickActions }, ref) {
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [charCount, setCharCount] = useState(0);
    const [isFocused, setIsFocused] = useState(false);
    const [activeSlash, setActiveSlash] = useState<SlashCommand | null>(null);
    const [showSlashMenu, setShowSlashMenu] = useState(false);
    const [slashFilter, setSlashFilter] = useState("");
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
    const [isDragging, setIsDragging] = useState(false);

    const filteredCommands = SLASH_COMMANDS.filter(
      (c) =>
        c.command.startsWith("/" + slashFilter) ||
        c.label.toLowerCase().includes(slashFilter.toLowerCase()),
    );

    const processFiles = useCallback((files: FileList | File[]) => {
      const fileArray = Array.from(files);
      fileArray.forEach((file) => {
        if (file.size > 10 * 1024 * 1024) {
          // Skip files > 10MB (could add a toast here)
          return;
        }
        const ext = "." + file.name.split(".").pop()?.toLowerCase();
        const attachment: MessageAttachment = {
          id: Date.now().toString() + Math.random().toString(36).slice(2),
          name: file.name,
          size: file.size,
          type: file.type,
        };

        if (TEXT_EXTENSIONS.includes(ext)) {
          const reader = new FileReader();
          reader.onload = () => {
            attachment.content = reader.result as string;
            setAttachments((prev) => [...prev, attachment]);
          };
          reader.readAsText(file);
        } else {
          setAttachments((prev) => [...prev, attachment]);
        }
      });
    }, []);

    const removeAttachment = useCallback((id: string) => {
      setAttachments((prev) => prev.filter((a) => a.id !== id));
    }, []);

    const handleSend = useCallback(() => {
      const value = textareaRef.current?.value.trim();
      if ((!value && attachments.length === 0) || disabled) return;
      const prefix = activeSlash ? `${activeSlash.command} ` : "";
      onSend(
        prefix + (value || ""),
        attachments.length > 0 ? attachments : undefined,
      );
      if (textareaRef.current) {
        textareaRef.current.value = "";
        textareaRef.current.style.height = "auto";
        setCharCount(0);
      }
      setAttachments([]);
      setActiveSlash(null);
      setShowSlashMenu(false);
    }, [onSend, disabled, activeSlash, attachments]);

    const handleDragOver = useCallback((e: DragEvent) => {
      e.preventDefault();
      setIsDragging(true);
    }, []);

    const handleDragLeave = useCallback((e: DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
    }, []);

    const handleDrop = useCallback(
      (e: DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files.length > 0) {
          processFiles(e.dataTransfer.files);
        }
      },
      [processFiles],
    );

    const handleFileInputChange = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
          processFiles(e.target.files);
          e.target.value = "";
        }
      },
      [processFiles],
    );

    const handleKeyDown = useCallback(
      (e: KeyboardEvent<HTMLTextAreaElement>) => {
        // Slash menu navigation
        if (showSlashMenu) {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setSelectedIndex((i) =>
              Math.min(i + 1, filteredCommands.length - 1),
            );
            return;
          }
          if (e.key === "ArrowUp") {
            e.preventDefault();
            setSelectedIndex((i) => Math.max(i - 1, 0));
            return;
          }
          if (e.key === "Enter" || e.key === "Tab") {
            e.preventDefault();
            const cmd = filteredCommands[selectedIndex];
            if (cmd) {
              setActiveSlash(cmd);
              setShowSlashMenu(false);
              setSlashFilter("");
              if (textareaRef.current) {
                textareaRef.current.value = "";
                textareaRef.current.style.height = "auto";
                setCharCount(0);
                textareaRef.current.focus();
              }
            }
            return;
          }
          if (e.key === "Escape") {
            e.preventDefault();
            setShowSlashMenu(false);
            setSlashFilter("");
            return;
          }
        }

        // Send on Enter (without shift), or Cmd+Enter
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          handleSend();
        }
      },
      [handleSend, showSlashMenu, filteredCommands, selectedIndex],
    );

    const handleInput = useCallback(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.style.height = "auto";
      el.style.height = Math.min(el.scrollHeight, 200) + "px";
      setCharCount(el.value.length);

      const val = el.value;
      // Detect slash command typing
      if (val.startsWith("/") && !activeSlash) {
        const filter = val.slice(1);
        setSlashFilter(filter);
        setShowSlashMenu(true);
        setSelectedIndex(0);
      } else if (!val.startsWith("/") || activeSlash) {
        setShowSlashMenu(false);
        setSlashFilter("");
      }
    }, [activeSlash]);

    const handleSlashSelect = useCallback((cmd: SlashCommand) => {
      setActiveSlash(cmd);
      setShowSlashMenu(false);
      setSlashFilter("");
      if (textareaRef.current) {
        textareaRef.current.value = "";
        textareaRef.current.style.height = "auto";
        setCharCount(0);
        textareaRef.current.focus();
      }
    }, []);

    const clearSlash = useCallback(() => {
      setActiveSlash(null);
      textareaRef.current?.focus();
    }, []);

    // Reset selected index when filter changes
    /* eslint-disable react-hooks/set-state-in-effect -- resetting UI state on filter change */
    useEffect(() => {
      setSelectedIndex(0);
    }, [slashFilter]);
    /* eslint-enable react-hooks/set-state-in-effect */

    // Imperative handle for inserting commands from external buttons
    const insertCommand = useCallback((command: string) => {
      const cmd = SLASH_COMMANDS.find((c) => c.command === command);
      if (cmd) {
        setActiveSlash(cmd);
        setShowSlashMenu(false);
        setSlashFilter("");
        if (textareaRef.current) {
          textareaRef.current.value = "";
          textareaRef.current.style.height = "auto";
          setCharCount(0);
          textareaRef.current.focus();
        }
      }
    }, []);

    useImperativeHandle(ref, () => ({ insertCommand }), [insertCommand]);

    return (
      <div className="shrink-0 p-4 pb-6">
        <div className="mx-auto max-w-3xl">
          {/* Quick action toolbar */}
          {showQuickActions && (
            <div className="flex items-center gap-1.5 mb-2 px-1">
              <button
                type="button"
                onClick={() => insertCommand("/task")}
                disabled={disabled}
                className="flex items-center gap-1.5 rounded-lg border border-border/40 bg-card/60 px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground hover:border-border/60 disabled:opacity-40"
              >
                <Plus className="h-3 w-3" />
                <ListTodo className="h-3 w-3 text-orange-400" />
                <span>Task</span>
              </button>
              <button
                type="button"
                onClick={() => insertCommand("/sprint")}
                disabled={disabled}
                className="flex items-center gap-1.5 rounded-lg border border-border/40 bg-card/60 px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground hover:border-border/60 disabled:opacity-40"
              >
                <Plus className="h-3 w-3" />
                <Zap className="h-3 w-3 text-cyan-400" />
                <span>Sprint</span>
              </button>
            </div>
          )}
          <div className="relative">
            {/* Slash command menu */}
            {showSlashMenu && filteredCommands.length > 0 && (
              <div className="absolute bottom-full left-0 right-0 mb-2 rounded-xl border border-border bg-popover/95 backdrop-blur-sm shadow-lg overflow-hidden z-50">
                <div className="px-3 py-2 border-b border-border/50">
                  <span className="text-[11px] font-semibold text-muted-foreground/60 uppercase tracking-wider">
                    Commands
                  </span>
                </div>
                <div className="p-1">
                  {filteredCommands.map((cmd, i) => {
                    const Icon = cmd.icon;
                    return (
                      <button
                        key={cmd.command}
                        onClick={() => handleSlashSelect(cmd)}
                        className={cn(
                          "flex items-center gap-3 w-full rounded-lg px-3 py-2 text-left transition-colors",
                          i === selectedIndex
                            ? "bg-accent text-foreground"
                            : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                        )}
                      >
                        <Icon className={cn("h-4 w-4 shrink-0", cmd.color)} />
                        <div className="flex-1 min-w-0">
                          <span className="text-sm font-medium">
                            {cmd.command}
                          </span>
                          <span className="text-xs text-muted-foreground/60 ml-2">
                            {cmd.description}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div
              className={cn(
                "relative rounded-2xl border bg-card shadow-sm transition-all duration-300",
                isFocused
                  ? "border-ring/40 shadow-[0_0_0_3px_oklch(0.45_0.02_260/0.08)] ring-1 ring-ring/10"
                  : "border-border",
                isDragging && "border-orange-500/50 ring-1 ring-orange-500/20",
              )}
              onDragOver={handleDragOver}
              onDragEnter={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              {/* Drag overlay */}
              {isDragging && (
                <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-orange-500/[0.08] border-2 border-dashed border-orange-500/40">
                  <div className="flex items-center gap-2 text-sm font-medium text-orange-400">
                    <Paperclip className="h-4 w-4" />
                    Drop files here
                  </div>
                </div>
              )}

              {/* Hidden file input */}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={ACCEPTED_TYPES}
                onChange={handleFileInputChange}
                className="hidden"
              />
              {/* Active slash command indicator */}
              {activeSlash && (
                <div className="flex items-center gap-2 px-4 pt-3 pb-0">
                  <div
                    className={cn(
                      "flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium border",
                      activeSlash.command === "/task"
                        ? "bg-orange-500/10 text-orange-400 border-orange-500/20"
                        : activeSlash.command === "/sprint"
                          ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/20"
                          : activeSlash.command === "/plan"
                            ? "bg-blue-500/10 text-blue-400 border-blue-500/20"
                            : activeSlash.command === "/notes"
                              ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                              : activeSlash.command === "/status"
                                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                : "bg-purple-500/10 text-purple-400 border-purple-500/20",
                    )}
                  >
                    <activeSlash.icon className="h-3 w-3" />
                    {activeSlash.label}
                    <button
                      onClick={clearSlash}
                      className="ml-0.5 rounded-sm hover:bg-white/10 transition-colors"
                    >
                      <span className="sr-only">Clear</span>
                      <svg
                        width="10"
                        height="10"
                        viewBox="0 0 10 10"
                        className="opacity-60"
                      >
                        <path
                          d="M2 2l6 6M8 2l-6 6"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                  </div>
                </div>
              )}

              {/* Attachment preview chips */}
              {attachments.length > 0 && (
                <div
                  className={cn(
                    "flex items-center gap-1.5 px-4 overflow-x-auto scrollbar-none",
                    activeSlash ? "pt-1.5" : "pt-3",
                  )}
                >
                  {attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center gap-1.5 rounded-lg border border-border/50 bg-muted/40 px-2 py-1 text-xs text-muted-foreground shrink-0"
                    >
                      <File className="h-3 w-3 text-muted-foreground/60" />
                      <span className="max-w-[120px] truncate">{att.name}</span>
                      <span className="text-muted-foreground/40">
                        {formatFileSize(att.size)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeAttachment(att.id)}
                        className="ml-0.5 rounded-sm hover:bg-white/10 transition-colors"
                      >
                        <X className="h-3 w-3 opacity-60 hover:opacity-100" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <textarea
                ref={textareaRef}
                placeholder={
                  activeSlash
                    ? `Describe what you want to ${activeSlash.label.toLowerCase()}...`
                    : "Message Fennec... (type / for commands)"
                }
                className={cn(
                  "w-full resize-none bg-transparent px-5 py-3.5 pr-14 text-sm leading-relaxed placeholder:text-muted-foreground/60 focus:outline-none min-h-[48px] max-h-[200px]",
                  activeSlash ? "pt-2" : "rounded-t-2xl",
                )}
                rows={1}
                disabled={disabled}
                onKeyDown={handleKeyDown}
                onInput={handleInput}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
              />
              <div className="flex items-center justify-between border-t border-border/30 px-3 py-1.5">
                <div className="flex items-center gap-1">
                  {/* Attachment button */}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="group/attach relative flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground/50 transition-colors hover:bg-accent hover:text-muted-foreground"
                    aria-label="Attach file"
                    tabIndex={-1}
                  >
                    <Paperclip className="h-3.5 w-3.5" />
                    {/* Tooltip */}
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 rounded-md bg-popover/95 border border-border/50 text-[11px] text-muted-foreground whitespace-nowrap opacity-0 group-hover/attach:opacity-100 transition-opacity pointer-events-none shadow-lg">
                      Drag files or click to attach
                    </div>
                  </button>
                  <div className="h-4 w-px bg-border/40 mx-0.5" />
                  <ModelSelector />
                </div>
                <div className="flex items-center gap-2.5">
                  {/* Character count */}
                  <span
                    className={cn(
                      "text-[11px] tabular-nums text-muted-foreground/50 transition-opacity duration-200",
                      charCount > 500 ? "opacity-100" : "opacity-0",
                    )}
                  >
                    {charCount.toLocaleString()}
                  </span>
                  {/* Keyboard hint */}
                  <span className="text-[11px] text-muted-foreground/40 hidden sm:inline-flex items-center gap-1">
                    <kbd className="inline-flex h-4 items-center rounded border border-border/40 bg-muted/50 px-1 text-[10px] font-mono">
                      <Command className="h-2.5 w-2.5 mr-0.5" />
                      <span>Enter</span>
                    </kbd>
                    <span>to send</span>
                  </span>
                  {/* Send button */}
                  <button
                    onClick={handleSend}
                    disabled={disabled}
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-xl transition-all duration-200",
                      disabled
                        ? "bg-muted text-muted-foreground/40"
                        : "bg-foreground text-background hover:opacity-90 hover:scale-105 active:scale-95 shadow-sm",
                    )}
                  >
                    <div className="relative h-4 w-4">
                      <ArrowUp
                        className={cn(
                          "absolute inset-0 h-4 w-4 transition-all duration-300",
                          disabled
                            ? "opacity-0 scale-50 rotate-180"
                            : "opacity-100 scale-100 rotate-0",
                        )}
                      />
                      <Loader2
                        className={cn(
                          "absolute inset-0 h-4 w-4 transition-all duration-300",
                          disabled
                            ? "opacity-100 scale-100 animate-spin"
                            : "opacity-0 scale-50",
                        )}
                      />
                    </div>
                  </button>
                </div>
              </div>
            </div>
            <p className="mt-2 text-center text-[11px] text-muted-foreground/50">
              Fennec can make mistakes. Review important outputs carefully.
            </p>
          </div>
        </div>
      </div>
    );
  },
);
