import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [maj = 0, min = 0, pat = 0] = process.versions.node.split('.').map(Number);
const isSupported =
  maj > 22 || (maj === 22 && (min > 23 || (min === 23 && pat >= 4)));

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const dotNodeDir = path.resolve(scriptsDir, '..', '..', '.node');

function findPortableNode() {
  const preferred = path.join(dotNodeDir, 'node-v24.24.0-win-x64', 'node.exe');
  if (existsSync(preferred)) {
    return preferred;
  }
  if (!existsSync(dotNodeDir)) {
    return null;
  }
  const entries = readdirSync(dotNodeDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && /^node-v24/i.test(d.name))
    .map((d) => d.name)
    .sort()
    .reverse();

  for (const dirName of entries) {
    const winCandidate = path.join(dotNodeDir, dirName, 'node.exe');
    if (existsSync(winCandidate)) {
      return winCandidate;
    }
    const posixCandidate = path.join(dotNodeDir, dirName, 'bin', 'node');
    if (existsSync(posixCandidate)) {
      return posixCandidate;
    }
  }

  const directExe = path.join(dotNodeDir, 'node.exe');
  if (existsSync(directExe)) {
    return directExe;
  }
  return null;
}

const portableNodeExe = isSupported ? null : findPortableNode();
const nodeExe = isSupported ? process.execPath : portableNodeExe;

if (!nodeExe) {
  console.error(
    `Node >= 22.23.4 is required (active: v${process.versions.node}), and no portable Node 24 binary was found in ${dotNodeDir}.`
  );
  process.exit(1);
}

if (!process.argv[2]) {
  console.error('Usage: node scripts/run-with-node.mjs <script> [args...]');
  process.exit(1);
}

const env = { ...process.env };
if (!isSupported && portableNodeExe) {
  const portableDir = path.dirname(portableNodeExe);
  const pathKeys = Object.keys(env).filter((k) => k.toLowerCase() === 'path');
  if (pathKeys.length === 0) {
    env.PATH = portableDir;
  } else {
    for (const k of pathKeys) {
      env[k] = env[k] ? `${portableDir}${path.delimiter}${env[k]}` : portableDir;
    }
  }
  env.npm_node_execpath = portableNodeExe;
}

const target = path.resolve(process.cwd(), process.argv[2]);
const rest = process.argv.slice(3);

const child = spawn(nodeExe, [target, ...rest], {
  stdio: 'inherit',
  env,
});

const forwardSignal = (sig) => {
  if (!child.killed) {
    try {
      child.kill(sig);
    } catch {
      // Child already exited
    }
  }
};

process.on('SIGINT', () => forwardSignal('SIGINT'));
process.on('SIGTERM', () => forwardSignal('SIGTERM'));

child.on('error', (err) => {
  console.error(`Failed to launch ${nodeExe}: ${err.message}`);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.exit(1);
  }
  process.exit(code ?? 1);
});
