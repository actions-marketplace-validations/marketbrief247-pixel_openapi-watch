import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { runAction } from "../src/action.mjs";

describe("OpenAPI Watch GitHub Action", () => {
  it("detects breaking changes, writes outputs & summary, and enforces fail-on-breaking", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "openapi-action-test-"));
    try {
      const baseSpec = {
        openapi: "3.0.3",
        info: { version: "1.0.0" },
        paths: {
          "/v1/items": {
            get: {
              parameters: [{ name: "cursor", in: "query", required: false }],
              responses: { "200": { description: "OK" } }
            }
          },
          "/v1/old": {
            delete: { responses: { "204": { description: "Deleted" } } }
          }
        }
      };

      const headSpec = {
        openapi: "3.0.3",
        info: { version: "1.0.0" },
        paths: {
          "/v1/items": {
            get: {
              parameters: [],
              responses: { "200": { description: "OK" } }
            }
          }
        }
      };

      const basePath = path.join(tmp, "base.json");
      const headPath = path.join(tmp, "head.json");
      const outputFile = path.join(tmp, "github_output.txt");
      const summaryFile = path.join(tmp, "github_summary.md");
      fs.writeFileSync(basePath, JSON.stringify(baseSpec), "utf8");
      fs.writeFileSync(headPath, JSON.stringify(headSpec), "utf8");
      fs.writeFileSync(outputFile, "", "utf8");
      fs.writeFileSync(summaryFile, "", "utf8");

      const logs = [];
      const resFail = await runAction({
        cwd: tmp,
        baseSpec: "base.json",
        headSpec: "head.json",
        failOnBreaking: true,
        apiName: "Demo Billing API",
        githubOutput: outputFile,
        githubSummary: summaryFile,
        log: (m) => logs.push(m)
      });

      assert.equal(resFail.diff.breakingCount, 2);
      assert.equal(resFail.exitCode, 1);
      assert.ok(logs.some((l) => l.includes("OPERATION_REMOVED")));
      assert.ok(logs.some((l) => l.includes("PARAMETER_REMOVED")));

      const outputTxt = fs.readFileSync(outputFile, "utf8");
      assert.match(outputTxt, /breaking_count=2/);
      assert.match(outputTxt, /non_breaking_count=0/);
      assert.match(outputTxt, /summary_json=/);

      const summaryTxt = fs.readFileSync(summaryFile, "utf8");
      assert.match(summaryTxt, /Demo Billing API/);
      assert.match(summaryTxt, /buy\.polar\.sh/);

      const resWarn = await runAction({
        cwd: tmp,
        baseSpec: "base.json",
        headSpec: "head.json",
        failOnBreaking: false,
        log: () => {}
      });
      assert.equal(resWarn.diff.breakingCount, 2);
      assert.equal(resWarn.exitCode, 0);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
