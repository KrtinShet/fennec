"use client";

import type { ParsedMessage } from "@/lib/types.js";
import { ToolGroup } from "./tool-group.js";

interface MessageRendererProps {
  messages: ParsedMessage[];
}

interface MessageGroup {
  kind: "assistant" | "system" | "tools";
  messages: ParsedMessage[];
  pairs?: Array<{ use: ParsedMessage; result?: ParsedMessage }>;
}

function groupMessages(messages: ParsedMessage[]): MessageGroup[] {
  const groups: MessageGroup[] = [];
  let i = 0;

  while (i < messages.length) {
    const msg = messages[i]!;

    if (msg.type === "assistant") {
      // Merge consecutive assistant messages
      const assistantMsgs: ParsedMessage[] = [msg];
      i++;
      while (i < messages.length && messages[i]!.type === "assistant") {
        assistantMsgs.push(messages[i]!);
        i++;
      }
      groups.push({ kind: "assistant", messages: assistantMsgs });
    } else if (msg.type === "system") {
      groups.push({ kind: "system", messages: [msg] });
      i++;
    } else if (msg.type === "tool_use") {
      // Collect consecutive tool_use/tool_result pairs
      const pairs: Array<{ use: ParsedMessage; result?: ParsedMessage }> = [];
      while (i < messages.length && (messages[i]!.type === "tool_use" || messages[i]!.type === "tool_result")) {
        if (messages[i]!.type === "tool_use") {
          const use = messages[i]!;
          i++;
          // Check if next message is a matching tool_result
          if (i < messages.length && messages[i]!.type === "tool_result") {
            pairs.push({ use, result: messages[i] });
            i++;
          } else {
            pairs.push({ use });
          }
        } else {
          // Orphaned tool_result — treat as its own pair
          pairs.push({ use: messages[i]!, result: undefined });
          i++;
        }
      }
      groups.push({ kind: "tools", messages: [], pairs });
    } else {
      // unknown type — skip
      i++;
    }
  }

  return groups;
}

export function MessageRenderer({ messages }: MessageRendererProps) {
  const groups = groupMessages(messages);

  return (
    <div className="space-y-2">
      {groups.map((group, i) => {
        switch (group.kind) {
          case "assistant":
            return (
              <div key={i}>
                {group.messages.map((msg, j) => (
                  <p key={j} className="py-0.5 font-sans text-sm text-cream-300 whitespace-pre-wrap leading-relaxed">
                    {msg.content}
                  </p>
                ))}
              </div>
            );

          case "system":
            return (
              <p key={i} className="py-0.5 text-xs text-cream-500/60 italic font-sans">
                {group.messages[0]!.content}
              </p>
            );

          case "tools":
            return group.pairs && group.pairs.length > 0 ? (
              <ToolGroup key={i} pairs={group.pairs} />
            ) : null;

          default:
            return null;
        }
      })}
    </div>
  );
}
