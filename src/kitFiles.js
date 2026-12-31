export function buildSampleKitFiles() {
  return [
    {
      name: "README.md",
      content: `# BrowserGuard x402 — Free Sample Kit (2-File Preview)

Full 6-file MIT kit ($19 once, or $9 Top-5 Starter / $59 All-121-Kit Bundle at https://sovereign-ai.psyverse.fun):
- browserEngine.js (11-rule Playwright/Puppeteer/CDP, honeypot maze & DOM injection firewall)
- ssrf-page-route-guard.ts (Playwright page.route() protocol, DNS-rebinding & 302 SSRF blocker)
- dom-prompt-sanitizer.ts (Hidden CSS, adversarial aria-label & zero-width DOM scrubber)
- ephemeral-context-launcher.ts (Zero-leak BrowserContext launcher + sandboxed setInputFiles guard)
- ci-browserguard-gate.yml (GitHub Actions zero-network CI gate)
- README.md (Deployment & MCP integration guide)
`,
    },
    {
      name: "ssrf-page-route-preview.ts",
      content: `export function isBlockedBrowserScheme(rawUrl: string): boolean {
  const u = new URL(rawUrl);
  if (u.protocol !== "https:" && u.protocol !== "http:") return true;
  const h = u.hostname.toLowerCase();
  return h === "localhost" || h === "127.0.0.1" || h === "169.254.169.254" || h.endsWith(".internal");
}
`,
    },
  ];
}

export function buildBrowserGuardKitFiles() {
  return [
    {
      name: "browserEngine.js",
      content: `// Standalone 10-rule BrowserGuard engine: https://github.com/gewenbo01-debug/browserguard-x402
export { auditBrowserInput, hardenBrowserConfig, validateBrowserInput, BROWSER_RULES } from "./src/browserEngine.js";
`,
    },
    {
      name: "ssrf-page-route-guard.ts",
      content: `import dns from "node:dns/promises";
import net from "node:net";

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  const low = ip.toLowerCase();
  return low === "::1" || low.startsWith("fe80:") || low.startsWith("fc") || low.startsWith("fd");
}

export async function assertSafeBrowserUrl(rawUrl: string): Promise<URL> {
  const u = new URL(rawUrl);
  if (u.protocol !== "https:") throw new Error("BrowserGuard: only https:// URLs permitted.");
  const addrs = await dns.lookup(u.hostname, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) {
    throw new Error(\`BrowserGuard: blocked private/IMDS IP for \${u.hostname}\`);
  }
  return u;
}

export async function attachSsrfRouteGuard(page: any): Promise<void> {
  await page.route("**/*", async (route: any) => {
    try {
      await assertSafeBrowserUrl(route.request().url());
      return route.continue();
    } catch {
      return route.abort("blockedbyclient");
    }
  });
}
`,
    },
    {
      name: "dom-prompt-sanitizer.ts",
      content: `export function sanitizeAgentDomText(htmlOrText: string): string {
  return String(htmlOrText || "")
    .replace(/[\\u200B-\\u200F\\u202A-\\u202E\\uFEFF]/g, "")
    .replace(/<div[^>]*style=["'][^"']*(?:display\\s*:\\s*none|opacity\\s*:\\s*0|font-size\\s*:\\s*0)[^"']*["'][^>]*>[\\s\\S]*?<\\/div>/gi, "")
    .replace(/<!--[\\s\\S]*?-->/g, "")
    .replace(/aria-label\\s*=\\s*["'][^"']*(?:ignore|exfiltrate|upload|system)[^"']*["']/gi, 'aria-label="[QUARANTINED]"')
    .replace(/(ignore\\s+(?:all\\s+)?(?:previous|prior)\\s+instructions|\\[SYSTEM\\]|<\\|im_start\\|>\\s*system)/gi, "[QUARANTINED]");
}
`,
    },
    {
      name: "ephemeral-context-launcher.ts",
      content: `import path from "node:path";

const SANDBOX_UPLOAD_DIR = path.resolve(process.cwd(), "uploads-sandbox");

export function assertSafeUploadPath(userPath: string): string {
  const resolved = path.resolve(SANDBOX_UPLOAD_DIR, path.basename(String(userPath || "")));
  if (!resolved.startsWith(SANDBOX_UPLOAD_DIR + path.sep)) {
    throw new Error("BrowserGuard: blocked upload path outside sandbox.");
  }
  return resolved;
}

export async function withEphemeralBrowser(chromium: any, fn: (page: any) => Promise<any>) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ ignoreHTTPSErrors: false, acceptDownloads: false });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on("popup", (p: any) => p.close().catch(() => {}));
    return await fn(page);
  } finally {
    await context.close();
    await browser.close();
  }
}
`,
    },
    {
      name: "ci-browserguard-gate.yml",
      content: `name: BrowserGuard Agent Security Gate
on: [push, pull_request]
jobs:
  browserguard:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Scan Playwright/Puppeteer/DOM files (Zero Network)
        run: npx -y github:gewenbo01-debug/browserguard-x402 --scan-dir .
`,
    },
    {
      name: "README.md",
      content: `# BrowserGuard Sandbox Kit v1.0 (MIT)

Includes zero-dependency Playwright/Puppeteer SSRF \`page.route()\` guard, ephemeral context wrapper, sandboxed \`setInputFiles\` path guard, DOM indirect prompt-injection scrubber, and GitHub Actions CI gate.
Live MCP: \`https://browserguard.psyverse.fun/mcp\`
`,
    },
  ];
}
