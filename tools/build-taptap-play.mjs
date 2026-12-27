// 构建 TapTap Play 适配包：node tools/build-taptap-play.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const publish = path.join(root, 'publish');
const out = path.join(publish, 'taptap-play');

// 前置：dist（主版本构建产物）、dist/audio-compact、dist/assets-webp
if (!fs.existsSync(path.join(dist, 'index.html'))) throw new Error('缺少 dist/index.html，请先 npm run build');
if (!fs.existsSync(path.join(dist, 'audio-compact'))) execFileSync('python', ['tools/compress-audio.py'], { cwd: root, stdio: 'inherit' });
if (!fs.existsSync(path.join(dist, 'assets-webp'))) execFileSync('python', ['tools/compress-images.py', 'dist/assets-webp', '72'], { cwd: root, stdio: 'inherit' });

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'locales'), { recursive: true });
fs.mkdirSync(path.join(out, 'assets'), { recursive: true });

// 1) 页面与脚本/样式
fs.copyFileSync(path.join(dist, 'index.html'), path.join(out, 'index.html'));
fs.cpSync(path.join(dist, 'assets-hash'), path.join(out, 'assets-hash'), { recursive: true });

// 2) 图片：WebP 压缩
fs.cpSync(path.join(dist, 'assets-webp'), path.join(out, 'assets'), { recursive: true });
// 3) 音频：压缩 MP3
fs.cpSync(path.join(dist, 'audio-compact'), path.join(out, 'assets', 'audio'), { recursive: true });

// 4) 宿主桥与封面
fs.copyFileSync(path.join(root, 'tools', 'taptap-host-bridge.js'), path.join(out, 'tap-host-bridge.js'));
if (fs.existsSync(path.join(root, 'publish', 'taptap-play-cover.webp'))) {
  fs.copyFileSync(path.join(root, 'publish', 'taptap-play-cover.webp'), path.join(out, 'cover.webp'));
}

// 5) index.html：注入 WebP 开关 + 宿主桥 + 安全区样式
let html = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
const inject = `<style id="tap-play-safe">
:root{--tap-t:0px;--tap-b:0px;--tap-r:0px;--tap-l:0px}
#stage{--safe-top:calc(env(safe-area-inset-top,0px) + var(--tap-t));--safe-bottom:calc(env(safe-area-inset-bottom,0px) + var(--tap-b));--safe-left:calc(env(safe-area-inset-left,0px) + var(--tap-l));--safe-right:calc(env(safe-area-inset-right,0px) + var(--tap-r))}
</style>
<script>window.__IMG_EXT__='webp';</script>
<script src="./tap-host-bridge.js"></script>
`;
html = html.replace(/\s*<link rel="manifest"[^>]*>/g, '');
html = html.replace('</head>', inject + '</head>');
fs.writeFileSync(path.join(out, 'index.html'), html);

const game = {
  title: '那几天，有我',
  slug: 'najitian-youwo',
  desc: '照顾经期女友的竖屏图文剧情：5 章选择分支，4 个结局。',
  category: 'casual',
  tags: ['剧情', '治愈', '选择', '日常'],
  howto: [
    '点击屏幕推进剧情，点击「开始游戏」进入第一章',
    '遇到选择时，选择你想说的那句话或想做的事',
    '你的选择会影响隐藏的关心值与信任值，走向不同结局',
    '全篇约 10 分钟，5 章、82 个剧情节点、4 个结局可收集',
  ],
  hint: '轻轻点一下，陪她度过那几天',
  inputs: ['tap', 'mouse', 'keyboard'],
  platforms: ['mobile', 'desktop'],
  orientation: 'portrait',
  cover: 'cover.webp',
  poster: '#F5EBDC',
  mark: '💛',
  ai: false,
  devModel: 'undisclosed',
};
fs.writeFileSync(path.join(out, 'game.json'), JSON.stringify(game, null, 2) + '\n');

