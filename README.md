# WU Studio

Personal tech studio site — 电子信息科学与技术 · 喜欢捣鼓 AI · 大模型 / AI Agent / 信号与系统

Live: https://wu-server.onrender.com (Singapore, Render free tier)

## Features
- Fixed nav + hero with live Singapore node status, dark/light theme toggle
- Project showcase with category filters (AI & Agent / 电子信息 / 实用工具)
- Online lab: live telemetry (`/api/status`), latency ping, DSP waveform + FFT lab,
  micro IT toolbox, web terminal easter-egg modal
- About: profile, skill matrix, milestones timeline, AI workflow
- Contact: email copy, GitHub link, message form (`POST /api/message`, in-memory)

Python stdlib only, zero dependencies (~20 MB RAM).

```bash
python server.py   # PORT env, default 10000
```

Projects are defined in the `PROJECTS` array in `index.html` — edit it to add your own.
