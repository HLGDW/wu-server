import { check, alias, width, adc, chrono, fft, response, rlc, e24, uart, parseBase, addSigned, truth, timing, toBits, minimize, convertBase } from './math.js'
import { shortcuts } from './index.js'

const PI = Math.PI
const seq = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
const num = (key, label, def, unit, min, max, integer = false, step = 0) => ({ key, label, def, unit, min, max, integer, step })
const text = (key, label, def) => ({ key, label, def, text: true })
const select = (key, label, choices) => {
  const options = choices.map(c => Array.isArray(c) ? c : [String(c), String(c)])
  return { key, label, options, def: options[0][0] }
}
const group = (title, fields) => fields.map(f => ({ ...f, group: title }))
const device = (title, fields, solve, formula, source, presets = []) => ({ title, fields, solve, formula, source, presets })
const ref = 'Sedra & Smith《Microelectronic Circuits》'
const digital = 'Harris & Harris《Digital Design and Computer Architecture》'
const dsp = 'Oppenheim & Schafer《Discrete-Time Signal Processing》'
const stm = 'STMicroelectronics RM0008，具体寄存器以芯片手册为准'
const clock = (def = 50) => num('mhz', '输入时钟', def, 'MHz', .001, 1000)
const depth = num('bits', '量化位数', 12, 'bit', 2, 24, true, 1)
const powers = n => select('n', '采样点数 N', [64, ...seq(n - 3, i => 2 ** (i + 4)).filter(v => v !== 64)])
const baud = num('baud', '目标波特率', 115200, 'Bd', 300, 1e7, true)
const supply = num('supply', '电源电压', 5, 'V', .001, 1000)
const resistance = (def = 1000) => num('r', '电阻 R', def, 'Ω', .001, 1e7)
const cap = num('c', '电容 C', 100, 'nF', .001, 1e9)
const ind = num('l', '电感 L', 10, 'mH', .000001, 1e6)
const freq = num('freq', '输入频率', 2250, 'Hz', 0, 1e9)
const rate = num('fs', '采样率', 3200, 'Hz', .001, 1e9)
const hex = (n, len = 2) => '0x' + n.toString(16).padStart(len, '0').toUpperCase()
const band = (name, points, style = 'line') => ({ name, points, style })
const plot = (x, y, ...series) => ({ x, y, series })
const curve = (name, end, fn, n = 160) => band(name, seq(n + 1, i => [end * i / n, fn(end * i / n)]))
const meter = (metrics, chart, note = '', other = {}) => ({ metrics, chart, note, ...other })
const transfer = (gain, limit) => plot('输入 / V', '输出 / V', curve('输出', limit, x => x * gain))
const decay = (tau, amp, label) => plot('时间 / ms', label, curve('阶跃响应', tau * 5000, t => amp * -Math.expm1(-t / 1000 / tau)))
const bode = (type, f, q = 1, phase = false) => plot('频率 / Hz · 对数', phase ? '相位 / °' : '增益 / dB',
  band(phase ? '相位' : '幅频', seq(401, i => {
    const ratio = 10 ** (i / 100 - 2)
    return [f * ratio, response(type, ratio, q)[phase ? 1 : 0]]
  })))
const nominal = '仅计算理想元件，未计寄生参数、温漂与容差。'
const ticket = (start, end, rows) => plot(start, end, band('离散值', rows, 'stem'))

export function fieldsOf(dev, params) {
  return Object.fromEntries(dev.fields.map(f => [f.key, params.get(f.key) ?? f.def]))
}
export function validate(dev, raw) {
  const x = {}
  for (const f of dev.fields) {
    const value = String(raw[f.key] ?? f.def).trim()
    try {
      check(value && value.length <= 72, f.label + '不能为空或超过 72 字符。')
      if (f.options) {
        check(f.options.some(([id]) => id === value), f.label + '选项无效。')
        x[f.key] = value
      } else if (f.text) x[f.key] = value
      else {
        check(/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(value), f.label + '请按标注单位输入数值。')
        const v = Number(value)
        check(v >= f.min && v <= f.max && (!f.integer || Number.isInteger(v)),
          `${f.label}需在 ${f.min}–${f.max} ${f.unit} 之间${f.integer ? '，且为整数' : ''}。`)
        x[f.key] = v
      }
    } catch (error) { error.key = f.key; throw error }
  }
  return x
}

