// 无 DOM、无随机采样。误差预算全部以秒计，输入单位由仪器面板声明。
export function check(ok, message) {
  if (!ok) throw new RangeError(message)
}
export const alias = (f, fs) => Math.abs(f - Math.round(f / fs) * fs)
export const width = n => Math.max(1, BigInt(n).toString(2).length)
export function adc(n, reference, voltage) {
  const lsb = reference / 2 ** n
  const code = Math.max(0, Math.min(2 ** n - 1, Math.floor(voltage / lsb)))
  return { lsb, code, decoded: lsb * code, snr: 6.02 * n + 1.76 }
}
export function chrono(x) {
  const sampled = x.mode === 'sample', line = x.finish === 'line'
  const vth = x.supply * x.threshold / 100, tau = x.pull * x.cap * 1e-6
  const thresholdSensitivity = (x.tolerance || 0) * .001 * tau / (x.supply - vth)
  const delay = -tau * Math.log1p(-x.threshold / 100)
  const noise = x.noise / 1000, margin = Math.min(vth, x.supply - vth)
  check(noise < margin, '噪声已超过阈值裕量，减小噪声或调整阈值。')
  const { lsb, code, snr } = adc(x.bits, x.ref, vth)
  check(!sampled || vth < x.ref, '阈值超出 ADC 量程，请增加参考电压。')
  const clk = 1e-6 / x.mhz, period = 1e-3 / x.rate, linePeriod = 1e-3 / x.lineRate
  const counts = Math.round(x.time / clk), tick = sampled ? period : clk
  const random = [
    ['触发噪声', noise * tau / (x.supply - vth)],
    [sampled ? '采样相位' : '计数取整', tick / Math.sqrt(12)]
  ]
  if (!sampled) {
    if (x.sync === 'yes') random.push(['同步器两端', clk / Math.sqrt(6)])
    random.push(['边沿抖动', Math.SQRT2 * x.jitter * 1e-12])
  }
  if (line) random.push(['终点行相位', linePeriod / Math.sqrt(12)])
  const ucS = Math.hypot(...random.map(([, s]) => s)), US = 2 * ucS
  const drift = x.time * x.ppm * 1e-6, manual = x.manual * 1e-3
  const bias = drift + manual, targetS = x.target / 1000
  check(x.time + bias > 0, '差分偏移过大，模拟的计时间隔须为正。')
  const verdict = Math.abs(bias) + US <= targetS ? '满足目标' : '超出目标'
  // 单次示值采用最近刻度，区间按未取整的期望值给出，避免重复计入相位误差。
  const center = x.time + bias
  const tMeasuredS = Math.round(center / tick) * tick
  const derived = { tau, vth, delay, thresholdSensitivity, triggerDelay: delay + x.debounce * 1e-3 + x.prop * 1e-9,
    lsb, code, snr, sigmaQ: lsb / Math.sqrt(12), clk, counts, bits: width(counts),
    drift, period, linePeriod, blurMM: x.speed * x.exposure * .001 }
  return { derived, measured: { tMeasuredS, intervalS: [center - US, center + US] },
    budget: { random, bias, ucS, k: 2, US, targetS, verdict }, manualBias: manual,
    bypassedStages: [sampled ? 'counter' : 'adc', ...(!line ? ['line'] : [])] }
}

