// 只绘制计算所得数据，屏幕与导出的报告共享坐标变换。
export function format(v, sig = 7) {
  if (typeof v !== 'number') return String(v)
  if (v === 0) return '0'
  if (Math.abs(v) >= 1e10 || Math.abs(v) < 1e-4) return Number(v.toPrecision(sig)).toExponential()
  return String(Number(v.toPrecision(sig)))
}
export const metric = ([, value, unit]) => [format(value,10),unit].filter(Boolean).join(' ')
const colors = ['#ff954a','#5cdbcc','#f2c230','#6da7ff','#eb6d83']
export function drawChart(ctx, chart, width, height, cursor = -1) {
  const { series } = chart, digital = series[0].style === 'digital', log = chart.x.includes('对数')
  const transform = log ? Math.log10 : v => v
  let xmin = Infinity, xmax = -Infinity, ymin = 0, ymax = 0
  for (const s of series) for (const [x,y] of s.points) {
    xmin = Math.min(xmin,transform(x)); xmax = Math.max(xmax,transform(x))
    ymin = Math.min(ymin,y); ymax = Math.max(ymax,y)
  }
  if (ymin === ymax) ymax++
  if (xmax === xmin) xmax++
  const small = width < 420, left = digital ? 42 : small ? 54 : 71, right = width - 14, top = 35, bottom = height - 50
  const cols = small ? 2 : 4, rows = digital ? series.length : 4
  const X = v => left + (transform(v) - xmin)/(xmax-xmin)*(right-left)
  const Y = v => bottom - (v-ymin)/(ymax-ymin)*(bottom-top)
  const line = (x,y,u,v) => { ctx.moveTo(x,y);ctx.lineTo(u,v) }
  const font = (small ? '10px' : '12px') + ' Consolas, monospace'
  ctx.save()
  ctx.fillStyle = '#09090a'
  ctx.fillRect(0,0,width,height)
  ctx.font = font
  ctx.fillStyle = '#c1c1c6'
  ctx.textAlign = 'left'
  ctx.fillText(chart.y,8,16,width/2)
  ctx.textAlign = 'right'
  ctx.fillText(chart.x,right,height-9,width*.75)
  ctx.strokeStyle = '#28282b'
  ctx.lineWidth = 1
  ctx.beginPath()
  for (let i=0;i<=cols;i++) {
    const x = left + i/cols*(right-left), val = xmin + i/cols*(xmax-xmin)
    line(x,top,x,bottom)
    ctx.textAlign = i===cols ? 'right' : i ? 'center' : 'left'
    ctx.fillText(format(log ? 10**val : val,3),x,bottom+19,(right-left)/cols*.85)
  }
  ctx.textAlign = 'right'
  for (let i=0;i<=rows;i++) {
    const y = top + i/rows*(bottom-top)
    if (digital) {
      if (i !== rows) ctx.fillText(series[i].name,left-8,Y(2*(rows-i-1)+.5)+4,left-10)
    } else ctx.fillText(format(ymax-i/rows*(ymax-ymin),3),left-7,y+4,left-11)
    line(left,y,right,y)
  }
  ctx.stroke()
  if (!digital && ymin < 0) {
    ctx.strokeStyle='#616166'; ctx.beginPath(); line(left,Y(0),right,Y(0));ctx.stroke()
  }
  series.forEach(({name,style,points},i) => {
    ctx.strokeStyle = ctx.fillStyle = colors[i%colors.length]
    if (!digital && series.length > 1) ctx.fillText(name,right-i*76,16,69)
    ctx.lineWidth = style === 'stem' && points.length > width/3 ? 1 : 1.8
    ctx.lineJoin = 'round'
    ctx.beginPath()
    points.forEach(([x,y],idx) => {
      if (style === 'stem') line(X(x),Y(0),X(x),Y(y))
      else if (!idx) ctx.moveTo(X(x),Y(y))
      else ctx.lineTo(X(x),Y(y))
    })
    ctx.stroke()
    if (style === 'dots' || style === 'stem' && points.length < 80) {
      for (const [x,y] of points) {
        ctx.beginPath();ctx.arc(X(x),Y(y),2.5,0,2*Math.PI);ctx.fill()
      }
    }
  })
  if (cursor >= 0 && series[0].points[cursor]) {
    const [x,y] = series[0].points[cursor]
    ctx.strokeStyle = ctx.fillStyle = '#fff'
    ctx.beginPath();line(X(x),top,X(x),bottom);ctx.stroke()
    ctx.beginPath();ctx.arc(X(x),Y(y),4,0,2*Math.PI);ctx.fill()
  }
  ctx.restore()
}
export function paint(canvas, chart, cursor = -1) {
  const width = canvas.clientWidth, height = canvas.clientHeight
  if (!width || !height) return
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(width*ratio)
  canvas.height = Math.round(height*ratio)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.scale(ratio,ratio)
  drawChart(ctx,chart,width,height,cursor)
}