const timer = device('计时误差预算', [
  ...group('计时条件', [
    num('time', '基准用时', 10, 's', .01, 3600),
    select('mode', '测量方式', [['counter','时钟计数'],['sample','ADC 采样']]),
    num('ppm', '时钟频偏', 50, 'ppm', -1000, 1000, true, 1),
    num('target', '容许误差', 1, 'ms', .000001, 1000),
    num('manual', '终点减起点的额外偏移', 0, 'ms', -1000, 1000)
  ]),
  ...group('触点与比较器', [
    num('supply', '上拉电压', 3.3, 'V', .1, 24), num('pull', '上拉电阻', 1, 'kΩ', .001, 1000),
    num('cap', '寄生电容', 10, 'nF', .001, 10000), num('threshold', '阈值 / 电源', 50, '%', 1, 99, false, 1),
    num('tolerance', '阈值偏差参考值', 33, 'mV', 0, 1000),
    num('noise', '输入噪声 σ', 2, 'mV', 0, 200), num('hyst', '迟滞宽度', 50, 'mV', 0, 1000),
    num('debounce', '去抖时间', 2, 'ms', 0, 100), num('prop', '传播延迟', 50, 'ns', 0, 1e6)
  ]),
  ...group('计数器与采样', [
    clock(100), num('jitter', '边沿抖动 σ', 5, 'ps', 0, 1e6),
    select('sync', '两级同步器', [['yes','接入'],['no','旁路']]), depth,
    num('ref', 'ADC 参考电压', 3.3, 'V', .1, 24), num('rate', '采样率', 100, 'kHz', .1, 100000)
  ]),
  ...group('终点判读', [
    select('finish', '判读方式', [['line','线阵相机'],['gate','理想光电门']]),
    num('lineRate', '行频', 100, 'kHz', .1, 10000),
    num('exposure', '曝光时间', 5, 'µs', .001, 10000), num('speed', '冲线速度', 10, 'm/s', .1, 20)
  ])
], x => {
  const report = chrono(x), d = report.derived, b = report.budget, sampled = x.mode === 'sample'
  const labels = ['时钟漂移', '触发边沿', '误差分量']
  const charts = [
    plot('用时 / s', '偏差 / µs', curve(labels[0], x.time, t => t * x.ppm)),
    { ...decay(d.tau, x.supply, '电压 / V'),
      series: [...decay(d.tau, x.supply).series, curve('阈值', d.tau * 5000, () => d.vth)] },
    ticket('序号见分量表', '标准差 / µs', b.random.map(([, sigma], i) => [1 + i, sigma * 1e6]))
  ]
  const warnings = []
  if (x.hyst < 6 * x.noise) warnings.push('迟滞小于 6σ，边沿可能重复触发。')
  if (x.noise * .006 > Math.min(d.vth, x.supply - d.vth)) warnings.push('噪声接近阈值裕量，小信号近似可能失效。')
  if (x.finish === 'line' && x.exposure > d.linePeriod * 1e6) warnings.push('曝光长于行周期，请检查相机是否允许重叠曝光。')
  if (b.verdict === '超出目标') {
    const major = b.random.reduce((a,r)=>a[1]>r[1]?a:r)[0]
    warnings.push(Math.abs(b.bias) > b.US
      ? '系统偏差占主导，建议检查' + (Math.abs(d.drift) >= Math.abs(report.manualBias) ? '时钟频偏。' : '起终点差分偏移。')
      : '随机误差中，' + major + '的贡献最大。')
  }
  return meter([
    ['系统偏差', b.bias * 1e6, 'µs'], ['扩展不确定度 U', b.US * 1e6, 'µs'],
    ['模拟示值', report.measured.tMeasuredS, 's'], ['误差目标', b.verdict, ''],
    ['合成标准差', b.ucS * 1e6, 'µs'], ['保守误差 |b| + U', (Math.abs(b.bias) + b.US) * 1e6, 'µs'],
    ['门限穿越', d.delay * 1e6, 'µs'], ['单端触发延迟', d.triggerDelay * 1000, 'ms'],
    ['阈值引起的时移约',d.thresholdSensitivity*1e6,'µs'],
    ...(sampled ? [['采样周期', d.period * 1e6,'µs'], ['ADC 码宽', d.lsb * 1000,'mV'], ['量化噪声 σ', d.sigmaQ * 1000,'mV'], ['理想信噪比',d.snr,'dB']]
      : [['计数周期', d.clk * 1e9, 'ns'], ['标称计数',d.counts,'次'], ['计数值位宽',d.bits,'bit']]),
    ...(x.finish === 'line' ? [['曝光位移',d.blurMM,'mm']] : [])
  ], charts[0], warnings.join(' '), {
    plots: labels.map((label, i) => [label, charts[i]]), report,
    table: [['随机分量', 'σ / µs', '方差占比 %'], ...b.random.map(([key, sigma], i) => [`${i+1} · ${key}`, sigma * 1e6, (sigma / b.ucS) ** 2 * 100])],
    explanation: '相同的触发延迟和阈值偏移在两端相消。阈值时移由穿越点斜率线性估计。仅计一端触发噪声、一次读数取整与独立相位误差。时钟偏差单列。曝光位移与 ADC 幅值量化仅作参考。模拟示值按最近刻度取整，无随机注入。'
  })
}, 'τ = RC，t₀ = −τ ln(1−Vth/VDD)，σt ≈ σv τ/(VDD−Vth)。b = t·ppm·10⁻⁶ + 差分偏移。均匀取整 σ = 周期/√12，同步两端独立合成。U = 2√Σσ²。用 |b| + U 与目标比较，供教学推演，不作赛事裁判依据。',
'JCGM 100:2008 · GUM / ADI MT-001 / ' + ref,
[['精密时基', { ppm: 1, lineRate: 200 }], ['缓慢边沿', { mode:'sample', pull:10, cap:100, finish:'gate' }], ['大幅漂移', { ppm: 200 }]])