// 以周期窗作相干增益修正，返回单边峰值谱，保留直流与奈奎斯特端点。
export function fft(samples, fs, windowName = 'hann') {
  const n = samples.length
  check(n >= 16 && n <= 65536 && !(n & (n - 1)) && fs > 0, 'FFT 长度须为 16 至 65536 的 2 次幂，采样率须为正。')
  const re = new Float64Array(n), im = new Float64Array(n)
  let sum = 0, power = 0
  for (let i = 0; i < n; i++) {
    const t = 2 * Math.PI * i / n
    const w = windowName === 'hann' ? .5 - .5 * Math.cos(t)
      : windowName === 'hamming' ? .54 - .46 * Math.cos(t)
      : windowName === 'blackman' ? .42 - .5 * Math.cos(t) + .08 * Math.cos(2 * t) : 1
    re[i] = samples[i] * w
    sum += w
    power += w * w
  }
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1
    for (; j & b; b >>= 1) j ^= b
    j ^= b
    if (i < j) [re[i], re[j]] = [re[j], re[i]]
  }
  for (let size = 2; size <= n; size *= 2) {
    for (let j = 0; j < size / 2; j++) {
      const a = -2 * Math.PI * j / size, c = Math.cos(a), s = Math.sin(a)
      for (let i = j; i < n; i += size) {
        const k = i + size / 2, u = c * re[k] - s * im[k], v = c * im[k] + s * re[k]
        re[k] = re[i] - u
        im[k] = im[i] - v
        re[i] += u
        im[i] += v
      }
    }
  }
  const spectrum = Array.from({ length: n / 2 + 1 }, (_, i) =>
    [i * fs / n, Math.hypot(re[i], im[i]) * (i && i !== n / 2 ? 2 : 1) / sum])
  return { spectrum, gain: sum / n, enbwHz: fs * power / (sum * sum) }
}

export function rlc(r, l, c, parallel = false) {
  const f0 = 1 / (2 * Math.PI * Math.sqrt(l * c))
  const q = parallel ? r * Math.sqrt(c / l) : Math.sqrt(l / c) / r
  const zeta = .5 / q
  return { f0, q, zeta, bandwidth: f0 / q,
    overshoot: zeta < 1 ? 100 * Math.exp(-Math.PI * zeta / Math.sqrt(1 - zeta * zeta)) : 0 }
}
export function response(type, ratio, q = 1) {
  const x = type === 'bp' ? q * (ratio - 1 / ratio) : type === 'hp' ? -1 / ratio : ratio
  return [-20 * Math.log10(Math.hypot(1, x)), -Math.atan(x) * 180 / Math.PI]
}
export function e24(x) {
  check(x > 0 && Number.isFinite(x), '电阻须为正数。')
  const unit = 10 ** (Math.floor(Math.log10(x)) - 1)
  return unit * [10,11,12,13,15,16,18,20,22,24,27,30,33,36,39,43,47,51,56,62,68,75,82,91,100]
    .find(n => n * unit >= x * (1 - 1e-12))
}
export function uart(clockHz, baud, fractional) {
  const raw = clockHz / (16 * baud)
  const brr = Math.round(raw * 16)
  check(raw >= 1 && (!fractional || brr <= 65535), '分频超出 16 倍过采样范围，请调整时钟或波特率。')
  const divisor = fractional ? brr / 16 : Math.round(raw)
  const actual = clockHz / (16 * divisor)
  return { divisor, actual, error: (actual / baud - 1) * 100, brr: fractional ? brr : null }
}
export function parseBase(input, base) {
  const s = input.trim().toUpperCase()
  check(/^-?[0-9A-Z]{1,64}$/.test(s), '请填写最多 64 位数字，可带负号。')
  let result = 0n
  for (const digit of s.replace(/^-/, '')) {
    const v = parseInt(digit, 36)
    check(v < base, `${base} 进制中没有数字 ${digit}。`)
    result = result * BigInt(base) + BigInt(v)
  }
  return s.startsWith('-') ? -result : result
}
export function addSigned(a, b, n) {
  const fit = x => BigInt.asIntN(n, x)
  check(fit(a) === a && fit(b) === b, '操作数超出所选有符号位宽。')
  return { value: fit(a + b), overflow: fit(a + b) !== a + b,
    binary: BigInt.asUintN(n, a + b).toString(2).padStart(n, '0') }
}

