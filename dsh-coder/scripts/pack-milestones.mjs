import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { cp, mkdir, readFile, mkdtemp, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const root = fileURLToPath(new URL('../', import.meta.url))
const npmCli = process.env.npm_execpath
if (!npmCli) throw new Error('Run with npm run pack:milestones')
const command = (args, cwd = root, env = {}) => {
  const result = spawnSync(process.execPath, args, { cwd, env: { ...process.env, ...env }, stdio: 'inherit' })
  if (result.status !== 0) throw new Error('Build/pack failed')
}
const artifacts = join(root, 'artifacts'); await mkdir(artifacts, { recursive: true })
const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
for (const milestone of ['0.1', '0.2']) {
  command(['scripts/build.mjs'], root, { DSH_CODER_MILESTONE: milestone })
  const stage = await mkdtemp(join(tmpdir(), `dsh-coder-pack-${milestone}-`))
  for (const path of ['lib', 'cordis.patch.yml', 'README.md', 'LICENSE', 'THIRD_PARTY_NOTICES.md', 'docs', 'examples']) await cp(join(root, path), join(stage, path), { recursive: true })
  const { devDependencies, scripts, ...published } = manifest
  await writeFile(join(stage, 'package.json'), JSON.stringify({ ...published, version: `${milestone}.0` }, null, 2) + '\n')
  command([npmCli, 'pack', '--pack-destination', artifacts], stage)
  // Keep the inspected staging directory for reproducibility; it contains only project-owned artifacts.
  console.log(`Packed ${milestone}.0 from ${stage}`)
}
const sums = await Promise.all(['0.1.0', '0.2.0'].map(async version => {
  const filename = `dsh-coder-${version}.tgz`
  return `${createHash('sha256').update(await readFile(join(artifacts, filename))).digest('hex')}  ${filename}`
}))
await writeFile(join(artifacts, 'SHA256SUMS'), sums.join('\n') + '\n')
