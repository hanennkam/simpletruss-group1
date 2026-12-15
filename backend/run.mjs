// Compiles and runs the Java backend. No Maven/Gradle: just javac and java from a JDK 21+.
//   node run.mjs serve [--seed]   node run.mjs test   node run.mjs build   node run.mjs setup
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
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

// The one library the backend uses: the MySQL driver. Downloaded once into lib/ (not committed), checked
// against the SHA-1 that Maven Central publishes next to it.
const DRIVER = { version: '26.10.0', dir: 'https://repo1.maven.org/maven2/com/mysql/mysql-connector-j' };
const driverJar = path.join(root, 'lib', `mysql-connector-j-${DRIVER.version}.jar`);

async function setup() {
  if (existsSync(driverJar)) return;
  const url = `${DRIVER.dir}/${DRIVER.version}/mysql-connector-j-${DRIVER.version}.jar`;
  console.log(`Downloading the MySQL driver (one time): ${url}`);
  const [jar, sha1] = await Promise.all([fetch(url), fetch(`${url}.sha1`)]);
  if (!jar.ok || !sha1.ok) throw new Error(`Download failed (${jar.status})`);
  const bytes = Buffer.from(await jar.arrayBuffer());
  const expected = (await sha1.text()).trim();
  if (createHash('sha1').update(bytes).digest('hex') !== expected) throw new Error('Driver checksum does not match');
  mkdirSync(path.dirname(driverJar), { recursive: true });
  writeFileSync(driverJar, bytes);
}

function run(jdk, outDir, mainClass, args) {
  const libDir = path.join(root, 'lib');
  const jars = existsSync(libDir) ? readdirSync(libDir).filter((f) => f.endsWith('.jar')).map((f) => path.join(libDir, f)) : [];
  const classpath = [path.join(root, outDir), ...jars].join(path.delimiter);
  const schema = `-Dsmartdesk.schema=${path.join(root, 'db', 'schema.sql')}`;
  const child = spawn(jdk.java, [schema, '-cp', classpath, mainClass, ...args], { stdio: 'inherit' });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
  child.on('exit', (code) => process.exit(code ?? 0));
}

const [command = 'serve', ...args] = process.argv.slice(2);
const jdk = findJdk();
if (command === 'setup') {
  await setup();
  console.log('MySQL driver is ready');
} else if (command === 'test') {
  compile(jdk, 'out/test', [...sources('src/main/java'), ...sources('src/test/java')]);
  run(jdk, 'out/test', 'smartdesk.RunTests', args);
} else {
  compile(jdk, 'out/main', sources('src/main/java'));
  if (command === 'serve') {
    if (process.env.STORAGE !== 'memory') await setup();
    run(jdk, 'out/main', 'smartdesk.Main', args);
  }
  else console.log('Java backend compiled');
}
