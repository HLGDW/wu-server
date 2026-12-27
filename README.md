# WU // SERVER

Personal cyber-lab & command center. 电子信息 · 喜欢捣鼓 AI · 大模型 / AI Agent / 信号与系统

- Live telemetry (`/api/status`): uptime, RAM usage, region, latency ping
- Signal & DSP lab: real-time waveform + FFT spectrum (Canvas)
- Web terminal: `help` / `whoami` / `stack` / `ping` / `uptime` / `matrix`
- Micro IT toolbox: JSON formatter, Base64/URL codec, password & UUID generator

Python stdlib only, zero dependencies. Runs on Render free tier (Singapore, 512 MB).

```bash
python server.py   # PORT env, default 10000
```
