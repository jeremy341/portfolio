// The newest change to the site, read from git while it is built: visitors don't ask GitHub for
// anything, and it always names the version they are looking at. Merge commits are passed over.
import { execFileSync } from "node:child_process";

const REPO = "https://github.com/jeremy341/portfolio";

function read() {
  try {
    const [sha, short, date, subject] = execFileSync("git", ["log", "-1", "--no-merges", "--format=%H%x00%h%x00%cI%x00%s"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim().split("\0");
    return subject ? { url: `${REPO}/commit/${sha}`, short, date, subject } : undefined;
  } catch {
    return undefined; // built from a copy without its history
  }
}

export const lastCommit = read();
