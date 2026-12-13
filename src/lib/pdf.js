// Renders the print model from model.js into a PDF with jsPDF + autoTable.
// Landscape A4; one tab starts on a new page; wide grids (e.g. Country
// progress with one column per disease) split across pages horizontally,
// repeating the row-label column.

import { jsPDF } from 'jspdf'
import { autoTable } from 'jspdf-autotable'
import { makeT } from './i18n.js'
import { toPdfText } from './text.js'

const GREEN = [17, 87, 64] // #115740, the GNARF section title colour
const LIGHT = [232, 241, 237]
const GREY = [200, 200, 200]
const MARGIN = 28

const cellStyles = {
    head: { fillColor: LIGHT, textColor: 20, fontStyle: 'bold', halign: 'center', valign: 'middle' },
    label: { fontStyle: 'normal', textColor: 20 },
    value: { textColor: 0, halign: 'left' },
    grey: { fillColor: GREY },
    group: { fillColor: [245, 245, 245], fontStyle: 'bold', textColor: GREEN },
}

const toAutoTableRow = (row) =>
    row.map((c) => ({
        content: c.content ?? '',
        colSpan: c.colSpan,
        rowSpan: c.rowSpan,
        styles: cellStyles[c.kind] || {},
    }))

// Noto Sans (Latin + Cyrillic, SIL OFL) when the app supplies it, so Russian
// and accented text print correctly; Helvetica otherwise (unit tests).
const FONT = 'NotoSans'
const fontOf = (doc) => (doc.__gnarfUnicode ? FONT : 'helvetica')

const registerFonts = (doc, fonts) => {
    if (!fonts?.regular) {
        return
    }
    doc.addFileToVFS('NotoSans-Regular.ttf', fonts.regular)
    doc.addFont('NotoSans-Regular.ttf', FONT, 'normal')
    doc.addFileToVFS('NotoSans-Bold.ttf', fonts.bold || fonts.regular)
    doc.addFont('NotoSans-Bold.ttf', FONT, 'bold')
    doc.__gnarfUnicode = true
    doc.setFont(FONT, 'normal')
}

const pageWidth = (doc) => doc.internal.pageSize.getWidth()
const pageHeight = (doc) => doc.internal.pageSize.getHeight()

const ensureSpace = (doc, y, needed) => {
    if (y + needed > pageHeight(doc) - MARGIN - 14) {
        doc.addPage()
        return MARGIN
    }
    return y
}

const writeParagraph = (doc, text, y, { size = 8, color = 60, style = 'normal' } = {}) => {
    if (!text) {
        return y
    }
    doc.setFont(fontOf(doc), style)
    doc.setFontSize(size)
    doc.setTextColor(color)
    const lines = doc.splitTextToSize(text, pageWidth(doc) - MARGIN * 2)
    for (const line of lines) {
        y = ensureSpace(doc, y, size + 2)
        doc.text(line, MARGIN, y + size)
        y += size + 2
    }
    return y + 4
}

const titleBar = (doc, text, y, { size = 10, height = 18 } = {}) => {
    doc.setFont(fontOf(doc), 'bold')
    doc.setFontSize(size)
    const lines = doc.splitTextToSize(text, pageWidth(doc) - MARGIN * 2 - 12)
    const h = Math.max(height, lines.length * (size + 2) + 8)
    y = ensureSpace(doc, y, h + 30)
    doc.setFillColor(...GREEN)
    doc.rect(MARGIN, y, pageWidth(doc) - MARGIN * 2, h, 'F')
    doc.setTextColor(255)
    lines.forEach((l, i) => doc.text(l, MARGIN + 6, y + size + 3 + i * (size + 2)))
    return y + h + 4
}

const renderBlock = (doc, block, y) => {
    const isForm = block.layout === 'form'
    const nCols = Math.max(...block.body.map((r) => r.reduce((n, c) => n + (c.colSpan || 1), 0)), 1)
    const usable = pageWidth(doc) - MARGIN * 2
    const labelWidth = isForm ? usable * 0.62 : Math.min(230, usable * 0.4)
    const fontSize = isForm ? 8 : nCols > 14 ? 6 : 7
    autoTable(doc, {
        startY: y,
        margin: { left: MARGIN, right: MARGIN, top: MARGIN, bottom: MARGIN + 14 },
        head: block.head.length ? block.head.map(toAutoTableRow) : undefined,
        body: block.body.map(toAutoTableRow),
        theme: 'grid',
        showHead: 'everyPage',
        styles: {
            font: fontOf(doc),
            fontSize,
            cellPadding: 3,
            lineColor: [170, 170, 170],
            lineWidth: 0.4,
            overflow: 'linebreak',
            valign: 'top',
            minCellHeight: isForm ? 16 : 13,
        },
        columnStyles: {
            0: { cellWidth: labelWidth },
            ...(isForm ? { 1: { cellWidth: usable - labelWidth } } : {}),
        },
        horizontalPageBreak: Boolean(block.wide),
        horizontalPageBreakRepeat: block.wide ? 0 : undefined,
        rowPageBreak: 'avoid',
    })
    return doc.lastAutoTable.finalY + 8
}

