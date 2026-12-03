import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, mkdtemp, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const root = fileURLToPath(new URL('../', import.meta.url))
const npmCli = process.env.npm_execpath
if (!npmCli) throw new Error('Run with npm run pack:current')
const command = (args, cwd = root) => {
  const result = spawnSync(process.execPath, args, { cwd, env: { ...process.env, DSH_CODER_MILESTONE: '0.2' }, stdio: 'inherit' })
  if (result.status !== 0) throw new Error('Build/pack failed')
}
const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const lock = JSON.parse(await readFile(join(root, 'package-lock.json'), 'utf8'))
if (manifest.version !== lock.version || manifest.version !== lock.packages[''].version) throw new Error('Package and lock versions must match')
const artifacts = join(root, 'artifacts'); await mkdir(artifacts, { recursive: true })
command(['scripts/build.mjs'])
const stage = await mkdtemp(join(tmpdir(), `dsh-coder-${manifest.version}-`))
for (const path of manifest.files) await cp(join(root, path), join(stage, path), { recursive: true })
const { devDependencies, scripts, ...published } = manifest
await writeFile(join(stage, 'package.json'), JSON.stringify(published, null, 2) + '\n')
command([npmCli, 'pack', '--pack-destination', artifacts], stage)
const filename = `${manifest.name}-${manifest.version}.tgz`
console.log(`Packed ${manifest.version}: ${join(artifacts, filename)}`)

const digest = createHash('sha256').update(await readFile(join(artifacts, filename))).digest('hex')
await writeFile(join(artifacts, `${filename}.sha256`), `${digest}  ${filename}\n`)
console.log(`SHA-256: ${digest}`)
