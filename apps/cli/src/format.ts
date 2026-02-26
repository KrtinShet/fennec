// Output formatting utilities — colored text and tables
import chalk from "chalk";

export { chalk };

export function success(msg: string): void {
  console.log(chalk.green("✓"), msg);
}

export function error(msg: string): void {
  console.error(chalk.red("✗"), msg);
}

export function info(msg: string): void {
  console.log(chalk.blue("i"), msg);
}

export function warn(msg: string): void {
  console.log(chalk.yellow("!"), msg);
}

// Simple table renderer
export function table(
  headers: string[],
  rows: string[][],
): void {
  if (rows.length === 0) {
    info("No results.");
    return;
  }

  // Calculate column widths
  const widths = headers.map((h, i) => {
    const max = Math.max(
      h.length,
      ...rows.map((r) => (r[i] ?? "").length),
    );
    return max;
  });

  // Header
  const headerLine = headers
    .map((h, i) => chalk.bold(h.padEnd(widths[i]!)))
    .join("  ");
  console.log(headerLine);
  console.log(widths.map((w) => "─".repeat(w)).join("──"));

  // Rows
  for (const row of rows) {
    const line = row
      .map((cell, i) => (cell ?? "").padEnd(widths[i]!))
      .join("  ");
    console.log(line);
  }
}

export function statusColor(status: string): string {
  switch (status) {
    case "running":
    case "active":
    case "done":
    case "ok":
      return chalk.green(status);
    case "idle":
    case "pending":
    case "queued":
      return chalk.yellow(status);
    case "stuck":
    case "failed":
    case "error":
      return chalk.red(status);
    case "exited":
    case "stopped":
      return chalk.gray(status);
    default:
      return status;
  }
}
