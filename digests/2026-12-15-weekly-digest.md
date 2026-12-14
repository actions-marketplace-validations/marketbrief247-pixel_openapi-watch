---
title: "25 Silent Breaking API Changes in 8 Days: What Our Daily OpenAPI Diffs Caught Across Cloudflare, Jira, GitHub & Vercel"
published: true
tags: ["openapi", "api", "devops", "backend"]
canonical_url: https://marketbrief247-pixel.github.io/openapi-watch/
description: "Real diffs from 22 public OpenAPI specs (11,374 endpoints): 23 breaking changes in Cloudflare API without a version bump, plus Jira, GitHub REST, Vercel, and Supabase updates."
---

If you rely on `info.version` in an OpenAPI spec—or wait for a major release announcement—to catch breaking API changes, you are going to miss them.

Over the past 8 days (December 7–14 UTC), [OpenAPI Watch](https://marketbrief247-pixel.github.io/openapi-watch/) polled **22 major developer and SaaS OpenAPI specs (11,374 endpoints)** daily. Across **25 recorded spec diffs**, it caught **25 breaking changes**—and **none of them bumped a major semantic version**.

Here is the concrete breakdown of what actually changed in production specs this week, what broke silently, and how to catch these changes before your SDKs or production integrations fail.

---

## 1. Cloudflare API: 23 Breaking Changes Across 6 Updates (Version Locked at `4.0.0`)

Every single Cloudflare OpenAPI diff we recorded between Dec 7 and Dec 14 kept `info.version` at **`4.0.0 -> 4.0.0`**, yet **23 breaking changes** landed across six separate updates:

### Dec 14 (`RISK: HIGH`) — 5 Operations Removed (`OPERATION_REMOVED`)
- `PUT /accounts/{account_id}/resource-library/applications/{id}/tags`
- `POST /v1/verify`
- `GET /v2/domainTemplates/providers/{provider}/services/{service}`
- `GET /v2/provconf/{provider}/{service}/{account}`
- `GET /v2/{domain}/settings`

*(Note: new Domain Connect endpoints were added under `/dns/domainconnect/v2/...` in the same diff, while the unprefixed `/v2/...` routes were dropped from the spec. Regenerated typed SDKs will immediately lose those methods.)*

### Dec 11 (`RISK: HIGH`) — Gateway CA Certificate Delete Route Replaced
- Removed: `DELETE /accounts/{account_id}/access/gateway_ca/{certificate_id}`
- Added: `DELETE /accounts/{account_id}/access/gateway_ca`

Any client or IaC/cleanup script calling the certificate-ID path route sees a breaking signature change when regenerating clients from the spec.

### Dec 10 (`RISK: HIGH`) — 7 Request Properties Removed from AI Gateway Provider Configs
On `POST /accounts/{account_id}/ai-gateway/gateways/{gateway_id}/provider_configs`, seven `requestBody` properties were removed in one update:
- `alias`, `default_config`, `provider_slug`, `rate_limit`, `rate_limit_period`, `secret`, `secret_id`

### Dec 8–9 — Queues & Workers Observability Schema Removals
- **Dec 9**: `requestBody.settings.observability.agents` removed from both `PATCH /accounts/{account_id}/workers/scripts/{script_name}/settings` and the dispatch-namespace variant.
- **Dec 8**: `delivery_delay`, `delivery_paused`, and `message_retention_period` removed from `requestBody.settings` on both `PUT` and `PATCH /accounts/{account_id}/queues/{queue_id}`.

### Dec 7 — Access `revoke_user` Query Parameter Removed
- Removed `query:devices` from `POST /accounts/{account_id}/access/organizations/revoke_user` and `/{account_or_zone}/{account_or_zone_id}/access/organizations/revoke_user`.

---

## 2. Jira Cloud REST API: 2 Silent Breaking Changes

Jira's snapshot-versioned OpenAPI spec shipped two breaking changes without a major version transition:
- **Dec 10 (`ENUM_NARROWED`)**: `POST /rest/api/3/project` narrowed `requestBody.projectTemplateKey`, removing `com.atlassian.servicedesk:simplified-it-service-management-operations`.
- **Dec 8 (`PARAMETER_REMOVED`)**: `GET /rest/api/3/workflow/rule/config` removed query parameter `draft`.

If you have automated project provisioning or strict request validation generated from Jira's OpenAPI schema, narrowed enums like this silently break CI or runtime requests.

---

## 3. Notable Non-Breaking Schema Additions (Also Unversioned)

Even non-breaking updates highlight upcoming platform capabilities days before blog posts circulate:
- **GitHub REST API (`1.1.4 -> 1.1.4`)**: Added `POST /repos/{owner}/{repo}/code-scanning/agentic-autofixes` and full CRUD endpoints under `/repos/{owner}/{repo}/pulls/{pull_number}/artifacts/{identifier}`, plus `budget_thresholds` on org billing budgets.
- **Vercel REST API (`0.0.1 -> 0.0.1`, 6 updates)**: Added `privatelink` networking endpoints, `rolling-release` health checks, `security/firewall/team-config`, and `security/page-integrity` inventory/approval routes.
- **Supabase Management API (`1.0.0 -> 1.0.0`)**: Added `source_sha256` and `forceBundle` to Edge Function deploy and management endpoints.

---

## Why Spec Version Numbers Aren't Enough

Across all 25 diffs this week, **zero** providers changed their semantic major version in `info.version`. For API consumers using OpenAPI code generators (`openapi-typescript`, `orval`, `openapi-generator`, `fern`, etc.) or strict contract tests, structural AST/path diffing is the only reliable way to detect:
1. Removed operations or narrowed enums before SDK regeneration fails compilation.
2. Dropped request properties before client payloads return `400 Bad Request`.
3. Subtle type changes (like OpenAPI 3.1 nullable type arrays collapsing from `["string", "null"]` to `"string"`).

## Subscribe Free or Monitor Your Own APIs

- **Live Web Digest & Searchable Diffs (Free)**: [OpenAPI Watch](https://marketbrief247-pixel.github.io/openapi-watch/)
- **RSS / JSON Feed**: [rss.xml](https://marketbrief247-pixel.github.io/openapi-watch/rss.xml) · [feed.json](https://marketbrief247-pixel.github.io/openapi-watch/feed.json)
- **Open-Source Repo**: [marketbrief247-pixel/openapi-watch](https://github.com/marketbrief247-pixel/openapi-watch)
- **Want custom private/vendor OpenAPI specs + Slack/Discord alerts + AI migration briefs?** Check out [OpenAPI Watch Pro ($19/mo or $99/yr)](https://buy.polar.sh/polar_cl_EFBV7sfR2NgpfTnptbOss4zg38AHsuC1gslO01A4GO8).
