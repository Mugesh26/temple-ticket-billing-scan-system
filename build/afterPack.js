const fs = require('fs');
const path = require('path');

/**
 * Resolve a package directory by walking up node_modules from startDir up to rootDir.
 */
function resolvePackageDir(pkgName, startDir, rootDir) {
  let current = startDir;
  while (true) {
    const candidate = path.join(current, 'node_modules', pkgName);
    if (fs.existsSync(path.join(candidate, 'package.json'))) {
      return candidate;
    }
    if (current === rootDir || path.dirname(current) === current) {
      break;
    }
    current = path.dirname(current);
  }
  return null;
}

/**
 * Copy all runtime dependencies (and optional extra packages) into the packaged app.
 * Fixes electron-builder missing hoisted/nested dependencies and stripped server/node_modules.
 */
function copyRuntimeDeps(srcPkgRoot, destAppSubdir, appDir, extraPackages = []) {
  const pkgJsonPath = path.join(srcPkgRoot, 'package.json');
  if (!fs.existsSync(pkgJsonPath)) return 0;

  const rootPkg = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
  const initialDeps = [
    ...Object.keys(rootPkg.dependencies || {}),
    ...extraPackages
  ];

  const queue = initialDeps.map(name => ({ name, fromDir: srcPkgRoot }));
  const visited = new Set();
  const destNodeModules = path.join(appDir, destAppSubdir, 'node_modules');
  let copiedCount = 0;

  while (queue.length > 0) {
    const { name, fromDir } = queue.shift();
    const resolvedDir = resolvePackageDir(name, fromDir, srcPkgRoot);
    if (!resolvedDir || visited.has(resolvedDir)) continue;
    visited.add(resolvedDir);

    // Compute relative path inside node_modules so nested node_modules keep their nesting
    const relFromRoot = path.relative(path.join(srcPkgRoot, 'node_modules'), resolvedDir);
    const destDir = path.join(destNodeModules, relFromRoot);

    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(path.dirname(destDir), { recursive: true });
      fs.cpSync(resolvedDir, destDir, { recursive: true, dereference: true });
      copiedCount++;
    }

    try {
      const depPkg = JSON.parse(fs.readFileSync(path.join(resolvedDir, 'package.json'), 'utf8'));
      const subDeps = {
        ...(depPkg.dependencies || {}),
        ...(depPkg.optionalDependencies || {})
      };
      for (const subName of Object.keys(subDeps)) {
        queue.push({ name: subName, fromDir: resolvedDir });
      }
    } catch (_) {
      // Ignore malformed package.json
    }
  }

  return copiedCount;
}

exports.default = async function afterPack(context) {
  const projectDir = context.packager.projectDir;
  const appDir = path.join(context.appOutDir, 'resources', 'app');

  const rootCopied = copyRuntimeDeps(projectDir, '.', appDir);
  const serverCopied = copyRuntimeDeps(path.join(projectDir, 'server'), 'server', appDir, ['pg-mem']);

  // Ensure build/icon.ico is available inside packaged app for BrowserWindow & Tray
  const srcIcon = path.join(projectDir, 'build', 'icon.ico');
  const destIcon = path.join(appDir, 'build', 'icon.ico');
  if (fs.existsSync(srcIcon) && !fs.existsSync(destIcon)) {
    fs.mkdirSync(path.dirname(destIcon), { recursive: true });
    fs.copyFileSync(srcIcon, destIcon);
  }

  console.log(`  • afterPack: ensured ${rootCopied} root deps, ${serverCopied} server deps, and build/icon.ico`);
};