const waves = [
  rate, powers(12), select('window','周期窗',[['hann','Hann'],['rect','矩形'],['hamming','Hamming'],['blackman','Blackman']]),
  ...[1,2,3,4].flatMap(i => group('通道 ' + i, [
    num('freq'+i, '频率', [0,150,450,750,900][i], 'Hz', 0, 1e7),
    num('a'+i, '峰值幅度', i === 1 ? 1 : i === 2 ? .4 : 0, 'V', 0, 10, false, .01),
    num('p'+i, '初相', 0, '°', -360, 360, false, 1)
  ]))
]
const sampling = device('采样与 FFT', waves, x => {
  const n = Number(x.n), active = [1,2,3,4].filter(i => x['a'+i] > 0)
  check(active.length > 0, '至少保留一个非零幅度的通道。')
  check(active.every(i => x['freq'+i] / x.fs <= 1e5), '输入频率过高，请提高采样率。')
  const wave = t => active.reduce((y,i) => y + x['a'+i] * Math.sin(PI * (2 * x['freq'+i] * t + x['p'+i] / 180)), 0)
  const data = seq(n, i => wave(i / x.fs)), { spectrum, gain, enbwHz } = fft(data, x.fs, x.window)
  const [f, peak] = spectrum.reduce((a,b) => a[1] >= b[1] ? a : b)
  const samples = data.map((v,i) => [i * 1000 / x.fs,v])
  const time = plot('时间 / ms', '电压 / V', band('采样序列', samples, n <= 128 ? 'dots' : 'line'))
  const magnitude = ticket('频率 / Hz','峰值 / V',spectrum)
  const issues = active.filter(i => x['freq'+i] >= x.fs / 2)
  return meter([['主峰频率', peak < 1e-10 ? '无有效峰' : f, 'Hz'],['峰值幅度', peak, 'V'],['频点间隔',x.fs / n,'Hz'],
    ['记录时长', n * 1000 / x.fs,'ms'],['相干增益',gain,''],['等效噪声带宽',enbwHz,'Hz']],
    time, issues.length ? '通道 ' + issues.join('、') + ' 达到或超过奈奎斯特频率，可能丢失相位或发生混叠。' : '', {
      plots:[['时域',time],['频谱',magnitude]],
      table:[['通道','输入 / Hz','折叠 / Hz'], ...active.map(i => [i,x['freq'+i],alias(x['freq'+i],x.fs)])]
    })
}, 'x[n] = Σ Aᵢ sin(2π fᵢn/fs + φᵢ)。Δf = fs/N。单边峰值 = 2|X[k]|/Σw，直流和奈奎斯特点不加倍。非整周期采样会引起谱泄漏。幅度设为 0 可关闭通道。',
dsp + ' / Harris 1978', [['单音', {a2:0}],['混叠', {freq1:2250, a2:0}],['谱泄漏', {freq1:175,a2:0,window:'rect'}]])
const filter = device('滤波响应', [
  select('type','拓扑',[['rc','RC 低通'],['hp','RC 高通'],['rl','RL 低通'],['bp','串联 RLC 带通']]),
  resistance(1000), cap, ind
], x => {
  const { f0,q } = rlc(x.r, x.l / 1e3, x.c / 1e9)
  const f = x.type === 'bp' ? f0 : 1 / (2 * PI * (x.type === 'rl' ? x.l / (x.r * 1e3) : x.r * x.c / 1e9))
  const [gain,phase] = response(x.type,1,q), chart = bode(x.type,f,q)
  return meter([[x.type === 'bp' ? '中心频率' : '截止频率',f,'Hz'],['该点增益',gain,'dB'],['该点相位',phase,'°']],
    chart, '', { plots:[['幅频',chart],['相频',bode(x.type,f,q,true)]] })
}, 'RC 低通与高通取 τ = RC，RL 低通取 τ = L/R，fc = 1/(2πτ)。串联 RLC 带通取电阻两端电压。仅使用所选拓扑包含的元件。',ref)


