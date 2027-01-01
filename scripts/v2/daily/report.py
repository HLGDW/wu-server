"""Only counts, source names and validated status codes belong in a public log."""
from datetime import date
import json
from pathlib import Path
import re
import sys

from sources import CST, FEEDS, instant


def number(value):
    if type(value) != int or value < 0:
        raise ValueError('invalid count')
    return value


def report(result):
    if (result['mode'] != 'daily' or result['policy'] != 'trial' or result['dry_run'] is not True
            or result['publish'] is not False or result['changed'] is not False):
        raise ValueError('trial must be read-only')
    issued = date.fromisoformat(result['date'])
    sampled = instant(result['sampled_at']).astimezone(CST)
    rows = []
    health = result['sources']
    count = number(result['pending'])
    ok = 0
    for key, stats in health.items():
        source = FEEDS[key].name
        status = stats['status']
        if not re.fullmatch('[A-Za-z]{1,40}', status):
            raise ValueError('invalid source status')
        ok += int(status == 'ok')
        rows.append(f'| {source} | {status} | {number(stats["items"])} |')
    header = [
        '## HLGDW 日刊 · 只读试运行', '',
        f'北京时间 {sampled:%Y-%m-%d %H:%M} · 已刊日期 {issued} · 本次未提交或部署。',
        '',
        f'本轮请求 {len(health)} 个来源，正常 {ok} 个。新增待核线索 {count} 条，未收入公开日刊。',
        '下表列出各源在日期与类别筛选后的条数，含已刊、重复和待审信息。', '',
        '| 来源 | 状态 | 候选 |', '| --- | --- | ---: |',
    ]
    if result['all_failed']:
        header.insert(2, '**本次所有来源异常，保留上一期。**')
    return '\n'.join(header + rows)


if __name__ == '__main__':
    path = Path(sys.argv[1])
    if not path.is_file():
        print('采集前检查未完成或任务中止，未产生统计，未提交或部署。')
        sys.exit(2)
    try:
        print(report(json.loads(path.read_text(encoding='utf8'))))
    except (ValueError, TypeError, KeyError, AttributeError):
        print('匿名统计未通过校验，未公布统计内容。')
        sys.exit(2)
