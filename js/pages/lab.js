import { esc, publicLink, copyText, toast } from '../utils.js'
import { instruments, shortcuts } from '../lab/index.js'
import { devices, fieldsOf, validate } from '../lab/devices.js'
import { format, metric, paint } from '../lab/charts.js'
import { buildReport, download, saveExperiment, toStudio } from '../lab/export.js'

// 当前标签页内按浏览器访问记录记住现场，后退时恢复，不把草稿写到 URL 或持久存储。
const snapshots = new Map()
const no = i => String(i+1).padStart(2,'0')
const each = (items,fn) => items.map(fn).join('')
const tools = () => `<section class="le-directory">
  <div class="le-heading"><h2>快捷计算</h2><span>12 / TOOLS</span></div>
  <div class="le-toolgrid">${each(shortcuts,([id,name,intro],i)=>`
    <a href="#/lab/tools/${id}"><span>${no(i)}</span><div><b>${name}</b><small>${intro}</small></div><i aria-hidden="true">↗</i></a>`)}
  </div>
  <a class="le-back" href="#/tools">查找田径计算工具 →</a>
</section>`

function observe(canvas, draw, signal) {
  draw()
  const observer = new ResizeObserver(draw)
  observer.observe(canvas)
  signal.addEventListener('abort',()=>observer.disconnect(),{once:true})
}

function landing(page,signal,toolsOnly,unknown) {
  document.title = (toolsOnly ? '快捷计算' : '工程实验室') + ' · HLGDW'
  page.innerHTML = `<div class="le">
    <header class="le-intro">
      <h1>${toolsOnly?'TOOLS':'LAB'}<span>.</span> <small>${toolsOnly?'快捷计算':'工程实验室'}</small></h1>
      <nav aria-label="实验室导航">${toolsOnly?'<a href="#/lab" data-return-list>← 返回实验室</a>':
        `<a href="#/lab/tools">${shortcuts.length} 个计算器 ↗</a><a href="#/lab/intelligence">AI 图鉴 ↗</a>`}</nav>
    </header>
    ${unknown?'<p role="alert">此计算器暂不可用，请从下方选择。</p>':''}
    ${toolsOnly?tools():`<section class="le-demo">
      <div>
        <span class="le-code">计时链路</span>
        <h2>跑完百米，<br>时钟偏了多少？</h2>
        <p>以 10 秒为基准，改变晶振频偏，看误差怎样累积。</p>
        <a class="le-primary" href="#/lab/chrono">进入 CHRONO <span aria-hidden="true">↗</span></a>
      </div>
      <figure>
        <figcaption>时钟偏差 <output for="le-live"></output></figcaption>
        <canvas role="img" aria-label="10 秒内时钟偏差随时间线性变化"></canvas>
        <label for="le-live">晶振偏移 <span></span></label>
        <input id="le-live" type="range" min="-200" max="200" value="50">
      </figure>
    </section>
    <section class="le-directory">
      <div class="le-heading"><h2>其他仪器</h2></div>
      ${each(instruments.filter(([id])=>id!=='chrono'),([id,name,summary])=>`<a class="le-entry" href="#/lab/${id}">
        <b>${id.toUpperCase()}</b><strong>${name}</strong>
        <p>${summary}</p><i aria-hidden="true">↗</i></a>`)}
    </section>`}
  </div>`
  if (toolsOnly) return
  const canvas = page.querySelector('canvas'), slider = page.querySelector('#le-live')
  const visit = history.state?.hlgdwVisit
  if (snapshots.get(visit)?.demo) slider.value = snapshots.get(visit).demo
  signal.addEventListener('abort',()=>remember(visit,{demo:slider.value}),{once:true})
  function demo() {
    const x = validate(devices.chrono.budget,{ppm:slider.value})
    const { chart,metrics } = devices.chrono.budget.solve(x)
    page.querySelector('.le-demo output').textContent = metric(metrics[0])
    page.querySelector('.le-demo label span').textContent = slider.value + ' ppm'
    page.querySelector('.le-primary').href = '#/lab/chrono?ppm='+slider.value
    paint(canvas,chart)
  }
  slider.addEventListener('input',demo,{signal})
  observe(canvas,demo,signal)
}

function remember(visit,state) {
  if (!visit) return
  snapshots.set(visit,state)
  if (snapshots.size > 48) snapshots.delete(snapshots.keys().next().value)
}

