// Loads the bundled Noto Sans fonts (public/fonts, SIL Open Font License)
// once, as base64 for jsPDF. Returns null if they cannot be loaded, in which
// case the PDF falls back to Helvetica (Latin script only).

let cache = null

const toBase64 = (buffer) => {
    const bytes = new Uint8Array(buffer)
    let binary = ''
    const step = 0x8000
    for (let i = 0; i < bytes.length; i += step) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + step))
    }
    return btoa(binary)
}

const load = async (file) => {
    const res = await fetch(new URL(`fonts/${file}`, document.baseURI))
    if (!res.ok) {
        throw new Error(`${file}: HTTP ${res.status}`)
    }
    return toBase64(await res.arrayBuffer())
}

export const loadFonts = () => {
    if (!cache) {
        cache = Promise.all([load('NotoSans-Regular.ttf'), load('NotoSans-Bold.ttf')])
            .then(([regular, bold]) => ({ regular, bold }))
            .catch((e) => {
                console.warn('Could not load PDF fonts, using Helvetica', e)
                cache = null
                return null
            })
    }
    return cache
}
