import { EVENTS, TIMINGS } from './training-log.js';

// A single inline-string worksheet. Stored ZIP entries keep exports offline, without a runtime dependency.
const bytes = new TextEncoder();
const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const ns = 'http://schemas.openxmlformats.org/';
const office = ns + 'officeDocument/2006/relationships';
const sheet = ns + 'spreadsheetml/2006/main';
const rel = ns + 'package/2006/relationships';
const media = 'application/vnd.openxmlformats-officedocument.';

function zip(entries) {
  const local = [], directory = [];
  let offset = 0, size = 0;
  function fields(...values) {
    const arr = new Uint8Array(values.reduce((len, [width]) => len + width, 0));
    const view = new DataView(arr.buffer);
    let i = 0;
    for (const [width, value] of values) {
      if (width === 2) view.setUint16(i, value, true);
      else view.setUint32(i, value, true);
      i += width;
    }
    return arr;
  }
  for (const [path, text] of Object.entries(entries)) {
    const name = bytes.encode(path), data = bytes.encode(text);
    let crc = 0xffffffff;
    for (const byte of data) {
      crc ^= byte;
      for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    const body = fields([2,20], [2,0], [2,0], [2,0], [2,33], [4,~crc],
      [4,data.length], [4,data.length], [2,name.length], [2,0]);
    const start = fields([4,0x04034b50]);
    const central = fields([4,0x02014b50], [2,20]);
    const attrs = fields([2,0], [2,0], [2,0], [4,0], [4,offset]);
    local.push(start, body, name, data);
    directory.push(central, body, attrs, name);
    offset += start.length + body.length + name.length + data.length;
    size += central.length + body.length + attrs.length + name.length;
  }
  const n = Object.keys(entries).length;
  const end = fields([4,0x06054b50], [2,0], [2,0], [2,n], [2,n], [4,size], [4,offset], [2,0]);
  return new Blob([...local, ...directory, end], {type: mime});
}

function cell(value, ref) {
  if (value === null) return '';
  if (Number.isFinite(value)) {
    return `<c r="${ref}"${ref.startsWith('C') ? ' s="1"' : ''}><v>${value}</v></c>`;
  }
  // Text (including a venue starting with = + - @) is never encoded as a formula.
  const text = String(value).replace(/_x(?=[a-fA-F\d]{4}_)/g, '_x005F_x')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'')
    .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${text}</t></is></c>`;
}

export function buildWorkbook(records) {
  const rows = [
    ['日期','项目（米）','用时（秒）','计时方式','类型','风速（米/秒）','场地'],
    ...records.map(r => [r.date, r.distance, r.cs / 100, r.timing === 'hand' ? '手计时' : '电子计时',
      r.kind === 'race' ? '正式比赛' : '训练', r.wind, r.venue])
  ];
  return workbook('个人成绩', rows, [16,14,14,15,13,19,36]);
}

export function buildTrainingWorkbook(records) {
  const rows = [
    ['日期','单组距离（米）','单组用时（秒）','项目','组数','计时方式','风速（米/秒）','备注'],
    ...records.map(r => [r.date, r.distance, r.cs / 100, EVENTS[r.event], r.sets, TIMINGS[r.timing], r.wind, r.note])
  ];
  return workbook('训练日', rows, [16,18,18,13,10,15,19,42]);
}

function workbook(title, rows, widths) {
  const letters = 'ABCDEFGH';
  const data = rows.map((row, i) => `<row r="${i+1}">${row.map((v,j) => cell(v,letters[j] + (i+1))).join('')}</row>`).join('');
  const columns = widths.map((w,j) =>
    `<col min="${j+1}" max="${j+1}" width="${w}" customWidth="1"/>`).join('');
  return zip({
    '[Content_Types].xml': `<Types xmlns="${ns}package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/xl/workbook.xml" ContentType="${media}spreadsheetml.sheet.main+xml"/>
      <Override PartName="/xl/worksheets/sheet1.xml" ContentType="${media}spreadsheetml.worksheet+xml"/>
      <Override PartName="/xl/styles.xml" ContentType="${media}spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${rel}"><Relationship Id="rId1" Type="${office}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${sheet}" xmlns:r="${office}"><sheets><sheet name="${title}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${rel}"><Relationship Id="rId1" Type="${office}/worksheet" Target="worksheets/sheet1.xml"/>
      <Relationship Id="rId2" Type="${office}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `<styleSheet xmlns="${sheet}"><fonts count="1"><font><sz val="11"/><name val="Microsoft YaHei"/></font></fonts>
      <fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
      <borders count="1"><border/></borders><cellStyleXfs count="1"><xf fontId="0" fillId="0" borderId="0" numFmtId="0"/></cellStyleXfs>
      <cellXfs count="2"><xf xfId="0" fontId="0" fillId="0" borderId="0" numFmtId="0"/><xf xfId="0" fontId="0" fillId="0" borderId="0" numFmtId="2" applyNumberFormat="1"/></cellXfs>
      <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${sheet}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
      <cols>${columns}</cols><sheetData>${data}</sheetData><autoFilter ref="A1:${letters[widths.length - 1]}${rows.length}"/></worksheet>`
  });
}
