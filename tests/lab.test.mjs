import test from 'node:test'
import assert from 'node:assert/strict'
import { labIndex, shortcuts } from '../js/lab/index.js'
import { devices, validate, fieldsOf } from '../js/lab/devices.js'
import { adc, addSigned, alias, chrono, e24, fft, parseBase, response, rlc, timing, truth, uart } from '../js/lab/math.js'
import { buildReport, csv, toStudio } from '../js/lab/export.js'

const near = (x,y,eps=1e-8)=>assert.ok(Math.abs(x-y)<eps, x+' ≠ '+y)
const solve = (name,raw={},id='tools')=>{
  const dev=devices[id][name]
  return dev.solve(validate(dev,raw))
}
const value = (name,raw={},id,position=0)=>solve(name,raw,id).metrics[position][1]
const race = raw=>chrono(validate(devices.chrono.budget,raw))

test('LAB / 18 条唯一索引，所有设备、预设与空查询均有确定且有限的结果',()=>{
  assert.equal(labIndex.length,18)
  assert.equal(new Set(labIndex.map(e=>e.href)).size,18)
  assert.equal(shortcuts.length,12)
  for(const list of Object.values(devices)) for(const dev of Object.values(list)) {
    const defaults=validate(dev,fieldsOf(dev,new URLSearchParams()))
    for(const [,raw] of [['default',defaults],...dev.presets]) {
      const values=validate(dev,raw), result=dev.solve(values)
      for(const [,v] of result.metrics) assert.ok(typeof v==='string'||Number.isFinite(v))
      for(const {points} of result.chart.series) assert.ok(points.every(row=>row.every(Number.isFinite)))
      assert.doesNotThrow(()=>JSON.stringify(result))
    }
    for(const f of dev.fields) {
      assert.throws(()=>validate(dev,{[f.key]:''}))
      if (!f.text) assert.throws(()=>validate(dev,{[f.key]:'<b>1</b>'}))
    }
  }
})

test('CHRONO / 同端延迟相消、差分偏移、频偏和独立分量预算',()=>{
  const {derived:d,budget:b,measured:m,bypassedStages}=race({})
  near(d.tau,1e-5)
  near(d.delay*1e6,6.9314718056)
  near(b.random[0][1]*1e9,12.1212121212)
  near(b.bias*1e6,500)
  near(b.US*1e6,5.77356,.00001)
  near(m.tMeasuredS,10.0005)
  assert.equal(d.bits,30)
  assert.equal(d.counts,1e9)
  assert.deepEqual(bypassedStages,['adc'])
  near(race({manual:-.5,prop:99,debounce:4}).budget.bias,0)
  assert.equal(race({ppm:300}).budget.verdict,'超出目标')
  near(race({time:9.58}).budget.bias*1e6,479)
  near(race({exposure:100}).derived.blurMM,1)
  const sample=race({mode:'sample',pull:10,cap:100,finish:'gate'})
  near(sample.budget.ucS*1e6,3.1309,.0001)
  assert.equal(sample.budget.random.length,2)
  assert.deepEqual(sample.bypassedStages,['counter','line'])
  assert.throws(()=>race({supply:.1,noise:100}))
  assert.throws(()=>race({mode:'sample',ref:1}))
})
test('CHRONO / 报告版本、分量和 Studio 参数可复算，CSV 过滤公式前缀',()=>{
  const dev=devices.chrono.budget, values=validate(dev,{time:12})
  const result=dev.solve(values)
  const state={id:'chrono',tab:'budget',dev,values,result,chart:result.chart,href:'#/lab/chrono?time=12',title:'计时'}
  const report=buildReport(state,'=1+1')
  assert.equal(report.schema,'chrono-report@1')
  assert.deepEqual(report.budget,race(report.inputs).budget)
  assert.ok(csv(report).includes('"'+"'=1+1"+'"'))
  const [route,query]=toStudio(state).split('?')
  assert.equal(route,'#/studio/templates/l-chrono')
  assert.equal(new URLSearchParams(query).get('rows').split(';').length,8)
})

test('SCOPE / 各窗相干增益、直流与奈奎斯特、折叠和滤波测试点',()=>{
  const tone=Array.from({length:64},(_,i)=>Math.sin(2*Math.PI*3*i/64))
  for(const name of ['rect','hann','hamming','blackman']) {
    near(fft(tone,3200,name).spectrum[3][1],1,1e-9)
    near(fft(tone.map(()=>1),3200,name).spectrum[0][1],1)
    near(fft(tone.map((_,i)=>i%2?-1:1),3200,name).spectrum[32][1],1)
  }
  const r=fft(tone,3200,'hann')
  near(r.gain,.5)
  near(r.enbwHz,75)
  assert.throws(()=>fft(tone.slice(1),3200))
  assert.equal(alias(2250,3200),950)
  near(value('time',{freq1:2250,a2:0},'scope'),950)
  near(response('lp',1)[0],-3.0102999566)
  near(response('lp',1)[1],-45)
  near(response('hp',1)[1],45)
  near(response('bp',1)[0],0)
})

