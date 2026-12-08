import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const folder = fileURLToPath(new URL('.', import.meta.url));
const target = resolve(process.argv[2] ?? join(folder, 'out', 'changeus.mcpb'));
const stage = await mkdtemp(join(tmpdir(), 'changeus-mcpb-'));
try {
  const result = await build({
    absWorkingDir: folder, entryPoints: ['bridge.cjs'], outfile: join(stage, 'bridge.cjs'),
    target: 'node22', platform: 'node', format: 'cjs', bundle: true, minify: true, metafile: true,
  });
  await copyFile(join(folder, 'manifest.json'), join(stage, 'manifest.json'));
  const licenses = [];
  const packages = new Set(Object.keys(result.metafile.inputs).map(input =>
    input.match(/(?:^|.*\/)node_modules\/((?:@[^/]+\/)?[^/]+)\//)?.[1]).filter(Boolean));
  for (const pkg of [...packages].sort()) {
    const root = join(folder, 'node_modules', pkg);
    const info = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
    const { readdir } = await import('node:fs/promises');
    const files = (await readdir(root)).filter(f => /^(licen[cs]e|copying|notice)([.-].*)?$/i.test(f));
    licenses.push(pkg + ' ' + info.version + ' (' + info.license + ')');
    for (const file of files) licenses.push(await readFile(join(root, file), 'utf8'));
  }
  await writeFile(join(stage, 'THIRD-PARTY-NOTICES.txt'), licenses.join('\n\n'));
  const zip = join(stage, 'changeus.mcpb');
  execFileSync('zip', ['-q', '-X', zip, 'manifest.json', 'bridge.cjs', 'THIRD-PARTY-NOTICES.txt'], { cwd: stage });
  await mkdir(resolve(target, '..'), {recursive: true});
  await copyFile(zip, target);
  console.log(target);
} finally {
  await rm(stage, { recursive: true, force: true });
}