const quick = {}
function tool(id, fields, solve, formula, source = ref, presets = []) {
  quick[id] = device(shortcuts.find(row => row[0] === id)[1], fields, solve, formula, source, presets)
}
tool('ohm', [
  select('known','已知量',[['vr','电压、电阻'],['ir','电流、电阻'],['vi','电压、电流']]),
  num('v','电压',12,'V',0,1000),num('i','电流',2,'A',0,1e4),resistance(6),
  select('connection','组合',[['one','单只'],['parallel','两只并联'],['series','两只串联']]),
  num('other','第二只电阻',6,'Ω',.001,1e7)
], x => {
  let r = x.connection === 'one' ? x.r : x.connection === 'series' ? x.r + x.other : 1 / (1 / x.r + 1 / x.other)
  if (x.known === 'vi') {
    check(x.i && x.v && x.connection === 'one', '由电压电流反推时请使用单只电阻，且电压、电流均须为正。')
    r = x.v / x.i
  }
  const v = x.known === 'ir' ? x.i * r : x.v, i = v / r
  return meter([['电流',i,'A'],['功率',v*i,'W'],['等效电阻',r,'Ω'],['电压',v,'V']],
    plot('电压 / V','电流 / A',curve('伏安关系',v || 1,t => t/r)))
}, 'V = IR，P = VI。仅使用所选的两项已知量，串并联时使用两只电阻。' + nominal)
tool('divider',[supply, num('r1','上臂 R₁',10,'kΩ',.000001,1e4),num('r2','下臂 R₂',10,'kΩ',.000001,1e4),
  num('load','负载 RL · 0 表示开路',10,'kΩ',0,1e6)], x => {
  const open = x.supply * x.r2/(x.r1+x.r2), thevenin = x.r1*x.r2/(x.r1+x.r2)
  const out = x.load ? open * x.load / (x.load + thevenin) : open
  return meter([['输出电压',out,'V'],['空载电压',open,'V'],['相对偏差',100*(out/open-1),'%'],['输出电阻',thevenin,'kΩ']],
    plot('负载 / kΩ','输出 / V',curve('负载曲线',Math.max(10*thevenin,x.load),v => open*v/(v+thevenin))))
}, '空载输出 = VDD·R₂/(R₁+R₂)，接入负载后以下臂与负载并联值替换 R₂。忽略信号源内阻。')
tool('led',[supply,num('drop','正向压降',2.2,'V',.01,999),num('current','目标电流',20,'mA',.001,1000),
  num('power','电阻额定功率',125,'mW',.01,1e6)], x => {
  const head = x.supply - x.drop
  check(head > 0,'电源电压必须高于 LED 正向压降。')
  const r = head*1000/x.current, rounded = e24(r), current = head*1000/rounded, p = head*current
  return meter([['E24 电阻',rounded,'Ω'],['实际电流',current,'mA'],['电阻功耗',p,'mW'],['理论电阻',r,'Ω'],['理论功耗',x.current*head,'mW']],
    plot('电源 / V','电流 / mA',curve('恒压降模型',x.supply*1.2,v => Math.max(0,v-x.drop)*1000/rounded)),
    p >= x.power ? '达到或超过电阻额定功率，请重新校核热设计。' : '')
}, 'R = (VDD−Vf)/I，按 E24 向上取值。正向压降视为常量，器件电流上限需查数据手册。')
for (const rc of [true,false]) {
  tool(rc ? 'rc' : 'rl',[resistance(rc ? 10000 : 100),rc ? cap : ind,supply], x => {
    const tau = rc ? x.r*x.c/1e9 : x.l/(x.r*1e3)
    return meter([['时间常数',tau*1e6,'µs'],['截止频率',1/(2*PI*tau),'Hz'],['10% → 90%',tau*1e3*Math.log(9),'ms'],['5τ',tau*5000,'ms']],
      decay(tau, rc ? x.supply : x.supply*1000/x.r, rc ? '电容电压 / V' : '电感电流 / mA'))
  }, '串联零初态，τ = ' + (rc ? 'RC' : 'L/R') + '，fc = 1/(2πτ)，上升时间 = τ ln 9。' + nominal)
}
tool('rlc',[select('top','连接方式',[['series','串联'],['parallel','并联']]),resistance(10),ind,cap], x => {
  const { f0,q,zeta,bandwidth,overshoot } = rlc(x.r,x.l/1000,x.c/1e9,x.top === 'parallel')
  return meter([['谐振频率',f0,'Hz'],['品质因数',q,''],['带宽',bandwidth,'Hz'],['阻尼比',zeta,''],
    ['二阶低通过冲',overshoot,'%'],...(zeta < 1 ? [['阻尼振荡频率',f0*Math.sqrt(1-zeta*zeta),'Hz']] : []),...(zeta < .7 ? [['2% 调节约',4000/(zeta*2*PI*f0),'ms']] : [])],bode('bp',f0,q))
}, 'f₀ = 1/(2π√LC)，串联 Q = √(L/C)/R，并联取倒数。ζ = 1/(2Q)。曲线为归一化谐振带通响应，过冲与调节时间按同极点二阶低通估计，调节时间仅在 ζ < 0.7 时列出。')
tool('opamp',[select('type','配置',[['inv','反相'],['non','同相']]),num('ri','输入电阻',1,'kΩ',.001,1e4),
  num('rf','反馈电阻',10,'kΩ',.001,1e4),num('vin','输入电压',.2,'V',-100,100),
  num('rail','对称电源 ±',5,'V',.01,100),num('gbw','增益带宽积',1,'MHz',.001,1e4),
  num('sr','压摆率',.5,'V/µs',.0001,1e5),num('pk','输出峰值',2,'V',.001,100)], x => {
  const noise = 1+x.rf/x.ri, av = x.type === 'inv' ? -x.rf/x.ri : noise, v = x.vin*av
  return meter([['信号增益',av,'×'],['理想输出',v,'V'],['小信号带宽',x.gbw*1000/noise,'kHz'],['满功率带宽',x.sr*1000/(2*PI*x.pk),'kHz']],
    transfer(av,Math.max(Math.abs(x.vin),x.rail/Math.abs(av))),
    Math.max(Math.abs(v), x.pk) >= x.rail ? '达到或超过电源轨，理想增益会失效。' : '')
}, '反相增益 −Rf/Rin，同相 1+Rf/Rin。单极点电压反馈运放带宽约为 GBW/(1+Rf/Rin)，按噪声增益估算。满功率带宽 = SR/(2πVpk)。')
tool('db',[num('ratio','线性比值',10,'×',1e-12,1e12),num('dbm','绝对功率',0,'dBm',-120,90,false,.5),resistance(50)], x => {
  const p = 10**(x.dbm/10)
  return meter([['幅度比',20*Math.log10(x.ratio),'dB'],['功率比',10*Math.log10(x.ratio),'dB'],['绝对功率',p,'mW'],['有效值',Math.sqrt(p*x.r/1000),'V']],
    plot('功率 / dBm','电压 / V',curve('Vrms',40,i => Math.sqrt(10**(i/10)*x.r/1000))))
}, '等阻抗时，幅度比用 20 log₁₀，功率比用 10 log₁₀。独立输入 dBm 计算 mW = 10^(dBm/10) 和 Vrms = √(PR)。')
tool('sample',[freq,rate,powers(16)], x => {
  const f = alias(x.freq,x.fs), df=x.fs/x.n, k=Math.round(f/df)
  return meter([['折叠频率',f,'Hz'],['频点间隔',df,'Hz'],['记录时长',x.n*1000/x.fs,'ms'],['最近频点 k',k,''],['MATLAB 下标',k+1,'']],
    plot('输入 / Hz','折叠 / Hz',curve('折叠',x.fs*2,freq => alias(freq,x.fs))),
    x.freq >= x.fs/2 ? '达到或超过奈奎斯特频率。' : '')
}, 'f折叠 = |f−round(f/fs) fs|，频点间隔 Δf = fs/N。图示前两个采样频率周期。',dsp)
tool('counter',[clock(80),num('time','目标周期',2.5,'ms',.000001,1e9),num('ppm','时钟频偏',50,'ppm',-1000,1000)], x => {
  const n = Math.round(x.time*x.mhz*1000)
  check(n >= 1, '目标周期不足半个时钟周期。')
  return meter([['计数次数',n,'次'],['从 0 计数终值',n-1,''],['终值位宽',width(n-1),'bit'],['次数位宽',width(n),'bit'],
    ['取整标准差',1000/(x.mhz*Math.sqrt(12)),'ns'],['时钟偏差',x.time*x.ppm*.001,'µs']],
    plot('时间 / ms','计数',curve('累计计数',x.time,t => Math.round(t*x.mhz*1000))))
}, 'N = round(T · fclk)。从 0 计至 N−1，终值位宽和存储 N 本身的位宽在 2 的整数次幂处可能不同。',digital)
tool('uart',[clock(72),baud,select('kind','分频器',[['frac','STM32 · 16 倍'],['int','整数 · 16 倍']]),num('limit','误差提醒',2,'%',.01,100)],x => {
  const { divisor,actual,error,brr } = uart(x.mhz*1e6,x.baud,x.kind==='frac')
  return meter([['实际波特率',actual,'Bd'],['相对误差',error,'%'],['分频值',divisor,''],...(brr ? [['BRR',hex(brr,4),'']] : [])],
    plot('位序号','累积时间差 / µs',curve('时序偏移',10,n => n*1e6*(1/actual-1/x.baud),10)),
    Math.abs(error) > x.limit ? '超出自定误差提醒值，接收端容限需查具体手册。' : '')
}, 'USARTDIV = fclk/(16·baud)，整数方案四舍五入，分数方案以 1/16 为步长取整。误差 = 实际值/目标值 − 1。',stm,
[['整数偏差',{mhz:16,kind:'int'}],['分数修正',{mhz:50,kind:'frac'}]])
tool('adc',[depth,num('ref','参考电压',3.3,'V',.01,100),num('vin','输入电压',1,'V',-100,100),
  num('tau','采样时间常数',10,'µs',.00001,1e6),num('sinad','实测 SINAD',68,'dB',0,200)], x => {
  const {lsb,code,decoded,snr} = adc(x.bits,x.ref,x.vin)
  return meter([['量化码',code,''],['LSB',lsb*1000,'mV'],['码下界',decoded,'V'],['理想 SNR',snr,'dB'],
    ['ENOB',(x.sinad-1.76)/6.02,'bit'],['采集时间 >',x.tau*(x.bits+1)*Math.LN2,'µs']],
    plot('输入 / V','输出码',curve('传输特性',x.ref,v => adc(x.bits,x.ref,v).code)),
    x.vin < 0 || x.vin >= x.ref ? '输入已钳位到量程边界。' : '')
}, '理想单极性 ADC，LSB = Vref/2ᴺ，码值向下取整。整幅正弦 SNR ≈ 6.02N+1.76 dB。采集时间按一阶阶跃稳定到半 LSB 估计。','ADI MT-001 / IEEE Std 1241')
const division = device('时钟分频',[clock(),num('n','分频比',4,'',1,1e6,true)],x => {
  const lo = x.n===1 ? .5 : Math.floor(x.n/2)/x.n
  return meter([['输出频率',x.mhz/x.n,'MHz'],['单沿占空比',lo*100,'%'],['反相占空比',100-lo*100,'%']],
    pulse(1000*x.n/x.mhz,lo),x.n%2 && x.n>1 ? '奇数分频需利用双沿才能得到 50% 占空比。' : '')
},'fout = fin/N。N = 1 时假定输入占空比 50%。忽略真实时钟的抖动。',digital)
function pulse(period,duty) {
  return plot('时间 / ns','电平',band('输出',seq(3,i => [[i*period,1],[(i+duty)*period,1],[(i+duty)*period,0],[(i+1)*period,0]]).flat()))
}
const pwm = device('PWM',[clock(),num('freq','目标频率',1000,'Hz',1,1e9),num('duty','目标占空比',30,'%',0,100,false,.1)],x => {
  const n = Math.round(x.mhz*1e6/x.freq), high = Math.round(x.duty/100*n)
  check(n >= 2,'每周期须有至少两个计数。')
  return meter([['总计数',n,''],['高电平计数',high,''],['占空比',high/n*100,'%'],['最大整位数',Math.floor(Math.log2(n)),'bit'],
    ['步进',100/n,'%'],['实际频率',x.mhz*1e6/n,'Hz']],pulse(n*1000/x.mhz,high/n))
},'每周期 N 取最近整数。f = fclk/N，D = Nhigh/N。使用边沿对齐模式。',digital)
const peripheral = device('定时器',[clock(72),num('psc','预分频 PSC',71,'',0,65535,true),num('arr','重装值 ARR',999,'',0,2**32-1,true),
  select('width','ARR 位宽',['16','8','32'])], x => {
  check(x.arr < 2**x.width, '重装值超出所选位宽。')
  const t = (x.arr+1)*(x.psc+1)/(x.mhz*1e6)
  return meter([['周期',t*1000,'ms'],['频率',1/t,'Hz'],['最长周期',2**(+x.width)*65536/(x.mhz*1e6),'s']],
    plot('时间 / ms','计数',curve('上计数',t*1000,u => Math.floor(u/(t*1000)*x.arr))))
},'边沿对齐向上计数，T = (ARR+1)·(PSC+1)/fck，PSC 取 16 位，输入实际外设时钟。',stm)


