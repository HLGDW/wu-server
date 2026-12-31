// 静态索引独立于仪器，全站搜索无需加载信号处理模块。
export const instruments = [
  ['chrono', '计时链路', '从起跑触点到终点判读，推算一场百米的计时误差。', '计时器 误差预算 采样 判读 漂移 ppm 百米'],
  ['scope', '信号与频谱', '叠加波形、改变采样率，观察混叠、窗函数与滤波。', '示波器 FFT 频谱仪 奈奎斯特 滤波器 波特图'],
  ['logic', '数字逻辑', '拆开每一位，验证真值表与寄存器时序。', '二进制 进制转换 补码 溢出 布尔代数 真值表 FPGA 时序'],
  ['circuit', '模拟电路', '从直流分压到二阶谐振，观察元件取值的影响。', '模拟电子 电阻 电容 电感 运放 RLC'],
  ['clock', '时钟与外设', '把目标频率换算成分频、定时器与串口寄存器。', '分频 PWM 定时器 单片机 UART ADC'],
  ['embed', '总线时序', '逐位查看 UART、I²C 和 SPI 在线路上如何传输。', '嵌入式 串口 协议 I2C CPOL CPHA SPI']
]
export const shortcuts = [
  ['ohm', '欧姆定律', '电流与功率', 'U=IR P=UI'],
  ['divider', '负载分压', '开路与带载', '分压器 戴维南'],
  ['led', 'LED 限流', 'E24 向上取整', '发光二极管 限流电阻'],
  ['rc', 'RC 电路', '时间常数与截止频率', 'RC 低通 τ=RC'],
  ['rl', 'RL 电路', '阶跃电流与带宽', '电感 τ=L/R'],
  ['rlc', 'RLC 谐振', '阻尼与品质因数', '串联 并联 Q 带宽'],
  ['opamp', '运算放大器', '增益与满功率带宽', '运放 同相 反相 GBW SR'],
  ['db', '分贝换算', '幅度与功率比', 'dB 倍数 对数'],
  ['sample', '采样混叠', '折叠频率与分辨率', '采样 Nyquist 奈奎斯特'],
  ['counter', '计数器位宽', '计数次数与终值', 'FPGA 位宽 分频'],
  ['uart', '串口波特率', '分频与相对误差', 'UART BRR'],
  ['adc', 'ADC 量化', '输出码与采样保持', '模数转换 LSB SNR']
]
export const labIndex = [instruments, shortcuts].flatMap((list, group) =>
  list.map(([id, title, summary, tags]) => ({
    title: group ? title : `${id.toUpperCase()} · ${title}`,
    href: `#/lab/${group ? 'tools/' : ''}${id}`, summary,
    aliases: [id, '实验室', ...tags.split(' ')]
  }))
)
