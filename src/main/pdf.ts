import { promises as fs } from 'node:fs'
import { dirname, basename } from 'node:path'
import { PDFDocument } from 'pdf-lib'

export interface PdfProgress {
  done: number
  total: number
  current: string
}

function detectFormat(bytes: Buffer): 'jpg' | 'png' | null {
  if (bytes.length < 8) return null
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg'
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  )
    return 'png'
  return null
}

export async function mergeImagesToPdf(opts: {
  inputs: string[]
  output: string
  onProgress: (p: PdfProgress) => void
}): Promise<{ written: number; skipped: { name: string; reason: string }[] }> {
  const { inputs, output, onProgress } = opts
  if (inputs.length === 0) throw new Error('no inputs')

  await fs.mkdir(dirname(output), { recursive: true })

  const doc = await PDFDocument.create()
  doc.setTitle(basename(output))
  doc.setProducer('Video Sorter')
  doc.setCreator('Video Sorter')
  doc.setCreationDate(new Date())

  const skipped: { name: string; reason: string }[] = []
  let written = 0

  for (let i = 0; i < inputs.length; i++) {
    const input = inputs[i]
    const name = basename(input)
    onProgress({ done: i, total: inputs.length, current: name })

    try {
      const bytes = await fs.readFile(input)
      const format = detectFormat(bytes)
      if (!format) {
        skipped.push({ name, reason: '不支援的格式（PDF 僅內嵌 JPG/PNG）' })
        continue
      }
      const img = format === 'jpg' ? await doc.embedJpg(bytes) : await doc.embedPng(bytes)
      const page = doc.addPage([img.width, img.height])
      page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height })
      written += 1
    } catch (err) {
      skipped.push({
        name,
        reason: err instanceof Error ? err.message : String(err)
      })
    }
  }

  if (written === 0) {
    throw new Error('沒有可內嵌的影像（全部都是不支援的格式或讀取失敗）')
  }

  const pdfBytes = await doc.save()
  await fs.writeFile(output, pdfBytes)
  onProgress({ done: inputs.length, total: inputs.length, current: '' })

  return { written, skipped }
}