test('LOGIC / 大整数精度、位宽与溢出、真值表优先级与时序',()=>{
  assert.equal(parseBase('FFFFFFFFFFFFFFFF',16),2n**64n-1n)
  assert.throws(()=>parseBase('102',2))
  assert.equal(addSigned(127n,1n,8).value,-128n)
  assert.equal(addSigned(-128n,-1n,8).overflow,true)
  assert.throws(()=>addSigned(-129n,0n,8))
  assert.equal(value('width',{op:'mul'},'logic',2),16)
  assert.deepEqual(truth('(A&B)|(!A&C)').terms,[1,3,6,7])
  assert.equal(truth('A&B|C^D').rows.length,16)
  for(const s of ['A|','A()',')B','eval(A)','A C','A&~','<img>']) assert.throws(()=>truth(s))
  const args=validate(devices.logic.timing,{})
  near(timing(args).setup,.06)
  near(timing(args).hold,.33)
  near(timing({...args,max:4.1}).setup,-.24)
  near(timing(args).fmax,1000/4.94)
})

test('CIRCUIT / 欧姆、分压、LED、RC、RL、RLC 和噪声增益',()=>{
  assert.equal(value('ohm'),2)
  assert.equal(value('ohm',{connection:'parallel'}),4)
  near(value('divider'),5/3)
  near(value('divider',{load:0}),2.5)
  assert.equal(e24(140),150)
  near(value('led',{},undefined,1),18.666666667)
  assert.ok(solve('led',{power:50}).note)
  assert.throws(()=>solve('led',{drop:5}))
  near(value('rc'),1000)
  near(value('rc',{r:1000}),100)
  near(value('rl'),100)
  near(value('rl',{r:200}),50)
  const r=rlc(10,.01,1e-7)
  near(r.f0,5032.9212104487)
  near(r.zeta,.0158113883)
  near(r.bandwidth,159.1549430919)
  near(r.q*rlc(10,.01,1e-7,true).q,1)
  assert.equal(value('opamp'),-10)
  assert.equal(value('opamp',{type:'non'}),11)
  near(value('opamp',{},undefined,2),1000/11)
  near(value('opamp',{},undefined,3),39.788735773)
  near(value('db'),20)
  near(value('db',{dbm:30},undefined,3),Math.sqrt(50))
  near(value('sample'),950)
  near(value('sample',{freq:100}),100)
})
test('CLOCK / 奇偶分频、PWM、定时、串口分频和 ADC',()=>{
  assert.equal(value('div',{},'clock'),12.5)
  near(value('div',{n:3},'clock',1),100/3)
  assert.equal(value('pwm',{},'clock',1),15000)
  assert.equal(value('pwm',{},'clock',3),15)
  assert.equal(value('timer',{},'clock'),1)
  near(value('timer',{},'clock',2),59.65232356)
  assert.throws(()=>solve('timer',{arr:256,width:8},'clock'))
  assert.equal(value('counter'),200000)
  assert.equal(value('counter',{mhz:1,time:.256},undefined,2),8)
  assert.equal(value('counter',{mhz:1,time:.256},undefined,3),9)
  assert.equal(uart(72e6,115200,true).brr,0x271)
  near(uart(16e6,115200,false).error,-3.549382716)
  near(uart(50e6,115200,true).error,.0064004,.00001)
  assert.equal(adc(12,3.3,1).code,1241)
  assert.equal(adc(12,3.3,3.3).code,4095)
  near(value('adc',{},undefined,5),90.109133473)
})
test('EMBED / UART 奇偶位、I²C 读写与 SPI 四种模式',()=>{
  assert.equal(value('uart',{},'embed',2),'11001010')
  assert.equal(value('uart',{parity:'even'},'embed',3),'0')
  near(value('uart',{stop:'1.5'},'embed'),10.5e6/115200)
  assert.equal(value('i2c',{},'embed'),'0xA0')
  assert.equal(value('i2c',{},'embed',1),'0xA1')
  assert.equal(solve('i2c',{dir:'read'},'embed').table.at(-1).at(-1),'NACK')
  assert.throws(()=>solve('i2c',{addr:'80'},'embed'))
  for(const mode of [0,1,2,3]) assert.equal(value('spi',{mode},'embed'),mode===0||mode===3?'上升沿':'下降沿')
  assert.equal(value('spi',{},'embed',2),'10011010')
})

test('LAB / 阈值偏差、无符号进位、分数进制和最简与或式',()=>{
  near(race({tolerance:33}).derived.thresholdSensitivity*1e6,.2)
  near(race({tolerance:33,pull:10,cap:100}).derived.thresholdSensitivity*1e6,20)
  assert.equal(value('width',{a:'15',b:'1',width:4,signed:'no'},'logic',1),'0')
  assert.equal(value('width',{a:'15',b:'1',width:4,signed:'no'},'logic',4),1)
  assert.equal(value('base',{value:'3.625',to:2},'logic'),'11.101')
  assert.equal(value('base',{value:'0.1',to:2},'logic'),'0.0001100110011001…')
  assert.equal(value('truth',{},'logic',2),'¬AC + AB')
  assert.equal(value('truth',{expr:'A&!A'},'logic',2),'0')
  assert.equal(value('truth',{expr:'A|!A'},'logic',2),'1')
})
test('SCOPE / STUDIO 仅带入当前曲线前 80 个真实数据点',()=>{
  const dev=devices.scope.time, values=validate(dev,{n:256}),result=dev.solve(values)
  const chart=result.plots[1][1]
  const href=toStudio({id:'scope',title:'频谱',dev,result,chart})
  const trace=new URLSearchParams(href.split('?')[1]).get('trace').split(',')
  assert.deepEqual(trace,chart.series[0].points.slice(0,80).map(([,y])=>y.toPrecision(4)))
})
