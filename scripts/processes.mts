// Small cross-platform helpers for finding and stopping this project's processes, used by
// dev-memory.mts (to shut down when whatever started it is gone) and stop.mts (npm run stop).
//
// Why: on Windows, stopping a parent process doesn't stop its children. An interrupted test run
// left `next dev`, its `next-server` (which grew to 3 GB) and MongoDB running in the background.

import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export type ProcessInfo = { pid: number; ppid: number; name: string; command: string };

const isWindows = process.platform === "win32";

/** Every running process with its parent and command line. */
export function listProcesses(): ProcessInfo[] {
  if (isWindows) {
    const script =
      "Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine | ConvertTo-Json -Compress";
    const out = spawnSync("powershell", ["-NoProfile", "-NonInteractive", "-Command", script], {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      windowsHide: true,
    }).stdout;
    const rows = JSON.parse(out || "[]") as {
      ProcessId: number;
      ParentProcessId: number;
      Name: string;
      CommandLine: string | null;
    }[];
    return rows.map((r) => ({
      pid: r.ProcessId,
      ppid: r.ParentProcessId,
      name: r.Name,
      command: r.CommandLine ?? "",
    }));
  }
  const out = spawnSync("ps", ["-A", "-o", "pid=,ppid=,comm=,args="], { encoding: "utf8" }).stdout;
  return out
    .split("\n")
    .map((line) => /^\s*(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/.exec(line))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => ({ pid: Number(m[1]), ppid: Number(m[2]), name: m[3]!, command: m[4]! }));
}

/** `pid`'s parent, grandparent and so on (nearest first), from one process list. */
export function ancestorsOf(pid: number, processes = listProcesses()): number[] {
  const parentOf = new Map(processes.map((p) => [p.pid, p.ppid]));
  const chain: number[] = [];
  let current = parentOf.get(pid);
  while (current && current > 4 && !chain.includes(current) && chain.length < 32) {
    chain.push(current);
    current = parentOf.get(current);
  }
  return chain;
}

/** Whether a process is still running. */
export function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    // EPERM: it exists but belongs to someone else.
    return (err as NodeJS.ErrnoException).code === "EPERM";
  }
}

/** Stop a process and everything it started. */
export function killTree(pid: number) {
  if (isWindows) {
    spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], {
      stdio: "ignore",
      windowsHide: true,
    });
    return;
  }
  // Children first, then the process itself.
  for (const child of listProcesses().filter((p) => p.ppid === pid)) killTree(child.pid);
  try {
    process.kill(pid, "SIGTERM");
  } catch {
    // Already gone.
  }
}

/** The project folder (where package.json is). */
export const projectRoot = fileURLToPath(new URL("..", import.meta.url)).replace(/[\/]$/, "");

/**
 * Processes started from this project folder that are still running, only the top of each tree
 * (stopping it stops what it started). Never the calling command itself, what's running it (npm,
 * tsx) or what it started (tsx's esbuild).
 */
export function projectProcesses(): ProcessInfo[] {
  const inRoot = (command: string) => command.toLowerCase().includes(projectRoot.toLowerCase());
  const processes = listProcesses();
  const self = new Set([process.pid, ...ancestorsOf(process.pid, processes)]);
  const mine = new Set([process.pid]);
  for (let grew = true; grew;) {
    grew = false;
    for (const p of processes) {
      if (mine.has(p.ppid) && !mine.has(p.pid)) {
        mine.add(p.pid);
        self.add(p.pid);
        grew = true;
      }
    }
  }
  const ours = processes.filter((p) => !self.has(p.pid) && inRoot(p.command));
  const ourPids = new Set(ours.map((p) => p.pid));
  return ours.filter((p) => !ourPids.has(p.ppid));
}
