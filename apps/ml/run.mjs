import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const mode = process.argv[2] || 'dev';

function resolvePython() {
  const candidates =
    process.platform === 'win32'
      ? [join(__dirname, '.venv', 'Scripts', 'python.exe'), 'python']
      : [join(__dirname, '.venv', 'bin', 'python'), 'python3', 'python'];

  for (const candidate of candidates) {
    if (candidate.includes('.venv')) {
      if (existsSync(candidate)) return candidate;
    } else {
      return candidate;
    }
  }
  return 'python';
}

const python = resolvePython();
const artifactPath = join(__dirname, 'artifacts', 'recipe_ranker.joblib');

if (mode === 'train') {
  const res = spawnSync(python, ['train.py'], { cwd: __dirname, stdio: 'inherit' });
  process.exit(res.status ?? 0);
}

if (mode === 'test') {
  const res = spawnSync(python, ['test_service.py'], { cwd: __dirname, stdio: 'inherit' });
  process.exit(res.status ?? 0);
}

// Auto-train if model artifact is missing (e.g., fresh clone)
if (!existsSync(artifactPath)) {
  console.log('[ml] Model artifact not found. Training LightGBM model first...');
  const trainRes = spawnSync(python, ['train.py'], { cwd: __dirname, stdio: 'inherit' });
  if (trainRes.status !== 0) {
    process.exit(trainRes.status ?? 1);
  }
}

const port = process.env.ML_PORT || '8000';
const uvicornArgs = ['-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', port];
if (process.env.ML_RELOAD === 'true') {
  uvicornArgs.push('--reload');
}
const child = spawn(python, uvicornArgs, { cwd: __dirname, stdio: 'inherit' });

const shutdown = (signal) => {
  if (!child.killed) {
    child.kill(signal);
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