/** Blank forms: "Answer options:" list, each line led by its question number. */
const renderLegend = (doc, legend, y, t) => {
    y = ensureSpace(doc, y, 40)
    y = writeParagraph(doc, `${t('Answer options')}:`, y, { style: 'bold', color: 20 })
    const usable = pageWidth(doc) - MARGIN * 2
    const refWidth = Math.min(
        usable * 0.3,
        Math.max(40, ...legend.map((r) => doc.getStringUnitWidth(r.ref) * 8 + 14))
    )
    autoTable(doc, {
        startY: y - 4,
        margin: { left: MARGIN, right: MARGIN, top: MARGIN, bottom: MARGIN + 14 },
        body: legend.map((r) => [r.ref, r.options]),
        theme: 'plain',
        styles: {
            font: fontOf(doc),
            fontSize: 8,
            cellPadding: { top: 2, bottom: 2, left: 0, right: 6 },
            overflow: 'linebreak',
            valign: 'top',
            textColor: 40,
        },
        columnStyles: { 0: { cellWidth: refWidth, fontStyle: 'bold', textColor: [17, 87, 64] }, 1: { cellWidth: usable - refWidth } },
        rowPageBreak: 'avoid',
    })
    return doc.lastAutoTable.finalY + 8
}

/**
 * @param form   output of buildForm
 * @param info   { dataSetName, orgUnitName, period, withData, appVersion, generatedBy, locale }
 * @param fonts  optional { regular, bold } base64 TrueType data (Noto Sans)
 * @returns jsPDF document
 */
export const renderPdf = (form, info, fonts) => {
    const t = makeT(info.locale)
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4', compress: true })
    registerFonts(doc, fonts)
    const modeLabel = info.withData ? t('With data') : t('Blank form (without data)')
    doc.setProperties({
        title: `${info.dataSetName} - ${info.orgUnitName} - ${info.period}`,
        subject: modeLabel,
        creator: `GNARF Form Download v${info.appVersion} - Filoi Private Limited`,
    })

    // Cover block
    let y = MARGIN
    doc.setFont(fontOf(doc), 'bold')
    doc.setFontSize(18)
    doc.setTextColor(...GREEN)
    doc.text(toPdfText(info.dataSetName), MARGIN, y + 18)
    y += 32
    const rows = [
        [t('Organisation unit'), info.orgUnitName],
        [t('Period'), info.period],
        [t('Content'), modeLabel],
        [t('Tabs included'), form.map((tab) => tab.title).join(', ')],
        [t('Generated'), `${new Date().toLocaleString()}${info.generatedBy ? ` ${t('by')} ${info.generatedBy}` : ''}`],
    ]
    autoTable(doc, {
        startY: y,
        margin: { left: MARGIN, right: MARGIN },
        body: rows.map(([k, v]) => [
            { content: k, styles: { fontStyle: 'bold', cellWidth: 120 } },
            toPdfText(v),
        ]),
        theme: 'plain',
        styles: { font: fontOf(doc), fontSize: 9, cellPadding: 3 },
    })
    y = doc.lastAutoTable.finalY + 12

    form.forEach((tab, ti) => {
        if (ti > 0) {
            doc.addPage()
            y = MARGIN
        }
        y = titleBar(doc, tab.title + (tab.open ? '' : `  ${t('(tab not open for this organisation unit)')}`), y, { size: 13, height: 24 })
        for (const section of tab.sections) {
            y = titleBar(doc, section.title, y + 4)
            y = writeParagraph(doc, section.header, y)
            for (const block of section.blocks) {
                y = ensureSpace(doc, y, 40)
                y = renderBlock(doc, block, y)
            }
            if (section.legend.length) {
                y = renderLegend(doc, section.legend, y, t)
            }
            y = writeParagraph(doc, section.footer, y, { size: 7, color: 90 })
        }
    })

    // Footer on every page
    const total = doc.getNumberOfPages()
    for (let p = 1; p <= total; p++) {
        doc.setPage(p)
        doc.setFont(fontOf(doc), 'normal')
        doc.setFontSize(7)
        doc.setTextColor(120)
        const fy = pageHeight(doc) - 14
        doc.text(
            toPdfText(`${info.dataSetName} | ${info.orgUnitName} | ${info.period} | ${modeLabel}`),
            MARGIN,
            fy
        )
        doc.text(toPdfText(`${t('Page')} ${p} ${t('of')} ${total}`), pageWidth(doc) - MARGIN, fy, { align: 'right' })
        doc.text(
            toPdfText(`GNARF Form Download v${info.appVersion} - ${t('Developed by')} Filoi Private Limited`),
            pageWidth(doc) / 2,
            fy,
            { align: 'center' }
        )
    }
    return doc
}
