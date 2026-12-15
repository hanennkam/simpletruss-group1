// Compiles and runs the Java backend. No Maven/Gradle: just javac and java from a JDK 21+.
//   node run.mjs serve [--seed]   node run.mjs test   node run.mjs build
import { spawn, spawnSync } from 'node:child_process';
import { readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const exe = process.platform === 'win32' ? '.exe' : '';

// Where a JDK may be: JAVA_HOME, the PATH, or the one bundled with Android Studio / IntelliJ / Homebrew.
function findJdk() {
  const places = [
    process.env.JAVA_HOME && path.join(process.env.JAVA_HOME, 'bin'),
    '',
    '/opt/homebrew/opt/openjdk/bin',
    '/usr/local/opt/openjdk/bin',
    '/Applications/Android Studio.app/Contents/jbr/Contents/Home/bin',
    '/Applications/IntelliJ IDEA.app/Contents/jbr/Contents/Home/bin',
    '/Applications/IntelliJ IDEA CE.app/Contents/jbr/Contents/Home/bin',
    'C:\\Program Files\\Android\\Android Studio\\jbr\\bin',
  ].filter((p) => typeof p === 'string');

  for (const dir of places) {
    const javac = path.join(dir, `javac${exe}`);
    const out = spawnSync(javac, ['-version'], { encoding: 'utf8' });
    const major = Number(/javac (\d+)/.exec(out.stdout ?? '')?.[1]);
    if (out.status === 0 && major >= 21) return { javac, java: path.join(dir, `java${exe}`) };
  }
  console.error('No JDK 21+ found. Install one (https://adoptium.net) or set JAVA_HOME.');
  process.exit(1);
}

const sources = (dir) =>
  readdirSync(path.join(root, dir), { recursive: true })
    .filter((f) => f.endsWith('.java'))
    .map((f) => path.join(root, dir, f));

function compile(jdk, outDir, files) {
  rmSync(path.join(root, outDir), { recursive: true, force: true });
  const result = spawnSync(jdk.javac, ['--release', '21', '-Xlint:all', '-d', path.join(root, outDir), ...files], {
    stdio: 'inherit',
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function run(jdk, outDir, mainClass, args) {
  const child = spawn(jdk.java, ['-cp', path.join(root, outDir), mainClass, ...args], { stdio: 'inherit' });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
  child.on('exit', (code) => process.exit(code ?? 0));
}

const [command = 'serve', ...args] = process.argv.slice(2);
const jdk = findJdk();
if (command === 'test') {
  compile(jdk, 'out/test', [...sources('src/main/java'), ...sources('src/test/java')]);
  run(jdk, 'out/test', 'smartdesk.RunTests', args);
} else {
  compile(jdk, 'out/main', sources('src/main/java'));
  if (command === 'serve') run(jdk, 'out/main', 'smartdesk.Main', args);
  else console.log('Java backend compiled');
}
