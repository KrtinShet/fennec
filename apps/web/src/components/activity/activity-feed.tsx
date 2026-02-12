"use client";

import { useRef, useEffect, useState, useCallback, useMemo } from "react";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { ActivityEvent as ActivityEventType } from "@/types/activity";
import { ActivityEventRow } from "./activity-event";

interface ActivityFeedProps {
  events: ActivityEventType[];
}

function getDateLabel(timestamp: string): string {
  const date = new Date(timestamp);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const eventDate = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );

  if (eventDate.getTime() === today.getTime()) return "Today";
  if (eventDate.getTime() === yesterday.getTime()) return "Yesterday";
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function groupEventsByDate(
  events: ActivityEventType[]
): { label: string; events: ActivityEventType[] }[] {
  const groups: Map<string, ActivityEventType[]> = new Map();

  for (const event of events) {
    const label = getDateLabel(event.timestamp);
    if (!groups.has(label)) {
      groups.set(label, []);
    }
    groups.get(label)!.push(event);
  }

  return Array.from(groups.entries()).map(([label, evts]) => ({
    label,
    events: evts,
  }));
}

export function ActivityFeed({ events }: ActivityFeedProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [userScrolled, setUserScrolled] = useState(false);
  const [newEventCount, setNewEventCount] = useState(0);
  const prevCountRef = useRef(events.length);
  const [isAtBottom, setIsAtBottom] = useState(false);

  const grouped = useMemo(() => groupEventsByDate(events), [events]);

  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    setUserScrolled(el.scrollTop > 50);

    const nearBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    setIsAtBottom(nearBottom);
  }, []);

  useEffect(() => {
    if (events.length > prevCountRef.current && userScrolled) {
      setNewEventCount((c) => c + (events.length - prevCountRef.current));
    }
    prevCountRef.current = events.length;

    if (!userScrolled && containerRef.current) {
      containerRef.current.scrollTop = 0;
    }
  }, [events, userScrolled]);

  const scrollToTop = useCallback(() => {
    if (containerRef.current) {
      containerRef.current.scrollTo({ top: 0, behavior: "smooth" });
      setUserScrolled(false);
      setNewEventCount(0);
    }
  }, []);

  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-16 animate-fade-in">
        {/* Timeline illustration */}
        <div className="relative mb-6">
          <div className="flex flex-col items-center gap-3">
            <div className="h-3 w-3 rounded-full bg-muted-foreground/20" />
            <div className="w-px h-8 bg-border/50" />
            <div className="h-4 w-4 rounded-full bg-muted-foreground/15 ring-4 ring-muted-foreground/5" />
            <div className="w-px h-8 bg-border/50" />
            <div className="h-3 w-3 rounded-full bg-muted-foreground/10" />
          </div>
        </div>
        <p className="text-sm font-medium text-muted-foreground">
          No activity events yet
        </p>
        <p className="text-xs text-muted-foreground/60 mt-1">
          Events will appear here as tasks run
        </p>
      </div>
    );
  }

  let globalIndex = 0;

  return (
    <div className="relative flex-1 min-h-0">
      {/* New events notification */}
      {userScrolled && newEventCount > 0 && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 animate-slide-up">
          <button
            onClick={scrollToTop}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-full",
              "bg-primary text-primary-foreground text-xs font-medium",
              "shadow-lg shadow-primary/20 ring-1 ring-primary/30",
              "hover:bg-primary/90 active:scale-95",
              "transition-all duration-200"
            )}
          >
            <ArrowUp className="h-3 w-3" />
            {newEventCount} new event{newEventCount > 1 ? "s" : ""}
          </button>
        </div>
      )}

      {/* Fade overlays */}
      {userScrolled && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-12 bg-gradient-to-b from-background to-transparent" />
      )}
      {!isAtBottom && events.length > 6 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-12 bg-gradient-to-t from-background to-transparent" />
      )}

      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="overflow-y-auto h-full px-4 pt-2 pb-4"
      >
        {grouped.map((group, groupIdx) => (
          <div key={group.label}>
            {/* Date separator */}
            <div
              className={cn(
                "flex items-center gap-3 py-3 animate-fade-in",
                groupIdx > 0 && "mt-2"
              )}
              style={{ animationDelay: `${groupIdx * 40}ms` }}
            >
              <div className="h-px flex-1 bg-border/40" />
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest px-2">
                {group.label}
              </span>
              <div className="h-px flex-1 bg-border/40" />
            </div>

            {/* Events in group */}
            <div className="mt-1">
              {group.events.map((event, eventIdx) => {
                const delay = Math.min(globalIndex * 35, 350);
                globalIndex++;
                const isLastInGroup =
                  eventIdx === group.events.length - 1;
                const isLastOverall =
                  groupIdx === grouped.length - 1 && isLastInGroup;

                return (
                  <ActivityEventRow
                    key={event.id}
                    event={event}
                    isLast={isLastOverall}
                    animationDelay={delay}
                  />
                );
              })}
            </div>
          </div>
        ))}

        {/* Bottom indicator */}
        {events.length >= 10 && (
          <div className="flex items-center justify-center py-6 text-[11px] text-muted-foreground/40">
            <span>End of activity log</span>
          </div>
        )}
      </div>
    </div>
  );
}
