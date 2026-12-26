// Writes PDFs as plain objects, with made-up words. No PDF is kept in the project.

export interface PlanPage { words?: string[]; scan?: boolean; drawing?: boolean; heavy?: number }
export interface PlanEntry { title: string; page?: number; inside?: PlanEntry[] }
/** labels: from which page, in which style (r is i, ii, iii and D is 1, 2, 3), starting at which number. */
export interface Plan { pages: PlanPage[]; contents?: PlanEntry[]; labels?: { from: number; style: 'r' | 'D'; start?: number }[] }

const bytes = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0))
const safe = (text: string) => text.replace(/[\\()]/g, '\\$&')
const [WIDE, HIGH] = [420, 595]

/** A scanned page: black and white, the way a scanner keeps it. One black block, three quarters of the way across. */
function scan(rows: number): Uint8Array {
  // The first row is 128 white, 384 black and 128 white. Every row after it is the same as the one above.
  let bits = `001${'10010'}${'00110101'}${'000000110100'}${'0000110111'}`
  bits += '1' + '111'.repeat(rows - 1)
  bits = bits.padEnd(Math.ceil(bits.length / 8) * 8, '0') + '000000000001000000000001'
  return Uint8Array.from({ length: bits.length / 8 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8), 2))
}

/** Bytes that can't be made smaller, always the same ones. */
function noise(size: number, seed: number): Uint8Array {
  const out = new Uint8Array(size)
  let x = seed * 2654435761 + 1
  for (let i = 0; i < size; i++) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0
    out[i] = x >>> 24
  }
  return out
}

export function pdfOf(plan: Plan): Uint8Array<ArrayBuffer> {
  const chunks: Uint8Array[] = []
  const at: number[] = []
  let size = 0
  const put = (part: Uint8Array | string) => {
    const b = typeof part === 'string' ? bytes(part) : part
    chunks.push(b)
    size += b.length
  }
  let made = 0
  const take = () => ++made
  const write = (id: number, body: string, stream?: Uint8Array) => {
    at[id] = size
    put(`${id} 0 obj\n${stream ? body.replace(/>>$/, `/Length ${stream.length}>>`) : body}\n`)
    if (stream) { put('stream\n'); put(stream); put('\nendstream\n') }
    put('endobj\n')
  }
  const [root, tree, font, outline] = [take(), take(), take(), take()]
  const pageIds = plan.pages.map(take)
  put('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n')
  write(font, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>')
  plan.pages.forEach((page, i) => {
    const draw: string[] = []
    let pictures = ''
    if (page.scan) {
      const id = take()
      write(id, '<</Type/XObject/Subtype/Image/Width 640/Height 800/ColorSpace/DeviceGray/BitsPerComponent 1/Filter/CCITTFaxDecode/DecodeParms<</K -1/Columns 640/Rows 800>>>>', scan(800))
      pictures = `/Scan ${id} 0 R`
      draw.push(`q ${WIDE} 0 0 ${HIGH} 0 0 cm /Scan Do Q`)
    }
    if (page.heavy) {
      const id = take()
      const side = Math.round(Math.sqrt(page.heavy))
      write(id, `<</Type/XObject/Subtype/Image/Width ${side}/Height ${side}/ColorSpace/DeviceGray/BitsPerComponent 8>>`, noise(side * side, i + 1))
      pictures += `/Heavy ${id} 0 R`
      draw.push('q 200 0 0 200 100 100 cm /Heavy Do Q')
    }
    if (page.drawing) draw.push('2 w 80 120 m 340 120 l 340 320 l 80 320 l h S 80 120 m 340 320 l S')
    if (page.words) draw.push(`BT /F 14 Tf 40 540 Td ${page.words.map((line) => `(${safe(line)}) Tj 0 -20 Td`).join(' ')} ET`)
    const body = take()
    write(body, '<<>>', bytes(draw.join('\n')))
    write(pageIds[i], `<</Type/Page/Parent ${tree} 0 R/MediaBox[0 0 ${WIDE} ${HIGH}]/Contents ${body} 0 R/Resources<</Font<</F ${font} 0 R>>/XObject<<${pictures}>>>>>>`)
  })
  write(tree, `<</Type/Pages/Count ${pageIds.length}/Kids[${pageIds.map((p) => `${p} 0 R`).join(' ')}]>>`)

  const list = (entries: PlanEntry[], parent: number): { first: number; last: number } => {
    const ids = entries.map(take)
    entries.forEach((e, i) => {
      const inside = e.inside?.length ? list(e.inside, ids[i]) : undefined
      const dest = e.page === undefined ? '' : `/Dest[${pageIds[e.page - 1] ?? 9999} 0 R/Fit]`
      write(ids[i], `<</Title(${safe(e.title)})/Parent ${parent} 0 R${dest}${i ? `/Prev ${ids[i - 1]} 0 R` : ''}${ids[i + 1] ? `/Next ${ids[i + 1]} 0 R` : ''}${inside ? `/First ${inside.first} 0 R/Last ${inside.last} 0 R/Count ${e.inside?.length}` : ''}>>`)
    })
    return { first: ids[0], last: ids[ids.length - 1] }
  }
  const top = plan.contents?.length ? list(plan.contents, outline) : undefined
  write(outline, top ? `<</Type/Outlines/First ${top.first} 0 R/Last ${top.last} 0 R/Count ${plan.contents?.length}>>` : '<</Type/Outlines/Count 0>>')
  const labels = plan.labels ? `/PageLabels<</Nums[${plan.labels.map((l) => `${l.from - 1}<</S/${l.style}/St ${l.start ?? 1}>>`).join(' ')}]>>` : ''
  write(root, `<</Type/Catalog/Pages ${tree} 0 R/Outlines ${outline} 0 R${labels}>>`)
  const start = size
  put(`xref\n0 ${made + 1}\n0000000000 65535 f \n${Array.from({ length: made }, (_, i) => `${String(at[i + 1]).padStart(10, '0')} 00000 n \n`).join('')}`)
  put(`trailer\n<</Size ${made + 1}/Root ${root} 0 R>>\nstartxref\n${start}\n%%EOF\n`)

  const out = new Uint8Array(size)
  let from = 0
  for (const c of chunks) { out.set(c, from); from += c.length }
  return out
}

/** "Test book": eight pages of front matter numbered i to viii, then 1 to 52. */
export function testBook(pages = 60): Plan {
  const inside = (title: string, page: number): PlanEntry[] => (title === 'Negligence'
    ? [{ title: '2.1 Duty of care', page }, { title: '2.2 Breach of duty', page: page + 6 }]
    : [{ title: 'Introduction', page }, { title: 'Main points', page: page + 6 }])
  const chapters = ['Nature of torts', 'Negligence', 'Nuisance', 'Defamation']
  const contents = [...chapters.map((title, i) => ({ title: `Chapter ${i + 1}: ${title}`, page: 9 + i * 12, inside: inside(title, 9 + i * 12) })), { title: 'Index', page: 57 }]
  return {
    pages: Array.from({ length: pages }, (_, i) => (i + 1 === 26 ? { scan: true } : { words: [`Test book, sheet ${i + 1}.`, `Made-up words number ${i + 1}, for trying things out.`], drawing: i + 1 === 28 })),
    contents: contents.filter((c) => c.page <= pages).map((c) => ({ ...c, inside: 'inside' in c ? c.inside.filter((e) => (e.page ?? 0) <= pages) : undefined })),
    labels: [{ from: 1, style: 'r' }, { from: 9, style: 'D' }],
  }
}