function lanes(series, unit = '位时间') {
  return plot(unit, '逻辑电平', ...series.map(([key,points],i) => band(key,points.map(([t,v]) => [t,2*(series.length-i-1)+v]), 'digital')))
}
function cells(bits) {
  return bits.flatMap((v,i) => [[i,v],[i+1,v]])
}
const binaryPlot = bits => lanes([['位串',cells(bits.split('').map(Number))]],'位序 · 高位在左')
const base = device('进制转换',[text('value','输入数字','255'),num('from','输入进制',10,'',2,36,true),num('to','输出进制',16,'',2,36,true)], x => {
  const convert = base => convertBase(x.value,x.from,base)
  const bits = convert(2)
  return meter([['目标进制',convert(x.to),''],['十进制',convert(10),''],['十六进制',convert(16),''],['二进制',bits,''],['八进制',convert(8),'']],
    binaryPlot(bits.replace(/[-.…]/g,'')))
},'用整数分子和分母逐位换算，小数最多保留 16 位，省略号表示截断。图中按绝对值展示位串，不含符号和小数点。',digital)
const word = num('width','位宽',8,'bit',4,64,true,1)
const complement = device('补码',[word,text('a','有符号十进制整数','-13')], x => {
  const a = parseBase(x.a,10), bound = 1n << BigInt(x.width-1)
  const { binary } = addSigned(a,0n,x.width)
  return meter([['补码',binary,''],['无符号读数',String(BigInt.asUintN(x.width,a)),''],['十六进制',hex(BigInt.asUintN(x.width,a),Math.ceil(x.width/4)),''],
    ['有符号范围',`${-bound} … ${bound-1n}`,''],['无符号范围',`0 … ${2n*bound-1n}`,'']],binaryPlot(binary))
},'n 位负数按 2ⁿ−|x| 编码。有符号范围为 −2ⁿ⁻¹ 至 2ⁿ⁻¹−1。',digital)
const arithmetic = device('位宽与溢出',[word,select('signed','操作数类型',[['yes','有符号'],['no','无符号']]),text('a','操作数 A','127'),text('b','操作数 B','1'),
  select('op','运算',[['add','加法'],['sub','减法'],['mul','乘法']])],x => {
  const a = parseBase(x.a,10), b = parseBase(x.b,10), n = x.width
  const signed = x.signed==='yes'
  if (signed) addSigned(a,b,n)
  else check([a,b].every(v=>BigInt.asUintN(n,v)===v), '操作数超出所选无符号位宽。')
  const exact = x.op==='add' ? a+b : x.op==='sub' ? a-b : a*b
  const actual = signed ? BigInt.asIntN(n,exact) : BigInt.asUintN(n,exact), bits = BigInt.asUintN(n,actual).toString(2).padStart(n,'0')
  const unsigned = v => BigInt.asUintN(n,v)
  const carry = x.op==='add' ? unsigned(a)+unsigned(b) > unsigned(-1n) : unsigned(a) < unsigned(b)
  return meter([['数学结果',String(exact),''],['截断结果',String(actual),''],['通用全精度位宽',x.op==='mul'?2*n:n+1,'bit'],
    [signed?'有符号溢出':'无符号溢出',Number(exact!==actual),''],...(x.op==='mul'?[]:[[x.op==='sub'?'借位':'进位',Number(carry),'']]),['结果位串',bits,'']],
    binaryPlot(bits),actual!==exact ? '结果超出范围，已按所选位宽截断。' : '')
},'以相同位宽运算。全精度加减需 n+1 位，乘法需 2n 位。进位、借位按无符号位串判断。',digital)
const boolean = device('真值表',[text('expr','布尔表达式','(A&B)|(!A&C)')], x => {
  const {names,rows,terms} = truth(x.expr), zero = rows.map((r,i) => r.at(-1) ? -1 : i).filter(i => i>=0)
  return meter([['最小项','Σm('+terms.join(',')+')',''],['最大项','ΠM('+zero.join(',')+')',''],['最简与或式',minimize(names,terms),''],['输出为 1',terms.length,'行']],
    lanes([...names,'Y'].map((name,i) => [name,cells(rows.map(row => row[i]))]),'输入组合编号'),'',{table:[[...names,'Y'],...rows]})
},'用 A、B、C、D 表示变量。优先级由高到低为括号、非 ! 或 ~、与 &、异或 ^、或 |。变量按字母序从高位到低位排列。最简式中 ¬ 表示非，相邻变量表示与，+ 表示或。',digital)
const path = device('时序裕量',[num('period','时钟周期',5,'ns',.001,1e6),num('tcq','时钟到 Q',.38,'ns',0,1e6),
  num('max','组合最大延迟',3.8,'ns',0,1e6),num('min','组合最小延迟',.05,'ns',0,1e6),
  num('setup','建立时间',.55,'ns',0,1e6),num('hold','保持时间',.1,'ns',0,1e6),
  num('unc','建立不确定度',.21,'ns',0,1e6),num('skew','捕获时钟偏斜',0,'ns',-1e6,1e6)],x => {
  const r = timing(x)
  return meter([['建立裕量',r.setup,'ns'],['保持裕量',r.hold,'ns'],['建立限制频率',r.fmax,'MHz']],
    plot('时钟周期 / ns','裕量 / ns',curve('建立',x.period*2,t => t-x.period+r.setup),curve('保持',x.period*2,()=>r.hold)),
    r.hold < 0 ? '保持违例，降低频率无法修复。' : r.setup < 0 ? '建立违例，尝试增加周期或缩短组合路径。' : '')
},'建立 = T−unc+skew−tcq−pdmax−setup。保持 = tcq+pdmin−hold−skew。正偏斜指捕获时钟更晚。单周期、同一时钟域，tcq 为两端简化值。',digital,[['建立违例',{max:4.1}],['保持违例',{skew:.4}]])

