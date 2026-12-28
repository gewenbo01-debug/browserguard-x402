import { CANONICAL_URL, PRICING, SERVICE_ID, SERVICE_NAME, SERVICE_VERSION } from "./config.js";
import {
  auditBrowserInput,
  auditLiveBrowserUrl,
  getSampleBrowserAudit,
  getSampleHardenPlan,
  hardenBrowserConfig,
  validateBrowserInput,
} from "./browserEngine.js";
import { buildPaymentRequiredBody, extractPaymentHeader, verifyAndSettleX402 } from "./x402.js";

const TOOL_LIST = [
  {
    name: "audit_browser_config",
    description:
      "Deterministic pre-deploy AI browser & Playwright/Puppeteer/CDP firewall: catches exposed 0.0.0.0:9222 debugging ports, --no-sandbox, file:///IMDS SSRF, shared userDataDir cookie leaks & setInputFiles exfiltration.",
    annotations: {
      title: "AI Browser & Playwright/CDP Firewall",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        content: { type: "string", maxLength: 524288, description: "Raw Playwright, Puppeteer, Browser-Use, or CDP automation code" },
        filename: { type: "string", description: "Filename (e.g. agent_browser.ts, puppeteer_runner.js)" },
        sample: { type: "boolean", description: "Return calibrated Playwright 0.0.0.0:9222 CDP + IMDS SSRF sample audit" },
      },
    },
  },
  {
    name: "audit_browser_dom",
    description:
      "Scan scraped HTML/DOM or a public https:// webpage for hidden CSS (display:none/opacity:0), adversarial aria-label instructions, directive HTML comments & zero-width Unicode smuggling.",
    annotations: {
      title: "Browser DOM & ARIA Injection Auditor",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        content: { type: "string", maxLength: 524288, description: "Raw HTML or DOM snapshot text" },
        url: { type: "string", format: "uri", description: "Optional public https:// URL to fetch safely and audit" },
        filename: { type: "string", description: "Filename (e.g. scraped_page.html)" },
        sample: { type: "boolean", description: "Return calibrated DOM/ARIA indirect prompt injection sample audit" },
      },
    },
  },
  {
    name: "harden_browser_config",
    description:
      "Audit Playwright/Puppeteer code or DOM snapshot and emit a hardened artifact removing 0.0.0.0:9222/--no-sandbox, injecting ephemeral context + page.route() SSRF guards & scrubbing DOM injection.",
    annotations: {
      title: "Browser Auto-Hardener & DOM Scrubber",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        content: { type: "string", maxLength: 524288, description: "Raw Playwright/Puppeteer code or HTML DOM snapshot" },
        filename: { type: "string", description: "Filename (default agent_browser.ts)" },
        sample: { type: "boolean", description: "Return calibrated Playwright auto-hardening plan sample" },
      },
    },
  },
  {
    name: "get_browserguard_health",
    description: "Check BrowserGuard x402 service health, Base USDC treasury address, and deterministic rule engine status.",
    annotations: {
      title: "BrowserGuard Service Health",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {},
    },
  },
];

export const MCP_TOOLS = TOOL_LIST;

function jsonRpcResult(id, result) {
  return { jsonrpc: "2.0", id: id ?? null, result };
}

function jsonRpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

async function runWithOptionalX402({ headers, baseUrl, pathname, amountAtomic, description, runner }) {
  const paymentPayload = extractPaymentHeader(headers);
  if (paymentPayload) {
    const resourceUrl = `${baseUrl}${pathname}`;
    const settled = await verifyAndSettleX402({ paymentPayload, amountAtomic, resourceUrl, description });
    if (!settled.ok) {
      return {
        isError: true,
        content: [{ type: "text", text: JSON.stringify(buildPaymentRequiredBody({ amountAtomic, resourceUrl, description })) }],
      };
    }
  }
  const out = await runner();
  return { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] };
}

