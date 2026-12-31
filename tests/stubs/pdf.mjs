/** A small one-page PDF with these lines of text and, optionally, a link on the page. */
export function makePdf(lines, link) {
  const safe = (text) => text.replace(/[\\()]/g, '\\$&');
  const text = `BT /F1 11 Tf 14 TL 40 780 Td ${lines.map((line) => `(${safe(line)}) Tj T*`).join(' ')} ET`;
  const annotation = link
    ? `/Annots [<< /Type /Annot /Subtype /Link /Rect [40 40 90 60] /A << /S /URI /URI (${safe(link)}) >> >>]`
    : '';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 2000 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> ${annotation} >>`,
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let file = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = file.length;
    file += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const table = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${table}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${file.length}\n%%EOF\n`;
  return Buffer.from(file, 'latin1');
}
