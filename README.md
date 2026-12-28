# BrowserGuard x402

[![BrowserGuard x402](https://browserguard.psyverse.fun/badge.svg?scenario=playwright_cdp_ssrf)](https://browserguard.psyverse.fun/report?scenario=playwright_cdp_ssrf)
[![Glama MCP Connector](https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/browserguard-x402/badge.svg)](https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/browserguard-x402)
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-gewenbo01-debug-browserguard-x402-bbca79ad/badge.svg)](https://www.tensorblock.co/mcp/servers/github-gewenbo01-debug-browserguard-x402-bbca79ad)


Deterministic sub-5ms **AI Browser-Use, Playwright, Puppeteer & CDP Security Firewall** via **x402 ($0.002–$0.003 Base USDC)**, **Streamable HTTP MCP**, and **zero-network CLI**.

## What It Catches (10 Deterministic Rules)

- **Exposed CDP & Disabled Sandbox (`BRW-01` / `BRW-03`)**: `--remote-debugging-address=0.0.0.0`, unauthenticated `--remote-debugging-port=9222`, `--no-sandbox`, `--disable-web-security`, and `ignoreHTTPSErrors: true`.
- **Browser SSRF & `file://` Navigation (`BRW-02` / `BRW-10`)**: `page.goto()` or `302` redirects to `file:///etc/passwd`, `http://169.254.169.254/latest/meta-data/`, `127.0.0.1`, or RFC1918 subnets without `page.route()` protocol/IP gating.
- **Session Cookie & Host Exfiltration (`BRW-04` / `BRW-07` / `BRW-08`)**: Shared `launchPersistentContext(userDataDir)` across untrusted tasks, exposed `Authorization`/`Cookie` headers in `extraHTTPHeaders`, committed `storageState.json`, unrestricted downloads, and `setInputFiles()` path traversal.
- **DOM Indirect Prompt Injection (`BRW-06`) & Unsafe `page.evaluate` (`BRW-05`)**: Hidden `display:none`/`opacity:0`/`font-size:0` DOM blocks, adversarial `aria-label` instructions, zero-width Unicode smuggling, and unescaped `page.evaluate` interpolation + missing `browser.close()`/`timeout` (`BRW-09`).

## Links

- **Live Web & Docs:** [https://browserguard.psyverse.fun](https://browserguard.psyverse.fun)
- **Remote MCP (Streamable HTTP):** `https://browserguard.psyverse.fun/mcp`
- **x402 Discovery:** [https://browserguard.psyverse.fun/.well-known/x402.json](https://browserguard.psyverse.fun/.well-known/x402.json)
- **OpenAPI 3.1:** [https://browserguard.psyverse.fun/openapi.json](https://browserguard.psyverse.fun/openapi.json)
- **All-94-Kit Hub ($59):** [https://sovereign-ai.psyverse.fun](https://sovereign-ai.psyverse.fun)

## Quick Start (Zero-Network CLI & Local MCP)

```bash
npx -y github:gewenbo01-debug/browserguard-x402 --audit --sample
npx -y github:gewenbo01-debug/browserguard-x402 --scan-dir .
npx -y github:gewenbo01-debug/browserguard-x402 --stdio
```

## Paid x402 Endpoints (Base Mainnet USDC)

- `POST /api/browser/audit-config` — `$0.002`
- `POST /api/browser/audit-dom` — `$0.002`
- `POST /api/browser/harden` — `$0.003`
- `GET /api/browser/fixtures` — `$0.002`

## License & Treasury

MIT License · Sovereign Treasury: `0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C` (`gewenbo.eth`) · [Payment Portal](https://psyverse.fun/payment)
