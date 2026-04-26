// Extract a thumbnail from a video file by seeking to a small offset and drawing
// the frame to a canvas. Returns { dataUrl, duration }.
export function extractThumbnail(
  src: string,
  options: { time?: number; maxWidth?: number; quality?: number } = {}
): Promise<{ dataUrl: string; duration: number }> {
  const { time = 0.1, maxWidth = 480, quality = 0.72 } = options

  return new Promise((resolve, reject) => {
    const video = document.createElement('video')
    video.crossOrigin = 'anonymous'
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    video.src = src

    let settled = false
    const cleanup = () => {
      video.removeAttribute('src')
      video.load()
    }

    const onError = () => {
      if (settled) return
      settled = true
      cleanup()
      reject(new Error('thumbnail: video load error'))
    }

    const onLoadedMetadata = () => {
      const target = Math.min(Math.max(time, 0), Math.max(0, (video.duration || 0) - 0.05))
      try {
        video.currentTime = target
      } catch {
        onError()
      }
    }

    const onSeeked = () => {
      if (settled) return
      try {
        const w = video.videoWidth
        const h = video.videoHeight
        if (!w || !h) return onError()
        const scale = Math.min(1, maxWidth / w)
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(w * scale)
        canvas.height = Math.round(h * scale)
        const ctx = canvas.getContext('2d')!
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        const dataUrl = canvas.toDataURL('image/jpeg', quality)
        settled = true
        const duration = video.duration
        cleanup()
        resolve({ dataUrl, duration })
      } catch (e) {
        settled = true
        cleanup()
        reject(e)
      }
    }

    video.addEventListener('loadedmetadata', onLoadedMetadata)
    video.addEventListener('seeked', onSeeked)
    video.addEventListener('error', onError)
  })
}
