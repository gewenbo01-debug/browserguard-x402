#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { handleMcpRequest } from "../src/mcp.js";
import {
  auditBrowserInput,
  generateBrowserFixtures,
  getSampleBrowserAudit,
  getSampleHardenPlan,
  hardenBrowserConfig,
} from "../src/browserEngine.js";

const args = process.argv.slice(2);

function getArg(flag, fallback = null) {
  const idx = args.indexOf(flag);
  if (idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith("--")) return args[idx + 1];
  return fallback;
}

if (args.includes("--stdio")) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const rpc = JSON.parse(trimmed);
      const reply = await handleMcpRequest(rpc);
      if (reply !== null) process.stdout.write(`${JSON.stringify(reply)}\n`);
    } catch (err) {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: err.message } })}\n`
      );
    }
  });
} else if (args.includes("--audit")) {
  const target = getArg("--audit");
  const scenario = getArg("--scenario", "playwright_cdp_ssrf");
  if (args.includes("--sample") || !target) {
    console.log(JSON.stringify(getSampleBrowserAudit(scenario), null, 2));
  } else {
    const text = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : target;
    const out = auditBrowserInput({ content: text, filename: path.basename(target) });
    console.log(JSON.stringify(out, null, 2));
    if (out.verdict === "BLOCK") process.exitCode = 1;
  }
} else if (args.includes("--audit-dom")) {
  const target = getArg("--audit-dom");
  const scenario = getArg("--scenario", "dom_indirect_injection");
  if (args.includes("--sample") || !target) {
    console.log(JSON.stringify(getSampleBrowserAudit(scenario), null, 2));
  } else {
    const text = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : target;
    const out = auditBrowserInput({ content: text, filename: path.basename(target), kind: "dom" });
    console.log(JSON.stringify(out, null, 2));
    if (out.verdict === "BLOCK") process.exitCode = 1;
  }
} else if (args.includes("--scan-dir")) {
  const dir = getArg("--scan-dir", ".");
  if (!fs.existsSync(dir)) {
    console.error(JSON.stringify({ ok: false, error: `Directory not found: ${dir}` }));
    process.exit(1);
  }
  const results = [];
  for (const name of fs.readdirSync(dir)) {
    const low = name.toLowerCase();
    if (!/\.(ts|js|py|html|htm)$/.test(low)) continue;
    const full = path.join(dir, name);
    if (!fs.statSync(full).isFile()) continue;
    const txt = fs.readFileSync(full, "utf8");
    if (!/(playwright|puppeteer|browser-use|stagehand|remote-debugging|launchPersistentContext|page\.goto)/i.test(txt)) {
      continue;
    }
    results.push(auditBrowserInput({ content: txt, filename: name }));
  }
  console.log(JSON.stringify({ ok: true, dir, scanned: results.length, results }, null, 2));
  if (results.some((r) => r.verdict === "BLOCK")) process.exitCode = 1;
} else if (args.includes("--harden")) {
  const target = getArg("--harden");
  if (args.includes("--sample") || !target) {
    console.log(JSON.stringify(getSampleHardenPlan("playwright_cdp_ssrf"), null, 2));
  } else {
    const text = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : target;
    console.log(JSON.stringify(hardenBrowserConfig({ content: text, filename: path.basename(target) }), null, 2));
  }
} else if (args.includes("--fixtures")) {
  console.log(JSON.stringify(generateBrowserFixtures({ scenario: getArg("--fixtures", "all") }), null, 2));
} else {
  console.log(`BrowserGuard x402 CLI (https://browserguard.psyverse.fun)
Usage:
  browserguard-x402 --stdio
  browserguard-x402 --audit <agent_browser.ts|puppeteer.js>
  browserguard-x402 --audit --sample [--scenario playwright_cdp_ssrf]
  browserguard-x402 --audit-dom <scraped_page.html>
  browserguard-x402 --scan-dir .
  browserguard-x402 --harden <agent_browser.ts|scraped_page.html>
  browserguard-x402 --fixtures [all|playwright_cdp_ssrf|...]`);
}