// 布尔表达式白名单语法，按 ! > & > ^ > | 递归下降，不执行输入代码。
export function truth(input) {
  const s = input.toUpperCase().replace(/\s+/g, '')
  check(s.length <= 72 && /^[A-D!~&|^()]+$/.test(s) && /[A-D]/.test(s), '仅支持 A–D、! ~ & | ^ 和括号，最多 72 字符。')
  const names = [...new Set(s.match(/[A-D]/g))].sort()
  const rows = [], terms = []
  for (let i = 0; i < 2 ** names.length; i++) {
    const bits = i.toString(2).padStart(names.length, '0').split('').map(Number)
    let pos = 0
    function atom() {
      const token = s[pos++]
      if (token === '~' || token === '!') return 1 - atom()
      if (token === '(') {
        const value = expr(0)
        check(s[pos++] === ')', '缺少右括号。')
        return value
      }
      check(names.includes(token), '缺少操作数，请检查表达式。')
      return bits[names.indexOf(token)]
    }
    function expr(level) {
      if (level === 3) return atom()
      const op = '|^&'[level]
      let v = expr(level + 1)
      while (s[pos] === op) {
        pos++
        const r = expr(level + 1)
        v = op === '|' ? v | r : op === '^' ? v ^ r : v & r
      }
      return v
    }
    const value = expr(0)
    check(pos === s.length, '表达式不完整，请检查括号或运算符。')
    rows.push([...bits, value])
    if (value) terms.push(i)
  }
  return { names, rows, terms }
}
export function timing(x) {
  check(x.min <= x.max, '组合逻辑最短延迟不能大于最长延迟。')
  const critical = x.tcq + x.max + x.setup + x.unc - x.skew
  check(critical > 0, '偏斜超出本单周期模型的范围。')
  return { setup: x.period - critical, hold: x.tcq + x.min - x.hold - x.skew, fmax: 1000 / critical }
}
export function toBits(byte, length = 8, reverse = false) {
  const bits = byte.toString(2).padStart(length, '0').split('').map(Number)
  return reverse ? bits.reverse() : bits
}


// 最多四个变量，穷举 3^n 个立方项，剔除非质项后按项数和文字数择优覆盖。
export function minimize(names, terms) {
  if (!terms.length) return '0'
  if (terms.length === 2 ** names.length) return '1'
  const target = terms.reduce((bits, i) => bits | (1 << i), 0)
  const options = []
  function expand(index, bits, expression, literals) {
    if (index === names.length) {
      if ((bits & target) === bits) options.push({ bits, expression, literals })
      return
    }
    const pos = 1 << (names.length - index - 1)
    let ones = 0
    for (let i = 0; i < 2 ** names.length; i++) if (i & pos) ones |= 1 << i
    expand(index + 1, bits, expression, literals)
    expand(index + 1, bits & ones, expression + names[index], literals + 1)
    expand(index + 1, bits & ~ones, expression + '¬' + names[index], literals + 1)
  }
  expand(0, (1 << 2 ** names.length) - 1, '', 0)
  const primes = options.filter(a => !options.some(b => a !== b && (a.bits & b.bits) === a.bits))
  const memo = new Map([[0,{terms:[],cost:0}]])
  function cover(bits) {
    if (memo.has(bits)) return memo.get(bits)
    let best
    for (const p of primes) {
      if (!(p.bits & (bits & -bits))) continue
      const next = cover(bits & ~p.bits)
      const cost = next.cost + 100 + p.literals
      if (!best || best.cost > cost) best = { terms:[p.expression,...next.terms], cost }
    }
    memo.set(bits,best)
    return best
  }
  return cover(target).terms.join(' + ')
}

// 用整数分子和分母逐位生成小数，不经过二进制浮点数。
export function convertBase(input, from, to, digits = 16) {
  const parts = input.toUpperCase().replace(/^-/, '').split('.')
  check(parts.length <= 2 && parts.every(p => /^[0-9A-Z]{1,64}$/.test(p)), '请填写整数或以小数点分隔的数字。')
  const sign = input.startsWith('-') ? '-' : ''
  const whole = parseBase(parts[0],from).toString(to).toUpperCase()
  const denominator = BigInt(from) ** BigInt(parts[1]?.length || 0)
  let remainder = parts[1] ? parseBase(parts[1],from) : 0n, fraction = ''
  while (remainder && fraction.length < digits) {
    remainder *= BigInt(to)
    fraction += (remainder / denominator).toString(to).toUpperCase()
    remainder %= denominator
  }
  return sign + whole + (fraction ? '.' + fraction : '') + (remainder ? '…' : '')
}
