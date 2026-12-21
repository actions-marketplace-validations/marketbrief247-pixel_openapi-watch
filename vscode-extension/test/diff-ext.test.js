const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { diffSpecs } = require("../src/diff");
const { renderDashboardHtml } = require("../src/webview");

describe("OpenAPI Watch VS Code Extension", () => {
  it("detects breaking changes accurately and renders safe CSP dashboard", () => {
    const prevSpec = {
      openapi: "3.0.3",
      info: { version: "1.0.0" },
      paths: {
        "/v1/orders": {
          get: {
            parameters: [{ name: "status", in: "query", required: false }],
            responses: { "200": { description: "OK" } }
          }
        },
        "/v1/legacy": {
          delete: { responses: { "204": { description: "Deleted" } } }
        }
      }
    };

    const nextSpec = {
      openapi: "3.0.3",
      info: { version: "1.0.0" },
      paths: {
        "/v1/orders": {
          get: {
            parameters: [],
            responses: { "200": { description: "OK" } }
          }
        }
      }
    };

    const diff = diffSpecs(prevSpec, nextSpec);
    assert.equal(diff.breakingCount, 2);
    assert.equal(diff.nonBreakingCount, 0);
    const kinds = new Set(diff.breaking.map((c) => c.kind));
    assert.ok(kinds.has("OPERATION_REMOVED"));
    assert.ok(kinds.has("PARAMETER_REMOVED"));

    const html = renderDashboardHtml({
      lastDiff: { ...diff, label: "orders.json (HEAD -> working tree)" },
      feedItems: [
        {
          title: "Cloudflare API: 2 breaking, 10 non-breaking",
          date_published: "2026-12-18T00:00:00Z",
          summary: "AI Brief (HIGH): Operation removed.",
          url: "https://marketbrief247-pixel.github.io/openapi-watch/"
        }
      ],
      feedUpdatedAt: "2026-12-18T00:00:00Z",
      feedSource: "bundled"
    });

    assert.match(html, /Content-Security-Policy/);
    assert.match(html, /OPERATION_REMOVED/);
    assert.match(html, /Detected 2 Breaking Change\(s\) — Automate Alerts with Pro \(\$19\/mo or \$99\/yr\)/);
    assert.match(html, /Upgrade to Pro \(\$19\/mo · \$99\/yr\)/);
    assert.match(html, /buy\.polar\.sh/);

    const idleHtml = renderDashboardHtml({ lastDiff: null, feedItems: [] });
    assert.match(idleHtml, /OpenAPI Watch Pro \(\$19\/mo or \$99\/yr\)/);
  });
});
