import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validList } from '../js/library.js';

test('个人空间：三段落详情链接可收藏与回忆，非法链接被拒绝', () => {
  const saved = [
    { href: '#/track-desk/news/digest-wind-rounding', kind: '文章', title: '资料导读' },
    { href: '#/track/event/doha-diamond-league-2027', kind: '赛事', title: '钻石联赛多哈站' },
    { href: '#/ai-desk/model/deepseek-v4', kind: '模型', title: 'DeepSeek V4' },
    { href: '#/notes/zero-build-release', kind: '文章', title: '维护手记' },
    { href: '#/region/hefei', kind: '工具', title: '合肥' },
    { href: '#/store/rules-card', kind: '好物', title: '规则速查卡' },
    { href: '#/workflows?id=exam-plan', kind: '工作流', title: '期末复习排程' },
  ];
  assert.equal(validList(saved, 'saved'), true);
  const recent = [
    { href: '#/track-desk/news/digest-wind-rounding', title: '资料导读', at: Date.now() },
    { href: '#/ai-desk/model/deepseek-v4', title: 'DeepSeek V4', at: Date.now() },
    { href: '#/track/event/doha-diamond-league-2027', title: '多哈', at: Date.now() },
    { href: '#/track-desk/wind-legal', title: '风速合规', at: Date.now() },
  ];
  assert.equal(validList(recent, 'recent'), true);
  const invalid = [
    'https://evil.example/#/x', 'javascript:alert(1)', '#/track-desk/news/a/b/c',
    '#/track-desk/news/', '#/TRACK-DESK', '#/AI-DESK', '#/track-desk/news/<script>',
    '#/a/b/c?x=<', '#/', '', '#/store/slides?x=1#y', '#/x'.padEnd(421, 'a'),
  ];
  for (const href of invalid) {
    assert.equal(validList([{ href, kind: '文章', title: 'x' }], 'saved'), false, 'saved ' + href);
    assert.equal(validList([{ href, title: 'x', at: 1 }], 'recent'), false, 'recent ' + href);
  }
  assert.equal(validList([{ href: '#/track-desk/news/a', kind: '未知', title: 'x' }], 'saved'), false);
  assert.equal(validList([{ href: '#/track-desk/news/a', kind: '文章', title: ' ' }], 'saved'), false);
});
