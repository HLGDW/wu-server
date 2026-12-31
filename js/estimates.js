// All prices have to be supplied in the same currency. A cached token is part of the input.
export const calculators = {
  cost:{
    title:'调用成本', unit:'货币单位 / 月',
    fields:[
      ['input','每次输入 tokens',2400,0,1e8],['output','每次输出 tokens',600,0,1e8],
      ['cached','其中命中缓存',0,0,1e8],['calls','每日调用',30,1,1e7],['days','本月天数',30,1,31],
      ['inPrice','每百万输入单价',null,0,1e6,.000001],['outPrice','每百万输出单价',null,0,1e6,.000001],
      ['cachePrice','每百万命中单价',null,0,1e6,.000001]
    ],
    formula:'单次费用 =（未命中输入量 × 输入单价 + 命中量 × 命中单价 + 输出量 × 输出单价）÷ 1,000,000。用同一币种填写，未计阶梯、税费、额外服务与折扣。',
    sample:{inPrice:2,outPrice:8,cachePrice:.5,cached:400},
    compute({input,output,cached,calls,days,inPrice,outPrice,cachePrice}) {
      if(cached>input) throw Error('缓存量不能超过总输入量。');
      const parts=[(input-cached)*inPrice,cached*cachePrice,output*outPrice].map(n=>n/1e6);
      const one=parts.reduce((a,b)=>a+b,0);
      return [one*calls*days,[['每次',one],['每天',one*calls],['本月命中节省',(inPrice-cachePrice)*cached/1e6*calls*days]]];
    }
  },
  hardware:{
    title:'本地显存', unit:'GiB / 估算',
    fields:[
      ['size','总参数量（十亿）',8,.01,5000,.01],['bits','平均权重位宽',4,1,64,.01],
      ['layers','Transformer 层数',32,1,1024],['heads','每层 KV 头数',8,1,512],['dim','每头维度',128,1,2048],
      ['length','单序列上下文 tokens',8192,1,1e7],['batch','并行序列数',1,1,4096],
      ['bytes','KV 元素字节数',2,1,8],['extra','其他开销（GiB）',1.5,0,1e4,.01],['gpu','可用显存（GiB）',8,0,1e4,.01]
    ],
    formula:'权重 = 参数量 × 位宽 ÷ 8。KV 缓存 = 2 × 层数 × KV 头数 × 头维度 × 上下文 × 并行数 × 字节数。两项换算为 GiB 后加自填开销。按常规全上下文注意力、全部权重驻留计算。滑窗、混合架构、量化元数据与运行时分配可能改变结果。默认值为假想配置。',
    compute({size,bits,layers,heads,dim,length,batch,bytes,extra,gpu}) {
      const weights=size*1e9*bits/8/2**30, kv=2*layers*heads*dim*length*batch*bytes/2**30;
      const total=weights+kv+extra;
      return [total,[['权重 GiB',weights],['KV 缓存 GiB',kv],['剩余 GiB',gpu-total]]];
    }
  }
};

export function estimate(id,values) {
  const spec=calculators[id];
  const input={};
  for(const [key,label,,min,max,step=1] of spec.fields) {
    const raw=String(values[key]??'').trim();
    if(key==='cachePrice' && input.cached===0 && !raw) {input[key]=0;continue;}
    if(!raw) throw Error('请填写'+label+'。');
    const value=Number(raw);
    if(!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw) || !Number.isFinite(value) || value<min || value>max ||
        Math.abs(value/step-Math.round(value/step))>1e-5)
      throw Error(label+'需在 '+min+' 至 '+max+' 之间，步长 '+step+'。');
    input[key]=value;
  }
  return spec.compute(input);
}