function byte(s, n = 8) {
  check(/^(?:0x)?[\da-f]{1,2}$/i.test(s) && parseInt(s,16) < 2**n, '请输入位宽范围内的十六进制字节，可带 0x 前缀。')
  return parseInt(s,16)
}
const serial = device('UART',[text('data','数据字节','0x53'),baud,select('bits','数据位',['8','7','6','5']),
  select('parity','校验',[['none','无'],['even','偶校验'],['odd','奇校验']]),select('stop','停止位',['1','1.5','2'])],x => {
  const bits = toBits(byte(x.data,+x.bits),+x.bits,true)
  const p = x.parity === 'none' ? [] : [bits.reduce((a,b)=>a^b,Number(x.parity==='odd'))]
  const frame = [0,...bits,...p], length = frame.length + Number(x.stop)
  return meter([['帧时长',length*1e6/x.baud,'µs'],['单个位',1e6/x.baud,'µs'],['发送顺序',bits.join(''),''],['校验位',p.join('')||'无','']],
    lanes([['TX',[[-1,1],[0,1],...cells(frame),[frame.length,1],[length,1]]]]),
    x.stop==='1.5'||(x.bits==='5'&&x.stop==='2') ? '此停止位组合需核对具体器件支持。' : '',{
      table:[['起始','数据 · 低位先','校验','停止宽度'],[0,bits.join(''),p.join('')||'—',x.stop]]
    })
},'逻辑空闲高，起始低，低位先发。偶校验使数据与校验位合计 1 的个数为偶数。仅示意逻辑帧。',stm)
const i2c = device('I²C',[text('addr','七位地址','0x50'),text('reg','寄存器地址','0x10'),text('data','数据字节','0x3C'),
  select('dir','传输方向',[['write','写寄存器'],['read','重复起始读']]),select('speed','时钟 / kHz',['100','400','1000']),
  num('pull','上拉电阻',4.7,'kΩ',.01,1e4),num('cap','总线电容',100,'pF',.1,1e5)],x => {
  const a = byte(x.addr,7)*2, read = x.dir==='read'
  const words = [['地址 + W',a,0],['寄存器',byte(x.reg),0],...(read?[['重复起始 + R',a+1,0]]:[]),['数据',byte(x.data),Number(read)]]
  let t = 0
  const sda = [], scl = []
  function level(start,duration,d,c) {
    sda.push([start,d],[start+duration,d])
    scl.push([start,c],[start+duration,c])
  }
  function start() {
    level(t,.25,1,t===0 ? 1 : 0); level(t+.25,.25,1,1); level(t+.5,.25,0,1); level(t+.75,.25,0,0)
    t++
  }
  level(-.5,.5,1,1)
  words.forEach(([,word,ack],i) => {
    if (i===0 || (i===2 && read)) start()
    for (const b of [...toBits(word),ack]) {
      level(t,.25,b,0); level(t+.25,.5,b,1); level(t+.75,.25,b,0)
      t++
    }
  })
  level(t,.25,0,0); level(t+.25,.25,0,1); level(t+.5,.5,1,1)
  return meter([['写地址',hex(a),''],['读地址',hex(a+1),''],['0 → 70% 上升',-x.pull*x.cap*Math.log(.3)/1000,'µs'],
    ['纯时钟时长',words.length*9000/x.speed,'µs']],lanes([['SCL',scl],['SDA',sda]],'时钟周期'),'',{
      table:[['顺序','字节','位序','第九位'],...words.map(([key,b,ack])=>[key,hex(b),toBits(b).join(''),ack?'NACK':'ACK'])]
    })
},'高位先发，第九位低电平为 ACK。读末字节时主机发 NACK。上升时间按 −RC ln(0.3) 估计。时长不含起止条件、时钟拉伸与仲裁。','NXP UM10204 · I²C-bus specification and user manual')
const spi = device('SPI',[text('tx','MOSI','0x9A'),text('rx','MISO','0x53'),select('mode','模式',['0','1','2','3']),
  select('order','位序',[['msb','高位先'],['lsb','低位先']]),clock(1)],x => {
  const pol = x.mode>>1, phase = x.mode&1, tx = toBits(byte(x.tx),8,x.order==='lsb'), rx = toBits(byte(x.rx),8,x.order==='lsb')
  const clk = seq(16,i=>[[i/2,pol^(1-i%2)],[(i+1)/2,pol^(1-i%2)]]).flat()
  const line = bits => cells(bits).map(([t,b])=>[t-(1-phase)*.5,b])
  return meter([['采样沿',pol===phase ? '上升沿' : '下降沿',''],['CPOL / CPHA',pol+' / '+phase,''],['发送位序',tx.join(''),''],['时长',8/x.mhz,'µs']],
    lanes([['CS',[[-1,1],[-.5,1],[-.5,0],[8,0],[8,1],[8.5,1]]],['SCLK',[[-1,pol],[0,pol],...clk,[8.5,pol]]],['MOSI',line(tx)],['MISO',line(rx)]],'时钟周期'),'',{
      table:[['位序','发送','接收'],...tx.map((b,i)=>[i+1,b,rx[i]])]
    })
},'CPOL 定义空闲电平，CPHA = 0 在前沿采样，CPHA = 1 在后沿采样，另一沿更新。CS 低有效，图中忽略建立与保持时间。','Motorola SPI Block Guide V03.06')

export const devices = {
  chrono: { budget: timer }, scope: {time:sampling, filter},
  logic: {base,complement,width:arithmetic,truth:boolean,timing:path},
  circuit: Object.fromEntries(Object.entries(quick).slice(0,7)),
  clock: {div:division,pwm,timer:peripheral,uart:quick.uart,adc:quick.adc},
  embed: {uart:serial,i2c,spi}, tools: quick
}
