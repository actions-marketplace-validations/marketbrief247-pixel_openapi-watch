const vscode = require("vscode");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { diffSpecs } = require("./src/diff");
const { renderDashboardHtml } = require("./src/webview");

const LIVE_FEED_URL = "https://marketbrief247-pixel.github.io/openapi-watch/feed.json";

let feedData = { items: [], updated_at: "unknown" };
let feedSource = "bundled";
let lastDiff = null;
let statusBarItem;
let dashboardPanel;

function loadBundledFeed(extensionPath) {
  const bundledPath = path.join(extensionPath, "data", "feed.json");
  feedData = JSON.parse(fs.readFileSync(bundledPath, "utf8"));
  feedSource = "bundled";
}

async function refreshLiveFeed() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(LIVE_FEED_URL, {
      headers: { "User-Agent": "openapi-watch-vscode/0.1.0" },
      signal: controller.signal
    });
    if (!res.ok) return false;
    const json = await res.json();
    if (json && Array.isArray(json.items)) {
      feedData = json;
      feedSource = "live";
      return true;
    }
    return false;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function updateDashboard() {
  if (!dashboardPanel) return;
  dashboardPanel.webview.html = renderDashboardHtml({
    lastDiff,
    feedItems: feedData.items || [],
    feedUpdatedAt: feedData.updated_at || "unknown",
    feedSource
  });
}

function showDiffSummaryToast(diff, label) {
  if (diff.breakingCount > 0) {
    vscode.window
      .showWarningMessage(
        `OpenAPI Watch (${label}): ${diff.breakingCount} BREAKING and ${diff.nonBreakingCount} non-breaking change(s) detected.`,
        "Open Dashboard"
      )
      .then((choice) => {
        if (choice === "Open Dashboard") {
          vscode.commands.executeCommand("openapiWatch.openDashboard");
        }
      });
  } else {
    vscode.window.showInformationMessage(
      `OpenAPI Watch (${label}): 0 breaking changes (${diff.nonBreakingCount} non-breaking).`
    );
  }
}

function openOrRevealDashboard() {
  if (!dashboardPanel) {
    dashboardPanel = vscode.window.createWebviewPanel(
      "openapiWatchDashboard",
      "OpenAPI Watch Dashboard",
      vscode.ViewColumn.One,
      { enableScripts: true }
    );
    dashboardPanel.webview.onDidReceiveMessage((msg) => {
      if (msg.command === "diffCurrentVsGitHead") {
        vscode.commands.executeCommand("openapiWatch.diffCurrentVsGitHead");
      } else if (msg.command === "diffTwoSpecs") {
        vscode.commands.executeCommand("openapiWatch.diffTwoSpecs");
      } else if (msg.command === "refreshFeed") {
        vscode.commands.executeCommand("openapiWatch.refreshFeed");
      } else if (msg.command === "openExternal" && msg.url) {
        vscode.env.openExternal(vscode.Uri.parse(msg.url));
      }
    });
    dashboardPanel.onDidDispose(() => {
      dashboardPanel = undefined;
    });
  }
  updateDashboard();
  dashboardPanel.reveal(vscode.ViewColumn.One);
}

function activate(context) {
  loadBundledFeed(context.extensionPath);

  statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 90);
  statusBarItem.command = "openapiWatch.openDashboard";
  statusBarItem.text = "$(radio-tower) OpenAPI Watch";
  statusBarItem.tooltip = "Open OpenAPI Watch breaking-change diff & 22-API live monitor.";
  statusBarItem.show();

  const openDashboardCmd = vscode.commands.registerCommand("openapiWatch.openDashboard", openOrRevealDashboard);

  const diffCurrentCmd = vscode.commands.registerCommand("openapiWatch.diffCurrentVsGitHead", () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.uri.scheme !== "file") {
      vscode.window.showInformationMessage("Open an OpenAPI/Swagger JSON file first to diff against Git HEAD.");
      return;
    }
    const filePath = editor.document.fileName;
    const fileDir = path.dirname(filePath);
    let currentSpec;
    try {
      currentSpec = JSON.parse(editor.document.getText());
    } catch (err) {
      vscode.window.showErrorMessage(`OpenAPI Watch requires a valid JSON spec: ${err.message}`);
      return;
    }

    try {
      const repoRoot = execFileSync("git", ["rev-parse", "--show-toplevel"], {
        cwd: fileDir,
        encoding: "utf8"
      }).trim();
      const relPosixPath = path.relative(repoRoot, filePath).split(path.sep).join("/");
      const headRaw = execFileSync("git", ["show", `HEAD:${relPosixPath}`], {
        cwd: repoRoot,
        encoding: "utf8",
        maxBuffer: 25 * 1024 * 1024
      });
      const prevSpec = JSON.parse(headRaw);
      const diff = diffSpecs(prevSpec, currentSpec);
      lastDiff = { ...diff, label: `${path.basename(filePath)} (HEAD -> working tree)` };
      updateDashboard();
      showDiffSummaryToast(diff, path.basename(filePath));
    } catch (err) {
      vscode.window.showErrorMessage(`OpenAPI Watch Git HEAD diff failed: ${err.message}`);
    }
  });

  const diffTwoCmd = vscode.commands.registerCommand("openapiWatch.diffTwoSpecs", async () => {
    const basePick = await vscode.window.showOpenDialog({
      title: "Select BASE (older) OpenAPI JSON spec",
      canSelectMany: false,
      filters: { JSON: ["json"] }
    });
    if (!basePick || basePick.length === 0) return;

    const headPick = await vscode.window.showOpenDialog({
      title: "Select HEAD (newer) OpenAPI JSON spec",
      canSelectMany: false,
      filters: { JSON: ["json"] }
    });
    if (!headPick || headPick.length === 0) return;

    try {
      const prevSpec = JSON.parse(fs.readFileSync(basePick[0].fsPath, "utf8"));
      const nextSpec = JSON.parse(fs.readFileSync(headPick[0].fsPath, "utf8"));
      const diff = diffSpecs(prevSpec, nextSpec);
      const label = `${path.basename(basePick[0].fsPath)} -> ${path.basename(headPick[0].fsPath)}`;
      lastDiff = { ...diff, label };
      openOrRevealDashboard();
      showDiffSummaryToast(diff, label);
    } catch (err) {
      vscode.window.showErrorMessage(`OpenAPI Watch failed to compare specs: ${err.message}`);
    }
  });

  const refreshFeedCmd = vscode.commands.registerCommand("openapiWatch.refreshFeed", async () => {
    const ok = await refreshLiveFeed();
    updateDashboard();
    vscode.window.showInformationMessage(
      ok ? "OpenAPI Watch: Live 22-API feed refreshed." : "OpenAPI Watch: Could not reach live feed; showing bundled snapshot."
    );
  });

  const autoRefresh = vscode.workspace.getConfiguration("openapiWatch").get("autoRefreshFeed", true);
  if (autoRefresh) {
    refreshLiveFeed().then((ok) => {
      if (ok) updateDashboard();
    });
  }

  context.subscriptions.push(statusBarItem, openDashboardCmd, diffCurrentCmd, diffTwoCmd, refreshFeedCmd);
}

function deactivate() {}

module.exports = {
  activate,
  deactivate
};
