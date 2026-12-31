import { format, metric, drawChart } from './charts.js'
import { storageGet, storageSet } from '../utils.js'

export function buildReport(state, note = '') {
  const { id, tab, dev, values, result, href, title, chart, preset } = state
  return {
    schema: id === 'chrono' ? 'chrono-report@1' : 'lab-report@1',
    version: 1, tool: id, tab, title, generatedAt: new Date().toISOString(), preset,
    href, note, inputs: values, units: Object.fromEntries(dev.fields.map(f => [f.key, f.unit || ''])),
    metrics: result.metrics, table: result.table || [], plot: chart,
    assumptions: [dev.formula, result.explanation, result.note].filter(Boolean),
    sources: [dev.source], ...result.report
  }
}

export function csv(report) {
  function cell(item) {
    // CSV 在表格应用内可能被识别为公式，不把用户输入交给公式解析器。
    const prefix = typeof item === 'string' && /^[\s=+\-@]/.test(item) ? "'" : ''
    return '"' + prefix + String(item ?? '').replaceAll('"','""') + '"'
  }
  return '\ufeff' + [['HLGDW',report.title,report.generatedAt],['备注',report.note],
    ['输入参数','数值','单位'],...Object.entries(report.inputs).map(([k,v]) => [k,v,report.units[k]]),
    ['结果','数值','单位'],...report.metrics,...report.table,
    ['序列',report.plot.x,report.plot.y],
    ...report.plot.series.flatMap(s => s.points.map(([x,y]) => [s.name,x,y])),
    ...report.assumptions.map(text => ['说明',text]),['来源',...report.sources]]
    .map(row => row.map(cell).join(',')).join('\r\n')
}

const clean = s => s.replace(/[|;]/g,' ')
export function toStudio({ id,title,result,dev,chart }, note = '') {
  const template = ['chrono','scope','logic','circuit'].includes(id) ? id : 'data-sheet'
  const rows = result.metrics.slice(0,8).map(([key,v,u]) => [key,format(v),u].map(clean).join('|')).join(';')
  const params = new URLSearchParams({
    title:title.slice(0,60), value:metric(result.metrics[0]).slice(0,32),
    detail:(result.metrics[0][0]+' · '+(result.note || dev.formula)).slice(0,140),
    rows, note:(note || 'HLGDW LAB · 教学模拟').slice(0,90)
  })
  if (id === 'scope') {
    const signal = (chart || result.chart).series[0];
    params.set('trace',signal.points.slice(0,80).map(([,y])=>y.toPrecision(4)).join(','))
  }
  return '#/studio/templates/l-'+template+'?'+params
}

export function saveExperiment({id,tab,title,result,href}, note) {
  if (href.length > 420) throw new Error('参数链接过长，请下载 JSON 保存。')
  const key = 'hlgdw25:lab', at = Date.now()
  let prev
  try { prev = JSON.parse(storageGet(key, '{"v":1,"items":[]}')) } catch { /* 保护已有数据 */ }
  if (prev?.v !== 1 || !Array.isArray(prev.items)) throw new Error('无法读取历史实验，已保留原数据，请下载 JSON。')
  const item = {
    id:'lab-'+at.toString(36),tool:id === 'tools' ? tab : id,at,title:title.slice(0,120),
    summary:result.metrics.slice(0,3).map(m=>m[0]+' '+metric(m)).join(' · ').slice(0,200),
    href,note:note.slice(0,280)
  }
  if (!storageSet(key,JSON.stringify({ v:1,items:[item,...prev.items].slice(0,80) })))
    throw new Error('本机存储不可用，请下载 JSON。')
}

async function png(report) {
  const canvas = document.createElement('canvas')
  canvas.width = 1600; canvas.height = 1200
  const c = canvas.getContext('2d')
  if (!c || !canvas.toBlob) throw new Error('此浏览器无法导出 PNG，请下载 JSON。')
  const logo = new Image()
  logo.src = '/assets/hlgdw-logo-transparent.png'
  await logo.decode()
  c.fillStyle = '#09090a'; c.fillRect(0,0,1600,1200)
  c.drawImage(logo,72,62,170,170*logo.naturalHeight/logo.naturalWidth)
  c.fillStyle = '#f4842c'; c.font = 'bold 26px monospace'
  c.fillText('LAB   /   EXPERIMENT REPORT',285,106)
  c.textAlign='right'; c.fillStyle='#aaaab2'; c.font='24px monospace'
  c.fillText(report.generatedAt.replace('T',' ').slice(0,19)+' UTC',1528,106)
  c.textAlign='left'; c.fillStyle='#fff'; c.font='bold 56px sans-serif'
  c.fillText(report.title,72,210,1440)
  c.save(); c.translate(68,262); c.scale(2,2)
  drawChart(c,report.plot,732,243)
  c.restore()
  report.metrics.slice(0,6).forEach((m,i)=>{
    const x=72+i%3*495, y=816+~~(i/3)*118
    c.fillStyle='#aaaab2'; c.font='24px sans-serif'; c.fillText(m[0],x,y,450)
    c.fillStyle=i===0?'#ff954a':'#fff'; c.font='bold 38px monospace'; c.fillText(metric(m),x,y+54,450)
  })
  c.fillStyle='#aaaab2'; c.font='23px sans-serif'
  c.fillText('教学模拟  /  '+(report.note || report.assumptions.at(-1)).slice(0,66),72,1070,1456)
  c.fillStyle='#f4842c'; c.font='bold 22px monospace'; c.fillText('BEYOND THE FINISH.',72,1147)
  c.textAlign='right'; c.fillStyle='#fff'; c.fillText('HLGDW   /   '+report.tool.toUpperCase(),1528,1147)
  return new Promise((resolve,reject) => canvas.toBlob(blob =>
    blob ? resolve(blob) : reject(new Error('PNG 编码失败，请下载 JSON。')),'image/png'))
}

export async function download(report,type) {
  const blob = type==='png' ? await png(report) : type==='csv'
    ? new Blob([csv(report)],{type:'text/csv;charset=utf-8'})
    : new Blob([JSON.stringify(report,null,2)],{type:'application/json'})
  const a=document.createElement('a'), url=URL.createObjectURL(blob)
  a.href=url; a.download='HLGDW-LAB-'+report.tool+'-'+report.tab+'-'+Date.now()+'.'+type
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
