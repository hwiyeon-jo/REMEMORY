// Usage: node scripts/import_card_effects.cjs <source directory> <Playwright package>
const fs = require('node:fs/promises')
const path = require('node:path')
const { chromium } = require(process.argv[3] || 'playwright')

async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage()
    for (const folder of await fs.readdir(process.argv[2])) {
      const source = path.join(process.argv[2], folder)
      if (!(await fs.stat(source)).isDirectory()) continue
      const hero = folder === 'adele' ? 'adel' : folder
      const destination = path.join('public/assets/vfx', hero)
      await fs.mkdir(destination, { recursive: true })
      for (const filename of await fs.readdir(source)) {
        if (!filename.endsWith('.png')) continue
        const slot = filename.match(/(?:^|_)(attack|defense|skill[123])(?:_|\.)/)?.[1]
        if (!slot) throw new Error('Unrecognized effect: ' + filename)
        const data = await fs.readFile(path.join(source, filename))
        const image = await page.evaluate(async base64 => {
          const art = new Image()
          art.src = 'data:image/png;base64,' + base64
          await art.decode()
          const canvas = Object.assign(document.createElement('canvas'), { width: 768, height: 768 })
          const ctx = canvas.getContext('2d')
          ctx.imageSmoothingQuality = 'high'
          ctx.drawImage(art, 0, 0, canvas.width, canvas.height)
          return canvas.toDataURL('image/webp', .94).split(',')[1]
        }, data.toString('base64'))
        await fs.writeFile(path.join(destination, slot + '.webp'), Buffer.from(image, 'base64'))
      }
      console.log(hero)
    }
  } finally {
    await browser.close()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
