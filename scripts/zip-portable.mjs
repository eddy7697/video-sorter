// Zips dist/win-unpacked into dist/Video-Sorter-<version>-portable.zip.
// Uses 7za.exe from the 7zip-bin package (already installed as a transitive
// dep of electron-builder), so no additional tooling is required.

import { spawn } from 'node:child_process'
import { promises as fs } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')

const pkg = JSON.parse(await fs.readFile(join(root, 'package.json'), 'utf-8'))
const version = pkg.version
const productName = 'Video Sorter'

const distDir = join(root, 'dist')
const sourceDir = join(distDir, 'win-unpacked')
const zipName = `${productName.replace(/ /g, '-')}-${version}-portable.zip`
const outputZip = join(distDir, zipName)

try {
  await fs.access(sourceDir)
} catch {
  console.error(`✗ ${sourceDir} does not exist. Run 'npm run pack' first.`)
  process.exit(1)
}

await fs.rm(outputZip, { force: true })

// 7za.exe ships with the 7zip-bin npm package (transitive dep).
const sevenZip = join(root, 'node_modules', '7zip-bin', 'win', 'x64', '7za.exe')
try {
  await fs.access(sevenZip)
} catch {
  console.error(`✗ Could not find 7za.exe at ${sevenZip}`)
  process.exit(1)
}

console.log(`Zipping ${sourceDir}`)
console.log(`  → ${outputZip}`)

await new Promise((resolve, reject) => {
  // -tzip: zip format
  // -mx=7: high compression (lower than 9 for speed; the bulk is .pak/.dll which barely compresses)
  // -bso0/-bsp1: silence output, keep progress
  const args = ['a', '-tzip', '-mx=7', '-bso0', '-bsp1', outputZip, `${sourceDir}/*`]
  const proc = spawn(sevenZip, args, { stdio: 'inherit' })
  proc.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`exit ${code}`))))
  proc.on('error', reject)
})

const stat = await fs.stat(outputZip)
const sizeMB = (stat.size / 1024 / 1024).toFixed(1)
console.log(`✓ Wrote ${zipName} (${sizeMB} MB)`)