const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const meta = {
  'zh-CN': { title: '那几天，有我', desc: game.desc, howto: game.howto, hint: game.hint, tags: game.tags },
  'zh-TW': { title: '那幾天，有我', desc: '直屏圖文劇情＋選擇分支：第一次在女朋友經期那幾天，學著好好照顧她。5 章、82 個節點、4 個結局。', howto: game.howto, hint: '輕輕點一下，陪她度過那幾天', tags: ['劇情', '療癒', '選擇', '日常'] },
  en: { title: 'Some Days, With You', desc: 'A portrait illustrated story with choices: the first time caring for your girlfriend during her period. 5 chapters, 82 nodes, 4 endings.', howto: ['Tap to advance the story; tap Start to begin', 'Make choices when they appear', 'Choices shape hidden care and trust, leading to 4 endings', 'About 10 minutes; 5 chapters and 82 story nodes'], hint: 'Tap gently and stay by her side', tags: ['Story', 'Cozy', 'Choices', 'Slice of Life'] },
  ja: { title: 'その数日、そばにいる', desc: '彼女の生理中の数日間、初めてしっかり寄り添う選択分岐ビジュアルノベル。全5章・82ノード・4エンディング。', hint: 'タップして、彼女のそばにいてあげよう', tags: ['ストーリー', '癒し', '選択', '日常'] },
  ko: { title: '그 며칠 동안, 내가', desc: '여자 친구의 생리 기간 동안 처음으로 세심하게 돌봐 주는 선택형 비주얼 노블. 5개 장, 82개 노드, 4가지 결말.', hint: '살짝 탭하며 그 며칠을 함께해요', tags: ['스토리', '힐링', '선택', '일상'] },
  es: { title: 'Some Days, With You', desc: 'Novela visual ilustrada en vertical con decisiones: cuidar a tu novia durante esos días. 5 capítulos, 82 nodos, 4 finales.', hint: 'Toca con suavidad y quédate a su lado', tags: ['Historia', 'Cálido', 'Decisiones', 'Vida cotidiana'] },
  fr: { title: 'Some Days, With You', desc: 'Roman visuel vertical illustré à choix : prendre soin de sa petite amie pendant ces jours-là. 5 chapitres, 82 scènes, 4 fins.', hint: 'Touchez doucement et restez à ses côtés', tags: ['Histoire', 'Chaleureux', 'Choix', 'Tranche de vie'] },
  de: { title: 'Some Days, With You', desc: 'Vertikale illustrierte Geschichte mit Entscheidungen: deine Freundin während ihrer Tage liebevoll begleiten. 5 Kapitel, 82 Szenen, 4 Enden.', hint: 'Sanft tippen und an ihrer Seite bleiben', tags: ['Geschichte', 'Warmherzig', 'Entscheidungen', 'Alltag'] },
  'pt-BR': { title: 'Some Days, With You', desc: 'Novela visual ilustrada em vertical com escolhas: cuidar da namorada durante aqueles dias. 5 capítulos, 82 cenas, 4 finais.', hint: 'Toque suavemente e fique ao lado dela', tags: ['História', 'Aconchegante', 'Escolhas', 'Dia a dia'] },
  ru: { title: 'Some Days, With You', desc: 'Вертикальная иллюстрированная визуальная новелла с выбором: забота о любимой в эти дни. 5 глав, 82 сцены, 4 финала.', hint: 'Мягко коснись экрана и будь рядом', tags: ['История', 'Тепло', 'Выбор', 'Повседневность'] },
  id: { title: 'Some Days, With You', desc: 'Novel visual bergambar vertikal dengan pilihan: merawat kekasih selama hari-hari itu. 5 bab, 82 adegan, 4 akhir.', hint: 'Ketuk pelan dan temani dia', tags: ['Cerita', 'Hangat', 'Pilihan', 'Keseharian'] },
  th: { title: 'Some Days, With You', desc: 'นิยายภาพแนวตั้งแบบเลือกได้: ดูแลแฟนสาวในช่วงวันนั้นอย่างอ่อนโยน 5 บท 82 ฉาก 4 ตอนจบ', hint: 'แตะเบาๆ และอยู่ข้างเธอ', tags: ['เรื่องราว', 'อบอุ่น', 'ทางเลือก', 'ชีวิตประจำวัน'] },
  vi: { title: 'Some Days, With You', desc: 'Tiểu thuyết hình ảnh dọc có lựa chọn: chăm sóc bạn gái trong những ngày ấy. 5 chương, 82 cảnh, 4 kết thúc.', hint: 'Chạm nhẹ và ở bên cô ấy', tags: ['Câu chuyện', 'Ấm áp', 'Lựa chọn', 'Đời thường'] },
  ar: { title: 'Some Days, With You', desc: 'رواية مصوّرة عمودية متعددة الخيارات: الاعتناء بحبيبتك في تلك الأيام. 5 فصول، 82 مشهدًا، 4 نهايات.', hint: 'المس بلطف وابقَ بجانبها', tags: ['قصة', 'دافئ', 'خيارات', 'حياة يومية'] },
};
for (const [lang, m] of Object.entries(meta)) {
  const pack = {
    _meta: { title: m.title, desc: m.desc, ...(m.howto ? { howto: m.howto } : {}), hint: m.hint, ...(m.tags ? { tags: m.tags } : {}) },
    ui: lang === 'zh-CN' ? { nextLevel: '继续', retryLevel: '再玩一次' } : lang === 'en' ? { nextLevel: 'Continue', retryLevel: 'Play again' } : { nextLevel: '继续' },
  };
  fs.writeFileSync(path.join(out, 'locales', `${lang}.json`), JSON.stringify(pack, null, 2) + '\n');
}

let size = 0, count = 0;
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else { size += fs.statSync(p).size; count++; } } };
walk(out);
console.log(`taptap-play built: ${count} files, ${size} B (${(size / 1048576).toFixed(2)} MiB) -> ${out} (v${pkg.version})`);
