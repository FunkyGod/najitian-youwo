#!/usr/bin/env node
/**
 * 剧本校验脚本：node scripts/check-story.mjs [--file src/story/story.json]
 *
 * 检查项（见 docs/tech-spec.md 第 4 节）：
 *  - JSON 结构合法、meta.start 存在
 *  - 所有 next / choices[].next / rules[].next / default 指向存在的节点
 *  - 从 start BFS 可达所有节点（无孤立节点）
 *  - 所有 ending 节点至少有一条从 start 到达的路径
 *  - 每个 say / choice 节点有 bg，text 长度 ≤ 60，选项文本 ≤ 22
 *  - bg / portrait / cg / sfx / bgm 引用的 key 在允许清单内
 *  - 引用的 public 资源文件存在（缺失只警告不失败）
 *
 * 退出码：结构错误 1；仅资源缺失警告 0。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const ALLOWED_BG = new Set([
  'bg_bedroom_boy',
  'bg_bedroom_girl',
  'bg_kitchen',
  'bg_convenience_store',
  'bg_living_room',
  'bg_balcony_night',
  'bg_street_morning',
  'bg_street_evening',
  'bg_clinic',
  'bg_title',
]);
const ALLOWED_PORTRAIT = new Set([
  'girl_normal',
  'girl_pain',
  'girl_smile',
  'girl_shy',
  'girl_angry',
  'girl_touched',
  'boy_normal',
  'boy_worry',
  'boy_smile',
  'boy_panic',
]);
const ALLOWED_CG = new Set(['cg_ending_1', 'cg_ending_2', 'cg_ending_3', 'cg_ending_4']);
const ALLOWED_SFX = new Set([
  'sfx_phone',
  'sfx_click',
  'sfx_page',
  'sfx_heart',
  'sfx_door',
  'sfx_kettle',
  'sfx_rain',
]);
const ALLOWED_BGM = new Set(['bgm_daily', 'bgm_warm', 'bgm_tender', 'bgm_rain', 'bgm_ending']);
const REQUIRED_ENDINGS = ['end_gentle', 'end_sincere', 'end_learning', 'end_chaos'];
const NODE_TYPES = new Set(['say', 'choice', 'ending_gate', 'ending']);
const CONDITION_KEYS = new Set(['careMin', 'trustMin', 'careMax', 'trustMax']);

function parseArgs(argv) {
  let file = 'src/story/story.json';
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--file' || arg === '-f') {
      if (!argv[i + 1]) {
        console.error('✗ --file 需要一个路径参数');
        process.exit(1);
      }
      file = argv[i + 1];
      i += 1;
    }
  }
  return { file };
}

function charLen(text) {
  return Array.from(String(text).replace(/\s+/g, '')).length;
}

function isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

const { file } = parseArgs(process.argv.slice(2));
let storyPath = path.resolve(ROOT, file);
let displayPath = file;

const errors = [];
const warnings = [];
const err = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

if (!fs.existsSync(storyPath)) {
  const fallbackPath = path.join(ROOT, 'src/story/fallback.json');
  if (file === 'src/story/story.json' && fs.existsSync(fallbackPath)) {
    warn('src/story/story.json 尚未就位，本次改为校验 src/story/fallback.json');
    storyPath = fallbackPath;
    displayPath = 'src/story/fallback.json';
  } else {
    console.error(`✗ 找不到剧本文件: ${storyPath}`);
    process.exit(1);
  }
}

let story;
try {
  story = JSON.parse(fs.readFileSync(storyPath, 'utf8'));
} catch (e) {
  console.error(`✗ JSON 解析失败: ${displayPath}\n  ${e.message}`);
  process.exit(1);
}

if (!isPlainObject(story)) {
  console.error('✗ 剧本根节点必须是对象');
  process.exit(1);
}

// ───────────────────────── 结构检查 ─────────────────────────

const meta = story.meta;
const nodes = story.nodes;
const endings = story.endings;
const chapterIds = new Set();

if (!isPlainObject(meta)) {
  err('缺少 meta 对象');
} else {
  if (typeof meta.title !== 'string' || !meta.title.trim()) err('meta.title 必须是非空字符串');
  if (typeof meta.start !== 'string' || !meta.start) {
    err('meta.start 必须是非空字符串');
  } else if (!isPlainObject(nodes) || !(meta.start in nodes)) {
    err(`meta.start 指向不存在的节点: ${meta.start}`);
  }
  if (!Array.isArray(meta.chapters) || meta.chapters.length === 0) {
    err('meta.chapters 必须是非空数组');
  } else {
    meta.chapters.forEach((ch, i) => {
      if (!isPlainObject(ch)) {
        err(`meta.chapters[${i}] 必须是对象`);
        return;
      }
      if (!isFiniteNumber(ch.id)) err(`meta.chapters[${i}].id 必须是数字`);
      else if (chapterIds.has(ch.id)) err(`meta.chapters 中 id 重复: ${ch.id}`);
      else chapterIds.add(ch.id);
      if (typeof ch.title !== 'string' || !ch.title.trim()) err(`meta.chapters[${i}].title 必须是非空字符串`);
      if (ch.subtitle !== undefined && typeof ch.subtitle !== 'string') {
        err(`meta.chapters[${i}].subtitle 必须是字符串`);
      }
    });
  }
}

if (!isPlainObject(story.stats)) {
  err('缺少 stats 对象');
} else {
  for (const key of ['care', 'trust']) {
    const stat = story.stats[key];
    if (!isPlainObject(stat)) err(`stats.${key} 必须是对象`);
    else {
      if (typeof stat.label !== 'string' || !stat.label) err(`stats.${key}.label 必须是非空字符串`);
      if (!isFiniteNumber(stat.initial)) err(`stats.${key}.initial 必须是数字`);
    }
  }
}

if (!isPlainObject(endings)) {
  err('缺少 endings 对象');
} else {
  for (const id of REQUIRED_ENDINGS) {
    if (!(id in endings)) err(`endings 缺少必需结局: ${id}`);
  }
  for (const [id, ending] of Object.entries(endings)) {
    if (!isPlainObject(ending)) {
      err(`endings.${id} 必须是对象`);
      continue;
    }
    if (typeof ending.title !== 'string' || !ending.title.trim()) err(`endings.${id}.title 必须是非空字符串`);
    if (typeof ending.desc !== 'string' || !ending.desc.trim()) err(`endings.${id}.desc 必须是非空字符串`);
    if (typeof ending.cg !== 'string' || !ALLOWED_CG.has(ending.cg)) {
      err(`endings.${id}.cg 引用了不允许的 CG key: ${JSON.stringify(ending.cg)}`);
    }
  }
}

if (!isPlainObject(nodes) || Object.keys(nodes).length === 0) {
  err('nodes 必须是非空对象');
}

const resourceRefs = new Map(); // public 相对路径 -> 引用位置描述
function addResource(relPath, where) {
  if (!resourceRefs.has(relPath)) resourceRefs.set(relPath, []);
  resourceRefs.get(relPath).push(where);
}

function checkKey(kind, key, allowed, where) {
  if (key === undefined || key === null) return;
  if (typeof key !== 'string' || !allowed.has(key)) {
    err(`${where} 引用了不允许的 ${kind} key: ${JSON.stringify(key)}`);
    return;
  }
  const dir = { bg: 'bg', portrait: 'char', sfx: 'audio', bgm: 'audio' }[kind];
  const ext = { bg: 'jpg', portrait: 'png', sfx: 'mp3', bgm: 'mp3' }[kind];
  addResource(`assets/${dir}/${key}.${ext}`, where);
}

const edges = new Map(); // nodeId -> Set<nextId>
const endingNodeIds = new Set();
const endingIdsFound = new Set();
const nodeCount = { say: 0, choice: 0, ending_gate: 0, ending: 0, total: 0 };

if (isPlainObject(nodes)) {
  for (const [nodeId, node] of Object.entries(nodes)) {
    const where = `节点 ${nodeId}`;
    nodeCount.total += 1;

    if (!isPlainObject(node)) {
      err(`${where} 必须是对象`);
      continue;
    }
    if (!NODE_TYPES.has(node.type)) {
      err(`${where} 的 type 非法: ${JSON.stringify(node.type)}`);
      continue;
    }
    nodeCount[node.type] += 1;
    edges.set(nodeId, new Set());

    if (!isFiniteNumber(node.chapter)) {
      err(`${where} 缺少数字字段 chapter`);
    } else if (chapterIds.size > 0 && !chapterIds.has(node.chapter)) {
      err(`${where} 的 chapter=${node.chapter} 不在 meta.chapters 中`);
    }

    const addEdge = (target, label) => {
      if (typeof target !== 'string' || !target) {
        err(`${where} 的 ${label} 必须是非空字符串`);
        return;
      }
      if (isPlainObject(nodes) && !(target in nodes)) {
        err(`${where} 的 ${label} 指向不存在的节点: ${target}`);
        return;
      }
      edges.get(nodeId).add(target);
    };

    // 通用音频字段
    if (node.sfx !== undefined) checkKey('sfx', node.sfx, ALLOWED_SFX, where);
    if (node.bgm !== undefined) checkKey('bgm', node.bgm, ALLOWED_BGM, where);

    if (node.type === 'say') {
      if (typeof node.text !== 'string' || !node.text.trim()) {
        err(`${where} 缺少 text`);
      } else if (charLen(node.text) > 60) {
        err(`${where} text 超过 60 字（${charLen(node.text)} 字）: ${node.text.slice(0, 24)}…`);
      }
      if (typeof node.bg !== 'string' || !node.bg) err(`${where} 缺少 bg`);
      else checkKey('bg', node.bg, ALLOWED_BG, where);
      if (node.portrait !== undefined && node.portrait !== null) {
        checkKey('portrait', node.portrait, ALLOWED_PORTRAIT, where);
      }
      if (node.speaker !== undefined && typeof node.speaker !== 'string') {
        err(`${where} 的 speaker 必须是字符串`);
      }
      if (node.wait !== undefined && (!isFiniteNumber(node.wait) || node.wait < 0)) {
        err(`${where} 的 wait 必须是非负数字`);
      }
      if (node.next === undefined || node.next === null) err(`${where} 缺少 next`);
      else addEdge(node.next, 'next');
    } else if (node.type === 'choice') {
      if (typeof node.text !== 'string' || !node.text.trim()) {
        err(`${where} 缺少 text`);
      } else if (charLen(node.text) > 60) {
        err(`${where} text 超过 60 字（${charLen(node.text)} 字）: ${node.text.slice(0, 24)}…`);
      }
      if (typeof node.bg !== 'string' || !node.bg) err(`${where} 缺少 bg`);
      else checkKey('bg', node.bg, ALLOWED_BG, where);
      if (node.portrait !== undefined && node.portrait !== null) {
        checkKey('portrait', node.portrait, ALLOWED_PORTRAIT, where);
      }
      if (!Array.isArray(node.choices) || node.choices.length < 2 || node.choices.length > 3) {
        err(`${where} 的 choices 必须是 2–3 个选项（当前 ${Array.isArray(node.choices) ? node.choices.length : '非数组'}）`);
      } else {
        node.choices.forEach((choice, i) => {
          const cWhere = `${where}.choices[${i}]`;
          if (!isPlainObject(choice)) {
            err(`${cWhere} 必须是对象`);
            return;
          }
          if (typeof choice.text !== 'string' || !choice.text.trim()) {
            err(`${cWhere} 缺少 text`);
          } else if (charLen(choice.text) > 22) {
            err(`${cWhere} 选项文本超过 22 字（${charLen(choice.text)} 字）: ${choice.text}`);
          }
          addEdge(choice.next, `choices[${i}].next`);
          if (choice.effects !== undefined) {
            if (!isPlainObject(choice.effects)) {
              err(`${cWhere}.effects 必须是对象`);
            } else {
              for (const key of Object.keys(choice.effects)) {
                if (key !== 'care' && key !== 'trust') {
                  err(`${cWhere}.effects 含未知字段: ${key}`);
                } else if (!isFiniteNumber(choice.effects[key])) {
                  err(`${cWhere}.effects.${key} 必须是数字`);
                } else if (choice.effects[key] < -5 || choice.effects[key] > 10) {
                  warn(`${cWhere}.effects.${key}=${choice.effects[key]} 超出建议范围 -5 ~ +10`);
                }
              }
            }
          }
          if (choice.flags !== undefined) {
            if (!Array.isArray(choice.flags) || choice.flags.some((f) => typeof f !== 'string' || !f)) {
              err(`${cWhere}.flags 必须是非空字符串数组`);
            }
          }
          if (choice.reply !== undefined) {
            if (typeof choice.reply !== 'string') err(`${cWhere}.reply 必须是字符串`);
            else if (charLen(choice.reply) > 80) {
              warn(`${cWhere}.reply 较长（${charLen(choice.reply)} 字），可能超出对话框`);
            }
          }
        });
      }
    } else if (node.type === 'ending_gate') {
      if (!Array.isArray(node.rules) || node.rules.length === 0) {
        err(`${where} 的 rules 必须是非空数组`);
      } else {
        node.rules.forEach((rule, i) => {
          const rWhere = `${where}.rules[${i}]`;
          if (!isPlainObject(rule)) {
            err(`${rWhere} 必须是对象`);
            return;
          }
          if (!isPlainObject(rule.if)) {
            err(`${rWhere}.if 必须是对象`);
          } else {
            for (const [key, value] of Object.entries(rule.if)) {
              if (!CONDITION_KEYS.has(key)) err(`${rWhere}.if 含未知条件字段: ${key}`);
              else if (!isFiniteNumber(value)) err(`${rWhere}.if.${key} 必须是数字`);
            }
          }
          addEdge(rule.next, `rules[${i}].next`);
        });
      }
      if (node.default === undefined || node.default === null) err(`${where} 缺少 default`);
      else addEdge(node.default, 'default');
    } else if (node.type === 'ending') {
      endingNodeIds.add(nodeId);
      if (typeof node.endingId !== 'string' || !node.endingId) {
        err(`${where} 缺少 endingId`);
      } else {
        endingIdsFound.add(node.endingId);
        if (isPlainObject(endings) && !(node.endingId in endings)) {
          err(`${where} 的 endingId=${node.endingId} 未在 endings 中定义`);
        }
      }
      if (typeof node.text !== 'string' || !node.text.trim()) {
        err(`${where} 缺少 text`);
      } else if (charLen(node.text) > 60) {
        warn(`${where} text 超过 60 字（${charLen(node.text)} 字），结局层只展示标题与描述`);
      }
      if (node.next !== null && node.next !== undefined) {
        err(`${where} 是结局节点，next 必须为 null`);
      }
      if (node.bg !== undefined) checkKey('bg', node.bg, ALLOWED_BG, where);
      if (node.portrait !== undefined && node.portrait !== null) {
        checkKey('portrait', node.portrait, ALLOWED_PORTRAIT, where);
      }
    }
  }
}

// 每个 endings 定义必须有对应 ending 节点
if (isPlainObject(endings)) {
  for (const id of Object.keys(endings)) {
    if (!endingIdsFound.has(id)) {
      err(`endings.${id} 没有对应的 ending 节点（需要 type:"ending" 且 endingId:"${id}"）`);
    }
  }
}

// ───────────────────────── 可达性检查（BFS） ─────────────────────────

const reachable = new Set();
const startId = isPlainObject(meta) ? meta.start : undefined;
if (typeof startId === 'string' && isPlainObject(nodes) && startId in nodes) {
  const queue = [startId];
  reachable.add(startId);
  while (queue.length > 0) {
    const current = queue.shift();
    const nexts = edges.get(current);
    if (!nexts) continue;
    for (const next of nexts) {
      if (isPlainObject(nodes) && next in nodes && !reachable.has(next)) {
        reachable.add(next);
        queue.push(next);
      }
    }
  }
}

if (isPlainObject(nodes)) {
  for (const nodeId of Object.keys(nodes)) {
    if (!reachable.has(nodeId)) err(`孤立节点（从 start 不可达）: ${nodeId}`);
  }
  for (const nodeId of endingNodeIds) {
    if (!reachable.has(nodeId)) err(`结局节点不可达: ${nodeId}`);
  }
  for (const id of REQUIRED_ENDINGS) {
    const hasEndingNode = [...endingNodeIds].some((nid) => nodes[nid] && nodes[nid].endingId === id);
    if (!hasEndingNode) err(`缺少必需结局节点: ${id}`);
  }
}

// ───────────────────────── 资源存在性检查（仅警告） ─────────────────────────

const missingResources = [];
for (const relPath of [...resourceRefs.keys()].sort()) {
  const abs = path.join(ROOT, 'public', relPath);
  if (!fs.existsSync(abs)) {
    missingResources.push(relPath);
    const where = resourceRefs.get(relPath);
    warn(`资源缺失: public/${relPath}（被 ${where.slice(0, 3).join('、')}${where.length > 3 ? ` 等 ${where.length} 处` : ''} 引用）`);
  }
}

if (!fs.existsSync(path.join(ROOT, 'public/assets/placeholder.jpg'))) {
  warn('缺少兜底占位图: public/assets/placeholder.jpg');
}

// ───────────────────────── 输出报告 ─────────────────────────

console.log(`📖 校验剧本: ${displayPath}`);
console.log(
  `   节点 ${nodeCount.total} 个（say ${nodeCount.say} / choice ${nodeCount.choice} / ending_gate ${nodeCount.ending_gate} / ending ${nodeCount.ending}）· 可达 ${reachable.size} 个 · 结局定义 ${isPlainObject(endings) ? Object.keys(endings).length : 0} 个`,
);

if (warnings.length > 0) {
  console.log(`\n⚠ 警告 ${warnings.length} 条：`);
  for (const w of warnings) console.log(`   ⚠ ${w}`);
}

if (errors.length > 0) {
  console.log(`\n✗ 错误 ${errors.length} 条：`);
  for (const e of errors) console.log(`   ✗ ${e}`);
  console.log(`\n结果：失败（${errors.length} 个错误，${warnings.length} 条警告）`);
  process.exit(1);
}

const resSummary = missingResources.length > 0 ? `，${missingResources.length} 个资源待补齐（仅警告）` : '，资源齐全';
console.log(`\n结果：通过（0 个错误，${warnings.length} 条警告${resSummary}）`);
process.exit(0);
