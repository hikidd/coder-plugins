import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const root = new URL('../', import.meta.url)
const path = value => fileURLToPath(new URL(value, root))
await mkdir(new URL('lib/client/', root), { recursive: true })
await build({ entryPoints: [path('src/index.ts')], outfile: path('lib/index.js'), bundle: true, platform: 'node', target: 'node24', format: 'esm', packages: 'external', sourcemap: true, define: { __CODER_TERMINALS__: process.env.DSH_CODER_MILESTONE === '0.1' ? 'false' : 'true' } })
const result = await build({ entryPoints: [path('src/client/index.tsx')], bundle: true, platform: 'browser', target: 'es2022', format: 'cjs', write: false, minify: true, metafile: true,
  external: ['react', 'react/jsx-runtime', 'react-dom', '@deepseek-ai/cordis', '@deepseek-ai/dsh-client-ui-slots'],
  loader: { '.css': 'text' },
})
if (Object.keys(result.metafile.inputs).some(file => /node_modules[\\/]react[\\/]/.test(file))) throw new Error('A second React instance was bundled')
await writeFile(new URL('lib/client.browser.js', root), `window.__ModuleLoader__.load({id:"dsh-coder",factory:(require)=>{var module={exports:{}};var exports=module.exports;\n${result.outputFiles[0].text}\nreturn module.exports;}});\n`)
await writeFile(new URL('lib/client.node.js', root), 'export function apply() {}\n')
await writeFile(new URL('lib/index.d.ts', root), 'import type { Context } from "@deepseek-ai/cordis";\nexport declare const name: string;\nexport declare const inject: string[];\nexport declare function apply(ctx: Context, config?: { directory?: string; sessionPrefix?: string; tmuxSocket?: string; terminals?: boolean }): void;\n')
await writeFile(new URL('lib/client/index.d.ts', root), 'import type { Context } from "@deepseek-ai/cordis";\nexport declare const inject: string[];\nexport declare function apply(ctx: Context): void;\n')
const browser = await readFile(new URL('lib/client.browser.js', root), 'utf8')
if (browser.includes('react.production') || browser.includes('react.development')) throw new Error('React must remain shared with dsh')
console.log('Built host + dsh module-loader client (shared React)')
