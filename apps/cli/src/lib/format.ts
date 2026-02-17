const STATUS_COLORS: Record<string, string> = {
  working: "\x1b[33m", // yellow
  queued: "\x1b[36m", // cyan
  complete: "\x1b[32m", // green
  completed: "\x1b[32m",
  done: "\x1b[32m",
  failed: "\x1b[31m", // red
  error: "\x1b[31m",
  cancelled: "\x1b[90m", // gray
  archived: "\x1b[90m",
  idle: "\x1b[37m", // white
  pending: "\x1b[36m",
};

const RESET = "\x1b[0m";
const BOLD = "\x1b[1m";
const DIM = "\x1b[2m";

export function colorStatus(status: string): string {
  const color = STATUS_COLORS[status.toLowerCase()] ?? "\x1b[37m";
  return `${color}${status}${RESET}`;
}

export function bold(text: string): string {
  return `${BOLD}${text}${RESET}`;
}

export function dim(text: string): string {
  return `${DIM}${text}${RESET}`;
}

export function shortId(id: string): string {
  return id.length > 8 ? id.slice(0, 8) : id;
}

export function relativeTime(date: string | Date): string {
  const then = new Date(date).getTime();
  if (isNaN(then)) return "unknown";

  const now = Date.now();
  const diff = now - then;
  const absDiff = Math.abs(diff);
  const isFuture = diff < 0;

  const mins = Math.floor(absDiff / 60000);
  if (mins < 1) return "just now";

  const suffix = isFuture ? "" : " ago";
  const prefix = isFuture ? "in " : "";

  if (mins < 60) return `${prefix}${mins}m${suffix}`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${prefix}${hours}h${suffix}`;
  const days = Math.floor(hours / 24);
  return `${prefix}${days}d${suffix}`;
}

interface Column {
  header: string;
  key: string;
  width?: number;
  format?: (val: unknown) => string;
}

export function printTable(
  columns: Column[],
  rows: Record<string, unknown>[],
): void {
  if (rows.length === 0) {
    console.log(dim("  No results."));
    return;
  }

  const termWidth = process.stdout.columns ?? 100;

  // Calculate column widths
  const widths = columns.map((col) => {
    if (col.width) return col.width;
    const headerLen = col.header.length;
    const maxVal = rows.reduce((max, row) => {
      const val = col.format
        ? col.format(row[col.key])
        : String(row[col.key] ?? "");
      // Strip ANSI for length calc
      const plain = val.replace(/\x1b\[[0-9;]*m/g, "");
      return Math.max(max, plain.length);
    }, headerLen);
    return Math.min(maxVal, 40);
  });

  // Print header
  const header = columns
    .map((col, i) => col.header.padEnd(widths[i]))
    .join("  ");
  console.log(bold(header));
  console.log(dim("─".repeat(Math.min(header.length, termWidth))));

  // Print rows
  for (const row of rows) {
    const line = columns
      .map((col, i) => {
        const val = col.format
          ? col.format(row[col.key])
          : String(row[col.key] ?? "");
        const plain = val.replace(/\x1b\[[0-9;]*m/g, "");
        const padding = Math.max(0, widths[i] - plain.length);
        return val + " ".repeat(padding);
      })
      .join("  ");
    console.log(line);
  }
}

export function printError(message: string): void {
  console.error(`\x1b[31m✗ ${message}${RESET}`);
}

export function printSuccess(message: string): void {
  console.log(`\x1b[32m✓ ${message}${RESET}`);
}