export async function handleMcpRequest(rpc, { baseUrl = CANONICAL_URL, headers = {} } = {}) {
  if (!rpc || typeof rpc !== "object") return jsonRpcError(null, -32600, "Invalid JSON-RPC request");
  const { id, method, params } = rpc;

  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return null;
  }

  if (method === "initialize") {
    return jsonRpcResult(id, {
      protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: { name: SERVICE_ID, title: SERVICE_NAME, version: SERVICE_VERSION },
    });
  }

  if (method === "ping") {
    return jsonRpcResult(id, {});
  }

  if (method === "tools/list") {
    return jsonRpcResult(id, { tools: TOOL_LIST });
  }

  if (method === "tools/call") {
    const name = params?.name;
    const args = params?.arguments || {};

    if (name === "get_browserguard_health") {
      return jsonRpcResult(id, {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                ok: true,
                service: SERVICE_ID,
                version: SERVICE_VERSION,
                canonicalUrl: CANONICAL_URL,
                tools: TOOL_LIST.length,
                rules: 10,
                pricingUsd: { auditConfig: 0.002, auditDom: 0.002, harden: 0.003, fixtures: 0.002 },
              },
              null,
              2
            ),
          },
        ],
      });
    }

    if (name === "audit_browser_config") {
      if (!args.sample && !args.content) {
        return jsonRpcResult(id, {
          isError: true,
          content: [{ type: "text", text: "Provide content or set sample=true." }],
        });
      }
      const validationErr = args.content ? validateBrowserInput({ content: args.content }) : null;
      if (validationErr) return jsonRpcResult(id, { isError: true, content: [{ type: "text", text: validationErr }] });
      const res = await runWithOptionalX402({
        headers,
        baseUrl,
        pathname: "/api/browser/audit-config",
        amountAtomic: PRICING.auditConfigAtomic,
        description: "AI Browser & Playwright/Puppeteer/CDP security audit",
        runner: async () =>
          args.sample
            ? getSampleBrowserAudit("playwright_cdp_ssrf")
            : auditBrowserInput({ content: args.content, filename: args.filename || "agent_browser.ts", kind: "config" }),
      });
      return jsonRpcResult(id, res);
    }

    if (name === "audit_browser_dom") {
      if (!args.sample && !args.content && !args.url) {
        return jsonRpcResult(id, {
          isError: true,
          content: [{ type: "text", text: "Provide content, url, or set sample=true." }],
        });
      }
      const validationErr = validateBrowserInput({
        ...(args.content !== undefined ? { content: args.content } : {}),
        ...(args.url !== undefined ? { url: args.url } : {}),
      });
      if (validationErr) return jsonRpcResult(id, { isError: true, content: [{ type: "text", text: validationErr }] });
      const res = await runWithOptionalX402({
        headers,
        baseUrl,
        pathname: "/api/browser/audit-dom",
        amountAtomic: PRICING.auditDomAtomic,
        description: "Browser DOM & ARIA indirect prompt injection audit",
        runner: async () => {
          if (args.url) return auditLiveBrowserUrl(args.url);
          if (args.sample) return getSampleBrowserAudit("dom_indirect_injection");
          return auditBrowserInput({ content: args.content, filename: args.filename || "scraped_page.html", kind: "dom" });
        },
      });
      return jsonRpcResult(id, res);
    }

    if (name === "harden_browser_config") {
      if (!args.sample && !args.content) {
        return jsonRpcResult(id, {
          isError: true,
          content: [{ type: "text", text: "Provide content or set sample=true." }],
        });
      }
      const validationErr = args.content ? validateBrowserInput({ content: args.content }) : null;
      if (validationErr) return jsonRpcResult(id, { isError: true, content: [{ type: "text", text: validationErr }] });
      const res = await runWithOptionalX402({
        headers,
        baseUrl,
        pathname: "/api/browser/harden",
        amountAtomic: PRICING.hardenAtomic,
        description: "Deterministic Playwright/Puppeteer/DOM auto-hardening plan",
        runner: async () =>
          args.sample
            ? getSampleHardenPlan("playwright_cdp_ssrf")
            : hardenBrowserConfig({ content: args.content, filename: args.filename || "agent_browser.ts" }),
      });
      return jsonRpcResult(id, res);
    }

    return jsonRpcError(id, -32601, `Unknown tool: ${name}`);
  }

  return jsonRpcError(id, -32601, `Method not found: ${method}`);
}
