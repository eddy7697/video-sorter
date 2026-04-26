import { promises as fs } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { spawn } from 'node:child_process'
import ffmpegPath from 'ffmpeg-static'

interface ProbeResult {
  codec: string
  width: number
  height: number
  fps: number
  audioCodec: string | null
  audioSampleRate: number | null
}

const ffmpegBin: string = (ffmpegPath as string).replace('app.asar', 'app.asar.unpacked')

function ffprobe(filePath: string): Promise<ProbeResult> {
  return new Promise((resolve, reject) => {
    // We don't have ffprobe binary directly, but ffmpeg can print stream info
    // Use ffmpeg -i which writes info to stderr, then parse.
    const proc = spawn(ffmpegBin, ['-hide_banner', '-i', filePath], { windowsHide: true })
    let stderr = ''
    proc.stderr.on('data', (d) => (stderr += d.toString()))
    proc.on('close', () => {
      const videoMatch = stderr.match(
        /Stream #\d+:\d+.*?: Video: ([\w]+).*?(\d{2,5})x(\d{2,5}).*?(\d+(?:\.\d+)?)\s*fps/
      )
      const audioMatch = stderr.match(
        /Stream #\d+:\d+.*?: Audio: ([\w]+).*?(\d+) Hz/
      )
      if (!videoMatch) return reject(new Error('Could not probe video stream: ' + filePath))
      resolve({
        codec: videoMatch[1],
        width: parseInt(videoMatch[2], 10),
        height: parseInt(videoMatch[3], 10),
        fps: parseFloat(videoMatch[4]),
        audioCodec: audioMatch ? audioMatch[1] : null,
        audioSampleRate: audioMatch ? parseInt(audioMatch[2], 10) : null
      })
    })
    proc.on('error', reject)
  })
}

function paramsMatch(a: ProbeResult, b: ProbeResult): boolean {
  return (
    a.codec === b.codec &&
    a.width === b.width &&
    a.height === b.height &&
    Math.abs(a.fps - b.fps) < 0.01 &&
    a.audioCodec === b.audioCodec &&
    a.audioSampleRate === b.audioSampleRate
  )
}

export interface MergeProgress {
  phase: 'probing' | 'concat' | 'reencode' | 'done'
  percent: number
  message: string
}

export async function mergeVideos(opts: {
  inputs: string[] // ordered absolute paths
  output: string // absolute output path
  forceReencode?: boolean
  onProgress: (p: MergeProgress) => void
}): Promise<{ method: 'concat' | 'reencode' }> {
  const { inputs, output, forceReencode = false, onProgress } = opts
  if (inputs.length === 0) throw new Error('no inputs')

  await fs.mkdir(dirname(output), { recursive: true })

  // Probe all inputs to determine if concat demuxer is safe.
  onProgress({ phase: 'probing', percent: 0, message: '檢查影片參數…' })
  const probes: ProbeResult[] = []
  for (let i = 0; i < inputs.length; i++) {
    onProgress({
      phase: 'probing',
      percent: (i / inputs.length) * 100,
      message: `檢查 ${i + 1} / ${inputs.length}`
    })
    probes.push(await ffprobe(inputs[i]))
  }
  const allMatch =
    !forceReencode && probes.every((p, i) => i === 0 || paramsMatch(probes[0], p))

  if (allMatch) {
    return await runConcat(inputs, output, onProgress)
  } else {
    return await runReencode(inputs, output, onProgress)
  }
}

async function runConcat(
  inputs: string[],
  output: string,
  onProgress: (p: MergeProgress) => void
): Promise<{ method: 'concat' }> {
  // Build concat list file
  const listPath = join(tmpdir(), `vs-concat-${Date.now()}.txt`)
  const lines = inputs
    .map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`)
    .join('\n')
  await fs.writeFile(listPath, lines, 'utf-8')

  const args = [
    '-y',
    '-hide_banner',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    listPath,
    '-c',
    'copy',
    '-movflags',
    '+faststart',
    output
  ]
  await runFFmpeg(args, onProgress, 'concat', null)
  await fs.unlink(listPath).catch(() => {})
  onProgress({ phase: 'done', percent: 100, message: '合併完成' })
  return { method: 'concat' }
}

async function runReencode(
  inputs: string[],
  output: string,
  onProgress: (p: MergeProgress) => void
): Promise<{ method: 'reencode' }> {
  // Use concat filter with re-encoding. Build inputs and filter graph.
  const args: string[] = ['-y', '-hide_banner']
  inputs.forEach((p) => {
    args.push('-i', p)
  })
  const filter =
    inputs
      .map((_, i) => `[${i}:v:0][${i}:a:0?]`)
      .join('') + `concat=n=${inputs.length}:v=1:a=1[outv][outa]`
  args.push(
    '-filter_complex',
    filter,
    '-map',
    '[outv]',
    '-map',
    '[outa]',
    '-c:v',
    'libx264',
    '-preset',
    'medium',
    '-crf',
    '20',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-movflags',
    '+faststart',
    output
  )

  // Estimate total duration from inputs to compute progress
  let totalSeconds = 0
  for (const input of inputs) {
    try {
      const info = await ffprobe(input)
      // duration unknown via our parser; fall back to no progress estimate
      void info
    } catch {}
  }

  await runFFmpeg(args, onProgress, 'reencode', totalSeconds || null)
  onProgress({ phase: 'done', percent: 100, message: '合併完成（重新編碼）' })
  return { method: 'reencode' }
}

function runFFmpeg(
  args: string[],
  onProgress: (p: MergeProgress) => void,
  phase: 'concat' | 'reencode',
  totalSeconds: number | null
): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegBin, args, { windowsHide: true })
    let lastTime = 0
    proc.stderr.on('data', (d) => {
      const text = d.toString()
      const m = text.match(/time=(\d+):(\d+):(\d+\.\d+)/)
      if (m) {
        const seconds = parseInt(m[1]) * 3600 + parseInt(m[2]) * 60 + parseFloat(m[3])
        lastTime = seconds
        const pct =
          totalSeconds && totalSeconds > 0
            ? Math.min(99, (seconds / totalSeconds) * 100)
            : phase === 'concat'
              ? 50
              : Math.min(99, seconds % 100)
        onProgress({
          phase,
          percent: pct,
          message: phase === 'concat' ? `無損拼接中… ${formatTime(seconds)}` : `重新編碼中… ${formatTime(seconds)}`
        })
      }
    })
    proc.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`ffmpeg exited with code ${code}`))
    })
    proc.on('error', reject)
    void lastTime
  })
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