function field(f,x) {
  const value = x[f.key], id = 'le-'+f.key
  const args = `id="${id}" name="${f.key}" aria-describedby="le-error"`
  return `<div class="le-field">
    <label for="${id}"><b>${f.label}</b>${f.unit?` <span>${f.unit}</span>`:''}</label>
    ${f.options?`<select ${args}>${each(f.options,([key,name])=>`<option value="${key}" ${key===value?'selected':''}>${name}</option>`)}</select>`:
      `<input ${args} ${f.text?'type="text" maxlength="72" spellcheck="false"':
        `type="number" min="${f.min}" max="${f.max}" step="${f.integer?1:'any'}"`} value="${esc(value)}">`}
    ${f.step?`<input type="range" data-slider="${f.key}" min="${f.min}" max="${f.max}" step="${f.step}" value="${esc(value)}" aria-label="调整${f.label}">`:''}
  </div>`
}

function controls(dev,x) {
  if (dev===devices.chrono.budget) {
    // 只重排台面。输入约束、默认值、计算顺序始终以 devices 中的定义为准。
    const {fields}=dev
    const signal = new Set(['mode','supply','pull','cap','threshold','tolerance','noise','hyst','debounce','prop','bits','ref','rate'])
    const grouped = [
      ['信号与采样',fields.filter(f=>signal.has(f.key))],
      ['时钟与判读',fields.filter(f=>f.key!=='time' && !signal.has(f.key))]
    ]
    return field(fields.find(f=>f.key==='time'),x)+each(grouped,([name,list])=>`
      <details><summary>${name}<small></small></summary>
        <div class="le-fields">${each(list,f=>field(f,x))}</div>
      </details>`)
  }
  const groups = [...new Set(dev.fields.map(f=>f.group||'参数设置'))]
  return each(groups,(name,i)=>{
    const list=dev.fields.filter(f=>(f.group||'参数设置')===name)
    return `<details ${i===0?'open':''}><summary>${name}</summary><div class="le-fields">${each(list,f=>field(f,x))}</div></details>`
  })
}

function readings(r,chrono,open) {
  const values = list=>`<dl class="le-readings">${each(list,([name,v,u])=>`<div><dt>${esc(name)}</dt>
    <dd>${esc(format(v,10))} <small>${esc(u)}</small></dd></div>`)}</dl>`
  const note = r.note?`<p class="le-note">${esc(r.note)}</p>`:''
  const table = r.table?`<table><thead><tr>${each(r.table[0],v=>`<th scope="col">${esc(v)}</th>`)}</tr></thead>
       <tbody>${each(r.table.slice(1),row=>`<tr>${each(row,v=>`<td>${esc(format(v))}</td>`)}</tr>`)}</tbody></table>`:''
  if (!chrono) return values(r.metrics)+note+table+(r.explanation?`<p class="le-explain">${esc(r.explanation)}</p>`:'')
  return values(r.metrics.slice(0,6))+note+`
    <details class="le-budget" ${open?'open':''}>
      <summary>信号链读数与误差分量</summary>
      ${values(r.metrics.slice(6))}${table}
    </details>`
}

function link(hash,tab,dev,x,plotIndex) {
  const params = new URLSearchParams()
  if (!hash.startsWith('#/lab/tools/')) params.set('tab',tab)
  if (plotIndex) params.set('plot',plotIndex)
  for (const f of dev.fields) if (x[f.key] !== f.def || f.key==='time') params.set(f.key,x[f.key])
  return hash + (params.size?'?'+params:'')
}

