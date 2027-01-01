// A headless Chrome on a blank page of the dev server's, for drawing pictures with the site's
// own code. Start the dev server first (npm run dev). Set CHROME if Chrome is somewhere unusual.
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const chromePath = process.env.CHROME
  ?? { win32: "C:/Program Files/Google/Chrome/Application/chrome.exe", darwin: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" }[process.platform]
  ?? "google-chrome";
const port = 9334;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs `work` with a function that evaluates an expression in a fresh page and returns it. */
export async function withPage(work) {
  const chrome = spawn(chromePath, [
    "--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "site-art-"))}`,
    "--no-first-run", "--ignore-gpu-blocklist", "--enable-gpu",
    // on Windows, headless draws in software unless it is pointed at Direct3D
    ...(process.platform === "win32" ? ["--use-angle=d3d11"] : []), "about:blank",
  ], { stdio: "ignore" });
  try {
    let page;
    for (let i = 0; i < 60 && !page; i++) {
      await wait(250);
      page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((list) => list.find((tab) => tab.type === "page")).catch(() => null);
    }
    const socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve) => (socket.onopen = resolve));
    let id = 0;
    const waiting = new Map();
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      waiting.get(message.id)?.(message);
    };
    const send = (method, params = {}) => new Promise((resolve) => {
      waiting.set(++id, resolve);
      socket.send(JSON.stringify({ id, method, params }));
    });
    await send("Page.enable");
    const open = async () => {
      // A text file, so that the site itself isn't running underneath.
      await send("Page.navigate", { url: "http://localhost:5173/robots.txt" });
      await wait(1000);
    };
    const evaluate = async (expression) => {
      const { result } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? "The page failed");
      return result.result.value;
    };
    await open();
    await work(evaluate, open);
    socket.close();
  } finally {
    chrome.kill();
  }
}

export const png = (dataUrl) => Buffer.from(dataUrl.split(",")[1], "base64");
