// Run from the project root with the path to the Playwright package.
const fs = require('node:fs/promises')
const { chromium } = require(process.argv[2] || 'playwright')
const { catalog } = require('../src/data/enemy-art.json')

async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage()
    for (const id of Object.keys(catalog)) {
      const dir = `public/assets/enemies/${id}`
      const manifest = JSON.parse(await fs.readFile(`${dir}/manifest.json`, 'utf8'))
      const source = 'data:image/png;base64,' + (await fs.readFile(`${dir}/sprite-sheet.png`)).toString('base64')
      const { sheet, portrait, layout } = await page.evaluate(async ({ source, rows }) => {
        const sprite = new Image()
        sprite.src = source
        await sprite.decode()
        const cell = 512
        const columns = 6
        const width = cell * columns
        const count = Object.values(rows).flat().length
        const height = Math.ceil(count / columns) * cell
        const surface = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
        const atlas = surface(width, height)
        const output = atlas.getContext('2d')
        const frame = surface(cell, cell)
        const context = frame.getContext('2d', { willReadFrequently: true })
        context.imageSmoothingQuality = 'high'
        const portrait = surface(cell, cell)
        let index = 0
        const packed = Object.fromEntries(Object.entries(rows).map(([motion, frames]) => [
          motion, frames.map(({ x, y, w, h }) => {
            context.clearRect(0, 0, cell, cell)
            context.drawImage(sprite, x, y, w, h, 0, 0, cell, cell)
            const image = context.getImageData(0, 0, cell, cell)
            const original = new Uint8ClampedArray(image.data)
            for (let row = 1; row < cell - 1; row++) for (let col = 1; col < cell - 1; col++) {
              const p = (row * cell + col) * 4
              const neighbors = [p - 4, p + 4, p - cell * 4, p + cell * 4]
              if (original[p + 3] < 245 || neighbors.some(n => original[n + 3] < 245)) continue
              for (let c = 0; c < 3; c++) {
                const detail = original[p + c] - neighbors.reduce((sum, n) => sum + original[n + c], 0) / 4
                image.data[p + c] += Math.max(-14, Math.min(14, detail * .75))
              }
            }
            const next = { x: index % columns * cell, y: Math.floor(index / columns) * cell, w: cell, h: cell }
            output.putImageData(image, next.x, next.y)
            if (index++ === 0) portrait.getContext('2d').putImageData(image, 0, 0)
            return next
          }),
        ]))
        const encode = canvas => canvas.toDataURL('image/webp', .96).split(',')[1]
        return { sheet: encode(atlas), portrait: encode(portrait), layout: { sheetWidth: width, sheetHeight: height, rows: packed } }
      }, { source, rows: manifest.frame_layout.rows })
      await fs.writeFile(`${dir}/sprite-sheet-hd.webp`, Buffer.from(sheet, 'base64'))
      await fs.writeFile(`${dir}/detail.webp`, Buffer.from(portrait, 'base64'))
      await fs.writeFile(`src/data/sprite-manifests/monster.${id}.hd.json`, JSON.stringify({
        ...manifest, frame_layout: layout,
      }, null, 2) + '\n')
      console.log(id)
    }
  } finally {
    await browser.close()
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