export default async function render(page,{ hash,params = new URLSearchParams(),signal }) {
  const [,,id,tool] = hash.split('/')
  const quick = id==='tools'
  if (!id || quick && !Object.hasOwn(devices.tools,tool)) return landing(page,signal,quick,Boolean(tool))
  const list = devices[id], tabs = Object.keys(list)
  const tab = quick ? tool : tabs.includes(params.get('tab')) ? params.get('tab') : tabs[0]
  const dev = list[tab], visit = history.state?.hlgdwVisit
  const chrono = id==='chrono'
  const cached = snapshots.get(visit)
  const previous = cached?.dev === dev && cached?.hash === hash ? cached : null
  const raw = previous?.values || fieldsOf(dev,params)
  const heading = quick?'TOOLS':id.toUpperCase()
  const title = heading + ' · ' + dev.title
  document.title = title + ' · HLGDW'
  const reset = '<button type="button" data-action="reset">恢复默认</button>'
  const presets = dev.presets.length?`<div class="le-chips">${each(dev.presets,([name],i)=>`<button type="button" data-preset="${i}">${name}</button>`)}${chrono?reset:''}</div>`:''
  page.innerHTML = `<div class="le${chrono?' le-chrono':''}">
    <header class="le-head">
      <a class="le-back" href="${quick?'#/lab/tools':'#/lab'}" data-return-list>← ${quick?'快捷计算':'工程实验室'}</a>
      <h1>${heading}<span>.</span> <small>${dev.title}</small></h1>
      ${chrono?'<div class="le-code">教学模拟</div>':''}
    </header>
    ${quick||tabs.length<2?'':`<nav class="le-tabs" aria-label="选择实验">${each(tabs,t=>`<a href="${hash}?tab=${t}" ${t===tab?'aria-current="page"':''}>${list[t].title}</a>`)}</nav>`}
    <div class="le-bench">
      <form class="le-console" autocomplete="off" novalidate>
        <div class="le-top"><h2>输入</h2>${chrono?'<span>调整后自动计算</span>':reset}</div>
        ${chrono?'':presets}
        <div class="le-live" hidden><span></span><output></output></div>
        <div class="le-knobs">${controls(dev,raw)}</div>
        <div id="le-error" role="alert" hidden></div>
        ${chrono?`<details class="le-presets"><summary>实验预设与重置</summary>${presets}</details>`:''}
      </form>
      <div class="le-result">
        <figure class="le-display">
          <div class="le-top"><h2>读数</h2><div class="le-plots"></div></div>
          <canvas role="img" aria-label="实验数据曲线，读数见下表"></canvas>
          <div class="le-cursor" hidden><label for="le-probe">游标</label><input type="range" min="0" step="1" value="0" id="le-probe">
            <output for="le-probe"></output></div>
        </figure>
        <div class="le-values"></div>
        <p class="le-status" role="status"></p>
        <details class="le-theory"><summary>${chrono?'说明与依据':'公式与假设'}</summary>
          <p>${esc(dev.formula)}</p>${chrono?'<p class="le-explain"></p>':''}<small>${esc(dev.source)}</small>
        </details>
        <section class="le-report">
          <div class="le-heading"><h2>实验记录</h2><span>LOCAL / 仅保存在本机</span></div>
          <label for="le-note">备注</label><input id="le-note" type="text" maxlength="280" placeholder="可选，随记录保存">
          <div class="le-actions">
            <button class="le-primary" data-action="save">保存到我的实验</button>
            <button data-action="copy">复制参数链接</button>
            <a class="le-studio">去 STUDIO 制图 ↗</a>
            <a class="le-race" hidden>带基准用时去第五道 ↗</a>
          </div>
          ${chrono?'<details class="le-export"><summary>导出报告与数据</summary>':''}
          <div class="le-actions">${chrono?'':'<span>导出</span>'}
            <button data-action="png">PNG 报告</button><button data-action="csv">CSV 数据</button><button data-action="json">JSON 参数</button>
          </div>
          ${chrono?'</details>':''}
        </section>
      </div>
    </div>
  </div>`
  const find = selector=>page.querySelector(selector)
  const form=find('.le-console'), canvas=find('canvas'), knobs=find('.le-knobs'), error=find('#le-error')
  const output=find('.le-values'), plots=find('.le-plots'), resultArea=find('.le-result')
  const note=find('#le-note'), probe=find('#le-probe'), race=find('.le-race'), studio=find('.le-studio')
  let current = null, preset = previous?.preset || 'custom'
  let selected = previous?.selected ?? (params.get('tab')==='spectrum' ? 1 : Number(params.get('plot') || 0))
  const live=find('.le-live')
  if (previous) note.value=previous.note
  signal.addEventListener('abort',()=>{
    if (current) remember(visit,{dev,hash,preset,selected,values:current.values,note:note.value,probe:probe.value,
      sections:[...page.querySelectorAll('.le-bench details')].map(section=>section.open)})
  },{once:true})
  function redraw() {
    if (!current) return
    const idx = probe.parentElement.hidden ? -1 : Number(probe.value)
    paint(canvas,current.chart,idx)
    if (idx >= 0) {
      const [x,y] = current.chart.series[0].points[idx]
      const label = format(x) + ' → ' + format(y)
      find('.le-cursor output').textContent = label
      probe.setAttribute('aria-valuetext',label)
    }
  }
  function switchChart(resetProbe) {
    const { result,values } = current
    const variants = result.plots || [['曲线',result.chart]]
    if (!Number.isInteger(selected) || !variants[selected]) selected=0
    current.chart = variants[selected][1]
    studio.href=toStudio(current,note.value)
    current.href = link(hash,tab,dev,values,selected)
    const first = current.chart.series[0]
    probe.parentElement.hidden = first.style==='digital'
    probe.max = first.points.length-1
    if (resetProbe) probe.value = Math.floor(first.points.length/2)
    canvas.setAttribute('aria-label',current.chart.x+' 与 '+current.chart.y+'，数值和参数见读数区')
    if (plots.childElementCount !== variants.length && variants.length>1)
      plots.innerHTML=each(variants,([name],i)=>`<button data-plot="${i}">${name}</button>`)
    for (const btn of plots.children) btn.setAttribute('aria-pressed',Number(btn.dataset.plot)===selected)
    redraw()
  }
  function solve() {
    const source = Object.fromEntries(new FormData(form))
    form.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid')
    try {
      const values=validate(dev,source), result=dev.solve(values)
      current={id,tab,dev,title,values,result,preset}
      error.hidden=true; error.textContent=''
      resultArea.hidden=false
      output.innerHTML=readings(result,chrono,find('.le-budget')?.open)
      if (chrono) {
        const [signalSummary,clockSummary]=knobs.querySelectorAll('summary small')
        signalSummary.textContent=values.mode==='sample'?`ADC · ${values.rate} kHz · ${values.bits} bit`:`时钟计数 · 阈值 ${values.threshold}%`
        clockSummary.textContent=`${values.mhz} MHz · ${values.ppm} ppm · ${values.finish==='line'?'线阵相机':'光电门'}`
        find('.le-explain').textContent=result.explanation
      }
      live.hidden=false
      const primary=result.metrics[0]
      live.querySelector('span').textContent=primary[0]
      live.querySelector('output').textContent=metric(primary)
      find('.le-status').textContent=result.metrics.slice(0,3).map(m=>m[0]+' '+metric(m)).join('，')
      race.hidden = !(id==='chrono' && values.time>=5 && values.time<=60)
      if (!race.hidden) race.href='#/arena/race?time='+values.time.toFixed(2)+'&from=chrono'
      switchChart(true)
    } catch (err) {
      current=null
      live.hidden=true
      if (chrono) knobs.querySelectorAll('summary small').forEach(el=>{el.textContent=''})
      resultArea.hidden=true; error.hidden=false; error.textContent=err.message
      if (err.key) {
        const invalid=form.elements.namedItem(err.key)
        invalid?.setAttribute('aria-invalid','true')
        const section=invalid?.closest('details')
        if (section) section.open=true
      }
    }
  }
  form.addEventListener('submit',e=>e.preventDefault(),{signal})
  form.addEventListener('input',e=>{
    const target=e.target
    if (target.dataset.slider) form.elements.namedItem(target.dataset.slider).value=target.value
    else {
      const slider=target.parentElement.querySelector('input[type="range"]')
      if (slider) slider.value=target.value
    }
    preset='custom'
    solve()
  },{signal})
  note.addEventListener('input',()=>{ if (current) studio.href=toStudio(current,note.value) },{signal})
  probe.addEventListener('input',redraw,{signal})
  page.addEventListener('click',async e=>{
    const btn=e.target.closest('button')
    if (!btn) return
    const action=btn.dataset.action
    if (action==='reset'||btn.hasAttribute('data-preset')) {
      const [label,data]=dev.presets[btn.dataset.preset] || ['default',{}]
      const values=validate(dev,data)
      if (chrono && action!=='reset' && current) values.time=current.values.time
      const expanded=[...knobs.querySelectorAll('details')].map(section=>section.open)
      knobs.innerHTML=controls(dev,values)
      knobs.querySelectorAll('details').forEach((section,i)=>{section.open=expanded[i]})
      preset=label
      solve()
      return
    }
    if (!current) return
    if (btn.hasAttribute('data-plot')) {
      selected=Number(btn.dataset.plot)
      switchChart(true)
    } else if (action==='copy') await copyText(publicLink(current.href),btn)
    else if (action) {
      try {
        if (action==='save') {
          saveExperiment(current,note.value)
          toast('已保存到我的实验')
        } else {
          btn.disabled=true
          await download(buildReport(current,note.value),action)
        }
      } catch (err) { toast(err.message || '操作失败，请稍后重试。') }
      finally { btn.disabled=false }
    }
  },{signal})
  solve()
  if (previous) {
    probe.value=previous.probe
    page.querySelectorAll('.le-bench details').forEach((section,i)=>{section.open=previous.sections[i]})
  }
  observe(canvas,redraw,signal)
}
