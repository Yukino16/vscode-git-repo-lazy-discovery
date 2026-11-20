"use strict";

const childProcess = require("child_process");
const fs = require("fs");
const path = require("path");
const vscode = require("vscode");

function activate(context) {
  const output = vscode.window.createOutputChannel("Git Repo Lazy Discovery");
  const pendingRoots = new Set();

  function config() {
    return vscode.workspace.getConfiguration("gitRepoLazyDiscovery");
  }

  function trace(message) {
    output.appendLine(message);
  }

  function getBlacklistPatterns(configuration) {
    const entries = configuration.get("blacklist", []);
    const patterns = [];
    for (const entry of Array.isArray(entries) ? entries : []) {
      if (typeof entry !== "string" || entry.length === 0) {
        continue;
      }

      try {
        patterns.push(new RegExp(entry));
      } catch (error) {
        trace(`Invalid blacklist pattern ${JSON.stringify(entry)}: ${String(error)}`);
      }
    }
    return patterns;
  }

  function matchesBlacklist(targetPath, patterns) {
    const normalizedPath = targetPath.split(path.sep).join("/");
    return patterns.some((pattern) => pattern.test(normalizedPath));
  }

  async function normalizeFsPath(targetPath) {
    try {
      return await fs.promises.realpath(targetPath);
    } catch {
      return path.resolve(targetPath);
    }
  }

  async function getGitApi() {
    const extension = vscode.extensions.getExtension("vscode.git");
    if (!extension) {
      trace("vscode.git extension is not available.");
      return undefined;
    }

    if (!extension.isActive) {
      try {
        await extension.activate();
      } catch (error) {
        trace(`Failed to activate vscode.git: ${String(error)}`);
        return undefined;
      }
    }

    if (!extension.exports || typeof extension.exports.getAPI !== "function") {
      trace("vscode.git extension exports are not ready.");
      return undefined;
    }

    try {
      return extension.exports.getAPI(1);
    } catch (error) {
      trace(`Failed to get vscode.git API: ${String(error)}`);
      return undefined;
    }
  }

  function gitRevParseTopLevel(filePath) {
    return new Promise((resolve) => {
      childProcess.execFile(
        "git",
        ["rev-parse", "--show-toplevel"],
        { cwd: path.dirname(filePath) },
        async (error, stdout, stderr) => {
          if (error) {
            if (error.code === "ENOENT") {
              trace(`[git] Executable not found on remote host: git`);
            } else {
              const details = (stderr || error.message || "").trim();
              trace(`[git] rev-parse failed for ${filePath}: ${details || String(error)}`);
            }
            resolve(undefined);
            return;
          }

          const root = stdout.trim();
          if (!root) {
            trace(`[git] rev-parse returned empty output for ${filePath}`);
          }
          resolve(root ? normalizeFsPath(root) : undefined);
        }
      );
    });
  }

  async function getOpenRepositoryRoots() {
    const git = await getGitApi();
    if (!git || !Array.isArray(git.repositories)) {
      return new Set();
    }

    const roots = await Promise.all(
      git.repositories.map(async (repo) => {
        const rootUri = repo?.rootUri;
        if (!rootUri || rootUri.scheme !== "file") {
          return undefined;
        }

        return normalizeFsPath(rootUri.fsPath);
      })
    );

    return new Set(roots.filter(Boolean));
  }

  async function openRepositoryForDocument(document, source) {
    if (!document || document.uri.scheme !== "file") {
      return;
    }

    const configuration = config();
    if (!configuration.get("enabled", true)) {
      return;
    }

    const filePath = document.uri.fsPath;
    const blacklist = getBlacklistPatterns(configuration);
    if (matchesBlacklist(filePath, blacklist)) {
      trace(`[${source}] File matched blacklist: ${filePath}`);
      return;
    }

    const repoRoot = await gitRevParseTopLevel(filePath);

    if (!repoRoot) {
      trace(`[${source}] No repository for ${filePath}`);
      return;
    }

    if (matchesBlacklist(repoRoot, blacklist)) {
      trace(`[${source}] Repository matched blacklist: ${repoRoot}`);
      return;
    }

    const openRoots = await getOpenRepositoryRoots();
    if (openRoots.has(repoRoot)) {
      trace(`[${source}] Repository already open: ${repoRoot}`);
      return;
    }

    if (pendingRoots.has(repoRoot)) {
      trace(`[${source}] Repository open already pending: ${repoRoot}`);
      return;
    }

    pendingRoots.add(repoRoot);
    trace(`[${source}] Opening repository: ${repoRoot}`);

    try {
      await vscode.commands.executeCommand("git.openRepository", repoRoot);
      trace(`[${source}] Opened repository: ${repoRoot}`);
    } catch (error) {
      trace(`[${source}] Failed to open repository ${repoRoot}: ${String(error)}`);
    } finally {
      pendingRoots.delete(repoRoot);
    }
  }

  async function scanCurrentFile() {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      trace("[manual] No active editor.");
      return;
    }

    await openRepositoryForDocument(editor.document, "manual");
  }

  context.subscriptions.push(output);
  context.subscriptions.push(
    vscode.commands.registerCommand("gitRepoLazyDiscovery.scanCurrentFile", scanCurrentFile)
  );
  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument((document) => {
      void openRepositoryForDocument(document, "open");
    })
  );
  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor((editor) => {
      if (editor) {
        void openRepositoryForDocument(editor.document, "active");
      }
    })
  );

  if (vscode.window.activeTextEditor) {
    void openRepositoryForDocument(vscode.window.activeTextEditor.document, "startup");
  }
}

function deactivate() {}

module.exports = {
  activate,
  deactivate
};
