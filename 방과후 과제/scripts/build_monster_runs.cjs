// Run with Node and pass the path to the Playwright package as the first argument.
const fs = require('node:fs/promises')
const path = require('node:path')
const { chromium } = require(process.argv[2] || 'playwright')
const { catalog } = require('../src/data/enemy-art.json')

const crawlers = new Set(['watchdog', 'pageEater'])
const floaters = new Set(['core', 'choir', 'extractor', 'pulseShadow', 'abyssKeeper', 'lanternWraith'])
const frameCount = 12
const fps = 30

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const page = await browser.newPage()
    for (const id of Object.keys(catalog)) {
      const folder = path.join('public/assets/enemies', id)
      const manifestPath = path.join(folder, 'manifest.json')
      const sheetPath = path.join(folder, 'sprite-sheet.png')
      const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
      const { frame_layout: layout, animation } = manifest
      const neutral = layout.rows.idle[0]
      const runTop = layout.rows.run?.[0].y ?? layout.sheetHeight
      const width = Math.max(layout.sheetWidth, neutral.w * frameCount)
      const height = runTop + neutral.h
      const profile = crawlers.has(id) ? 'crawler' : floaters.has(id) ? 'glide' : 'stride'
      const source = 'data:image/png;base64,' + (await fs.readFile(sheetPath)).toString('base64')
      const png = await page.evaluate(async ({ source, neutral, runTop, width, height, profile, frameCount }) => {
        const sprite = new Image()
        sprite.src = source
        await sprite.decode()
        const atlas = Object.assign(document.createElement('canvas'), { width, height })
        const output = atlas.getContext('2d')
        output.drawImage(sprite, 0, 0, sprite.width, runTop, 0, 0, sprite.width, runTop)
        const { w, h } = neutral
        const frame = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d')
        frame.drawImage(sprite, neutral.x, neutral.y, w, h, 0, 0, w, h)
        const base = frame.getImageData(0, 0, w, h).data
        let left = w, right = 0, top = h, bottom = 0
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          if (base[(y * w + x) * 4 + 3] < 96) continue
          left = Math.min(left, x)
          right = Math.max(right, x)
          top = Math.min(top, y)
          bottom = Math.max(bottom, y)
        }
        if (left > right || top > bottom) throw new Error('Missing neutral silhouette')
        const span = bottom - top
        // Center the leg split over the torso, excluding long weapons and trailing cloth.
        let mass = 0, center = 0
        for (let y = top + Math.floor(span * .22); y < top + span * .6; y++) {
          for (let x = left; x <= right; x++) {
            const alpha = base[(y * w + x) * 4 + 3]
            mass += alpha
            center += x * alpha
          }
        }
        center = mass ? center / mass : (left + right) / 2
        const smooth = value => {
          const t = Math.max(0, Math.min(1, value))
          return t * t * (3 - 2 * t)
        }
        const ground = Math.min(bottom, h - 4)
        const scale = Math.min(1, (w - 40) / (right - left + 1))
        const origin = Math.max((center - left) * scale + 18, Math.min(w - (right - center) * scale - 18, center))
        for (let index = 0; index < frameCount; index++) {
          const angle = index * Math.PI * 2 / frameCount
          const stride = Math.sin(angle)
          const lift = Math.cos(angle)
          const pose = frame.createImageData(w, h)
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const sx = (x - origin) / scale + center
            const sy = (y - ground) / scale + bottom
            const height = (sy - top) / span
            const lower = smooth((height - .51) / .45)
            const upper = smooth((.63 - height) / .55)
            const split = Math.tanh((sx - center) / (profile === 'crawler' ? 13 : 8))
            const aerial = profile === 'glide'
            const step = profile === 'crawler' ? 14 : 17
            const armSwing = (1 - Math.exp(-Math.abs(sx - center) / 24)) * smooth((height - .21) / .2) * upper
            const surge = aerial ? upper * (9 + lift * 4) + lower * stride * 7
              : (upper * 8 + lower * split * stride * step - armSwing * split * stride * 8)
            const bounce = aerial ? 3 + 3 * lift : 4 * stride * stride
            const footLift = aerial ? lower * stride * 4 : lower * Math.max(0, lift * split) * 14
            const px = sx - surge
            const py = sy + bounce + footLift
            const ix = Math.floor(px), iy = Math.floor(py)
            if (ix < 0 || iy < 0 || ix >= w - 1 || iy >= h - 1) continue
            const fx = px - ix, fy = py - iy
            const out = (y * w + x) * 4
            let alpha = 0, red = 0, green = 0, blue = 0
            // Bilinear sampling in premultiplied alpha keeps transparent edges clean.
            for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
              const offset = ((iy + j) * w + ix + i) * 4
              const weight = (i ? fx : 1 - fx) * (j ? fy : 1 - fy) * base[offset + 3]
              alpha += weight
              red += base[offset] * weight
              green += base[offset + 1] * weight
              blue += base[offset + 2] * weight
            }
            if (alpha < 1) continue
            pose.data[out] = red / alpha
            pose.data[out + 1] = green / alpha
            pose.data[out + 2] = blue / alpha
            pose.data[out + 3] = alpha
          }
          output.putImageData(pose, index * w, runTop)
        }
        return atlas.toDataURL('image/png').split(',')[1]
      }, { source, neutral, runTop, width, height, profile, frameCount })
      layout.sheetWidth = width
      layout.sheetHeight = height
      layout.rows.run = Array.from({ length: frameCount }, (_, index) => ({
        x: index * neutral.w, y: runTop, w: neutral.w, h: neutral.h,
      }))
      animation.rows.run = {
        row: runTop / neutral.h, frames: frameCount, fps, loop: true,
        durations_ms: Array.from({ length: frameCount }, (_, index) =>
          Math.round((index + 1) * 1000 / fps) - Math.round(index * 1000 / fps)),
      }
      const metadata = JSON.stringify(manifest, null, 2) + '\n'
      await fs.writeFile(sheetPath, Buffer.from(png, 'base64'))
      await fs.writeFile(manifestPath, metadata)
      await fs.writeFile(path.join('src/data/sprite-manifests', `monster.${id}.json`), metadata)
      console.log(id, profile, frameCount)
    }
  } finally {
    await browser.close()
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
