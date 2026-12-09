/**
 * 7セグメントLED電光修理工房 〜脱力オールスターズとエラーコードの謎〜 (main.js)
 * 全マシマシ強化版：
 *  - 案① Stage 1：7ビット列➔文字復元パズル ＋ 4bit符号 vs 7bit点灯パイプライン
 *  - 案② Stage 2：1本違い境界ペア黄色点滅（6 vs b / 9 vs y等）＋ 無理ゲー文字（M/W/K/X）
 *  - 案③ Stage 3：途中式ブロック組立検定（足し算・先頭桁忘れピンポイント診断）
 *  - 案④ Stage 5：5桁自由編集・差が5のペア弱点実験 ＋ チェックディジット自力算出ドリル（R=0罠）
 *  - 案⑤ 全ステージ：猫・ボクバナナ・チルペンギン・拒否柴・早弁おにぎり オールスターズ化
 */

// ============================================================================
// 1. 7セグメントLED（a〜g）マスター定義 ＆ SVGビルダー
//    配列順: [a(上), b(右上), c(右下), d(下), e(左下), f(左上), g(中央)]
// ============================================================================
const SEG_NAMES = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
const SEG_JA = ['a（上）', 'b（右上）', 'c（右下）', 'd（下）', 'e（左下）', 'f（左上）', 'g（中央）'];

const CHAR_MAP = {
    '0': [1, 1, 1, 1, 1, 1, 0],
    '1': [0, 1, 1, 0, 0, 0, 0],
    '2': [1, 1, 0, 1, 1, 0, 1],
    '3': [1, 1, 1, 1, 0, 0, 1],
    '4': [0, 1, 1, 0, 0, 1, 1],
    '5': [1, 0, 1, 1, 0, 1, 1],
    '6': [1, 0, 1, 1, 1, 1, 1],
    '7': [1, 1, 1, 0, 0, 0, 0],
    '8': [1, 1, 1, 1, 1, 1, 1],
    '9': [1, 1, 1, 1, 0, 1, 1],
    'A': [1, 1, 1, 0, 1, 1, 1],
    'E': [1, 0, 0, 1, 1, 1, 1],
    'F': [1, 0, 0, 0, 1, 1, 1],
    'H': [0, 1, 1, 0, 1, 1, 1],
    'J': [0, 1, 1, 1, 1, 0, 0],
    'L': [0, 0, 0, 1, 1, 1, 0],
    'P': [1, 1, 0, 0, 1, 1, 1],
    'U': [0, 1, 1, 1, 1, 1, 0],
    'b': [0, 0, 1, 1, 1, 1, 1],
    'c': [0, 0, 0, 1, 1, 0, 1],
    'd': [0, 1, 1, 1, 1, 0, 1],
    'n': [0, 0, 1, 0, 1, 0, 1],
    'y': [0, 1, 1, 1, 0, 1, 1]
};

const ALT_PATTERNS = {
    '1110010': '7（カギ付き）',
    '0111000': 'J（簡易形）',
    '0000000': '全消灯（0通り目）'
};

const SEG_POLYGONS = [
    { name: 'a', pts: '24,14 96,14 86,28 34,28', lx: 60, ly: 21 },
    { name: 'b', pts: '98,18 108,28 102,92 92,98 84,88 89,30', lx: 96, ly: 58 },
    { name: 'c', pts: '92,102 102,108 96,172 86,182 78,170 83,112', lx: 90, ly: 142 },
    { name: 'd', pts: '24,186 84,186 76,172 34,172', lx: 55, ly: 179 },
    { name: 'e', pts: '18,108 28,102 36,112 31,170 21,182 12,172', lx: 24, ly: 142 },
    { name: 'f', pts: '24,18 35,30 30,88 21,98 12,92 18,28', lx: 24, ly: 58 },
    { name: 'g', pts: '26,100 35,92 85,92 94,100 85,108 35,108', lx: 60, ly: 100 }
];

function buildSevenSegSvg(bits, options = {}) {
    const colorClass = options.colorClass || 'on-red';
    const showLabels = !!options.showLabels;
    const clickable = !!options.clickable;
    const diffIdx = options.diffIdx ?? -1;

    const polys = SEG_POLYGONS.map((seg, idx) => {
        const isOn = !!bits[idx];
        let cls = 'seg-poly';
        if (clickable) cls += ' clickable';
        if (idx === diffIdx) {
            cls += isOn ? ' diff-blink' : ' broken-hint';
        } else if (isOn) {
            cls += ' ' + colorClass;
        }
        const clickAttr = clickable ? ` onclick="toggleSt1Seg(${idx})"` : '';
        const lbl = showLabels
            ? `<text x="${seg.lx}" y="${seg.ly}" class="seg-label-txt ${isOn ? 'on' : ''}">${seg.name}</text>`
            : '';
        return `<polygon points="${seg.pts}" class="${cls}" data-seg="${idx}"${clickAttr}></polygon>${lbl}`;
    }).join('');

    return `<svg class="seg-svg" viewBox="0 0 120 200" aria-label="7セグメントLED">${polys}</svg>`;
}

function recognizeBits(bits) {
    const key = bits.join('');
    if (ALT_PATTERNS[key]) return ALT_PATTERNS[key];
    for (const [ch, pat] of Object.entries(CHAR_MAP)) {
        if (pat.join('') === key) return ch;
    }
    return '未定義パターン（オリジナル図形）';
}

// ============================================================================
// 2. サウンド・状態管理・共通モーダル
// ============================================================================
const PASSCODE = '7本LEDは消灯込み128通りで積の法則ニャ';

const sound = new LegoSoundEngine({
    bgmTitleSrc: './bgm_title.mp3',
    bgmMainSrc: './bgm_main.mp3',
    titleVol: 0.28,
    mainVol: 0.24
});

const appState = {
    screen: 'title',
    stage: 1,
    repairPts: 0,
    repairLv: 1,
    st1Bits: [...CHAR_MAP['0']],
    st1LedCount: 7,
    st1Mode: 'order',
    st1DecodeIdx: 0,
    st2Selected: 'A',
    st2QuizIdx: 0,
    st2QuizAnsSlot: 0,
    st3Digits: 4,
    st3Rule: 'exam2025',
    st3Goal: 5000,
    st3Mode: 'order',
    st3DrillIdx: 0,
    st3DrillPick: { op: null, numDigits: null, totalParts: null },
    st4CaseIdx: 0,
    st5Digits: [3, 1, 8, 4, 2],
    st5Mistake: 'none',
    st5Mode: 'scan',
    st5DrillIdx: 0
};

// 📘 虎の巻モーダル
const toraModal = LegoUI.createToraModal({
    modalId: 'modal-tora',
    title: '📘 7セグメントLED＆エラーコード 虎の巻',
    soundEngine: sound,
    tabs: [
        {
            label: '1. 7本＝128通り',
            html: `
                <p><strong>💡 7セグメントLEDの全点灯パターン数</strong></p>
                <p>7本のLED（a〜g）は、1本ごとに <strong>ON(1) / OFF(0) の2通り</strong> をとります。</p>
                <p><code>2 × 2 × 2 × 2 × 2 × 2 × 2 = 2<sup>7</sup> = 128 通り</code></p>
                <p>⚠️ <strong>最頻出の罠：</strong>すべてのLEDが消灯している <code>0000000</code> も1通りに数えます！（127通りや、7×2=14通りにしないこと！）</p>
                <p>🔌 <strong>4bit vs 7bit：</strong>数字0〜9を「数値データ」として記憶するだけなら <code>4bit</code>（2<sup>4</sup>=16通り）で足りますが、7本のLEDを直接制御するには <code>7bit</code> の点灯信号へ変換（デコード）します。</p>
            `
        },
        {
            label: '2. 13種文字＆積の法則',
            html: `
                <p><strong>🔤 7セグLEDで区別できる文字種（2025本試験）</strong></p>
                <ul>
                    <li><strong>数字（10種）：</strong>0, 1, 2, 3, 4, 5, 6, 7, 8, 9</li>
                    <li><strong>大文字（8種）：</strong>A, E, F, H, J, L, P, U</li>
                    <li><strong>小文字（5種）：</strong>b, c, d, n, y</li>
                </ul>
                <p>※大文字の <code>B(8)</code>・<code>O(0)</code>・<code>I(1)</code>・<code>S(5)</code>・<code>Z(2)</code> は数字と完全一致するため使えません。一方 <code>6とb</code>・<code>9とy</code> は一番上の横棒 <code>a</code> 1本の差で区別できます！</p>
                <p><strong>🧮 エラーコード総数は「積の法則（掛け算）」</strong></p>
                <p>1桁目＝大文字(8)、2桁目＝小文字(5)、3桁目以降＝数字(10)のとき：</p>
                <p>4個：<code>8 × 5 × 10 × 10 = 4,000 通り</code>（5,000に不足）<br>
                5個：<code>8 × 5 × 10 × 10 × 10 = 40,000 通り</code>（5,000以上クリア ➔ <strong>最小5個</strong>）</p>
            `
        },
        {
            label: '3. チェックディジット',
            html: `
                <p><strong>🛡️ 入力ミスを検出する検査数字（チェックディジット）</strong></p>
                <p><strong>【方法A：単純合計】</strong>全桁を足して10で割った余りRを求め、<code>10 - R</code>（ただし <strong>R=0 なら 0</strong>）。<br>
                ➔ 1桁ミスは見抜けるが、<strong>隣り合う2桁の入れ替え（例：18→81）は和が変わらないため検出不能！</strong></p>
                <p><strong>【方法B：重み付き合計】</strong>奇数桁を3倍、偶数桁を1倍して和をとる。<br>
                ➔ <strong>隣り合う2桁の入れ替え</strong>では重みが崩れて検出できる！（※ただし差が5のペア 7と2 は <code>2×5=10 ≡ 0 (mod 10)</code> で例外的にすり抜けるため、問題文では「検出できることがある」と表現されます！）</p>
            `
        }
    ]
});

// 📝 共通テスト実戦演習モーダル（全4問・文長均等化＆均等シャッフル）
const examModal = LegoUI.createMiniExamModal({
    modalId: 'modal-exam',
    title: '📝 2025共テ本試タイプ実戦演習（全4問）',
    soundEngine: sound,
    onAnswer: (isCorrect) => {
        if (isCorrect) {
            addRepairPoints(300, 'EXAM CLEAR!!', '共通テスト実戦演習 +300 PT', 'yellow');
        } else {
            triggerTesterCallout('RETRY CHECK!', '解説を読んで再テストするニャ！', 'pink');
        }
    },
    questions: [
        {
            title: '問1：LED本数と表現できる状態総数（2025本試 問2ウ〜オ型）',
            text: '7セグメントLEDに右下の小数点用LED（ドット）を1個追加した「8セグメントLED」がある。すべてのLEDが消灯している状態を含めて、点灯・消灯の組合せは全部で何通りか。',
            opts: ['16通り', '128通り', '255通り', '256通り'],
            ans: 3,
            exp: 'LEDが8本あり、それぞれON/OFFの2通りなので <code>2<sup>8</sup> = 256通り</code> です！全消灯（00000000）も含めるため 255 にはしません。'
        },
        {
            title: '問2：混合文字種エラーコードの最小部品数（2025本試 問2カ型）',
            text: '1桁目に大文字（8種類）、2桁目に小文字（5種類）、3桁目以降に数字（10種類）を表示するエラーコードで、<strong>3,000種類以上</strong>のエラーを区別したい。7セグメントLEDの部品は全部で少なくとも何個必要か。',
            opts: ['2個', '3個', '4個', '5個'],
            ans: 2,
            exp: '3個だと <code>8 × 5 × 10 = 400通り</code> で不足。4個にすると <code>8 × 5 × 10 × 10 = 4,000通り</code> となり3,000種類以上を表示できます！先頭2桁を足し忘れて「2個」と答えないよう注意！'
        },
        {
            title: '問3：7セグLEDの断線故障推理',
            text: 'ある家電の7セグメントLEDで、数字の「9」（a,b,c,d,f,g点灯）を表示したはずなのに小文字の「y」（b,c,d,f,g点灯）に見え、さらに「8」が「U」と中央棒だけの謎の形になった。常に消灯している故障LEDはどれか。',
            opts: ['a（一番上の横棒）', 'b（右上の縦棒）', 'e（左下の縦棒）', 'g（真ん中の横棒）'],
            ans: 0,
            exp: '数字の「9」から一番上の横棒 <strong>a</strong> だけが消えると小文字の「y」と完全一致します！'
        },
        {
            title: '問4：チェックディジットの入力ミス検出（2025本試 問3ク型）',
            text: '各桁の単純合計を使う【方法A】では絶対に検出できないが、奇数桁を3倍・偶数桁を1倍する【方法B】なら検出できることがある入力ミスはどれか。',
            opts: [
                '1つの桁の数字だけを別の数字へ1文字だけ打ち間違える',
                '隣り合う2つの桁の数字の順序を入れ替えて入力する',
                '奇数桁どうしの2つの桁の数字の順序を入れ替えて入力する',
                '5桁すべての数字を0に書き換えてそのまま入力する'
            ],
            ans: 1,
            exp: '隣り合う2桁は「奇数桁（×3）」と「偶数桁（×1）」のペアになるため、順序を逆にしても単純合計（方法A）は同じ和ですり抜けますが、重み付き（方法B）なら和が変化して検出できます！'
        }
    ]
});

// ============================================================================
// 2.5 ポケット電子工作テスター SEG-V7 HUD ＆ 物理A/B/Cキー演出
// ============================================================================
let testerCalloutTimer = null;

function updateTesterHud(sigText, msgText, voltText) {
    const lvEl = document.getElementById('tester-lv');
    const ptsEl = document.getElementById('tester-pts');
    const sigEl = document.getElementById('tester-signal');
    const voltEl = document.getElementById('tester-volt');
    const msgEl = document.getElementById('tester-lcd-msg');

    if (lvEl) lvEl.textContent = `LV.${appState.repairLv}`;
    if (ptsEl) ptsEl.textContent = `${String(appState.repairPts).padStart(4, '0')} PT`;
    if (sigEl && sigText !== undefined) sigEl.textContent = sigText;
    if (voltEl && voltText !== undefined) voltEl.textContent = voltText;
    if (msgEl && msgText !== undefined) msgEl.textContent = msgText;
}

function triggerTesterCallout(mainText, subText = '', tone = 'yellow') {
    const box = document.getElementById('tester-callout');
    const mainEl = document.getElementById('tester-callout-main');
    const subEl = document.getElementById('tester-callout-sub');
    if (!box || !mainEl || !subEl) return;

    mainEl.textContent = mainText;
    subEl.textContent = subText;
    box.className = `tester-callout show tone-${tone}`;

    if (testerCalloutTimer) clearTimeout(testerCalloutTimer);
    testerCalloutTimer = setTimeout(() => box.classList.remove('show'), 1150);
}

function addRepairPoints(pts, calloutMain = '', calloutSub = '', tone = 'yellow') {
    const prevLv = appState.repairLv;
    appState.repairPts = Math.min(99999, appState.repairPts + pts);
    appState.repairLv = Math.min(5, 1 + Math.floor(appState.repairPts / 500));
    updateTesterHud();
    if (appState.repairLv > prevLv) {
        triggerTesterCallout(`SEG-V7 LEVEL UP!! LV.${appState.repairLv}`, calloutSub || `+${pts} PT 獲得！`, 'pink');
    } else if (calloutMain) {
        triggerTesterCallout(calloutMain, calloutSub || `+${pts} PT`, tone);
    }
}

function pressTesterKey(key) {
    sound.playBeep();
    if (key === 'A') {
        updateTesterHud('TIP[A]: 2^7 = 128', '🐱 [A] 鉄則：7本LEDは全消灯(0000000)込みで 2⁷ = 128 通り！7×2=14 の罠に注意ニャ！', '5.0V · TIP');
    } else if (key === 'B') {
        updateTesterHud('TIP[B]: 8×5×10^n', '🐧 [B] 鉄則：エラーコード総数は【積の法則(掛け算)】！先頭2桁(大8・小5)の部品も足し忘れるなペン！', '5.0V · TIP');
    } else if (key === 'C') {
        updateTesterHud('TIP[C]: WEIGHT ×3', '🍙 [C] 鉄則：隣り合う2桁の逆入力は【方法B(奇数桁×3)】で検挙！余りR=0のとき C=0 ムスビ！', '5.0V · TIP');
    }
}

// ============================================================================
// 3. 画面遷移・音声切替
// ============================================================================
function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const el = document.getElementById(id);
    if (el) el.classList.add('active');
    appState.screen = id.replace('screen-', '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleAudio() {
    sound.toggleBgm(appState.screen === 'title' ? 'title' : 'main');
}

function toggleBgm() {
    sound.toggleBgm(appState.screen === 'title' ? 'title' : 'main');
}

function toggleSe() {
    sound.toggleSe();
}

function startFactory() {
    sound.playClick();
    showScreen('screen-play');
    sound.playBgm('main');
    switchStage(1);
    addRepairPoints(100, 'SEG-V7 BOOT!!', '修理工房 Stage 1 起動！', 'green');
}

function switchStage(num) {
    sound.playClick();
    appState.stage = num;
    for (let i = 1; i <= 5; i++) {
        const tab = document.getElementById(`st-tab-${i}`);
        const card = document.getElementById(`stage-${i}`);
        if (tab) tab.classList.toggle('active', i === num);
        if (card) card.classList.toggle('active', i === num);
    }
    const stageMsgs = {
        1: '🐱 ST1: 7本のLEDをクリックして 7bit 点灯信号を確認するニャ！',
        2: '🍌 ST2: 大文字8種・小文字5種と「1本差ペア」を見極めるぞ！',
        3: '🐧 ST3: 積の法則でエラーコード必要部品数を計算するペン！',
        4: '🐕 ST4: 正常画面と故障画面を比べて断線した1本を嗅ぎ分けるワン！',
        5: '🍙 ST5: 方法Aと方法Bの検品テスト＆チェックディジット算出ムスビ！'
    };
    updateTesterHud(`STAGE ${num} / 5`, stageMsgs[num] || '', '5.0V · ACTIVE');
    if (num === 1) renderStage1();
    if (num === 2) renderStage2();
    if (num === 3) renderStage3();
    if (num === 4) renderStage4();
    if (num === 5) renderStage5();
}

function showClearScreen() {
    sound.playFanfare();
    addRepairPoints(600, 'ALL REPAIR COMPLETE!!', 'SEG-V7 優良電工認定 +600 PT', 'yellow');
    showScreen('screen-clear');
    sound.playBgm('title');
    updateTesterHud('ALL CLEAR // PASS', '👑 脱力オールスターズ全員修理完了！合言葉をコピーして爆睡するニャ！', '5.0V · MAX');
    const lvEl = document.getElementById('clear-seg-lv');
    const ptsEl = document.getElementById('clear-seg-pts');
    if (lvEl) lvEl.textContent = `LV.${appState.repairLv}`;
    if (ptsEl) ptsEl.textContent = `${String(appState.repairPts).padStart(4, '0')} PT`;
    if (window.segSuite) {
        segSuite.mountClearExtras({
            licenseSlotId: 'seg-license-slot',
            karteSlotId: 'seg-karte-slot',
            stampChipId: 'seg-stamp-chip',
            passcodeSlotId: 'passcode-slot',
            maxCombo: appState.repairLv
        });
    } else {
        LegoUI.mountPasscodeBox('passcode-slot', PASSCODE, sound);
    }
}

function backToLab() {
    sound.playClick();
    showScreen('screen-play');
    sound.playBgm('main');
}

function backToTitle() {
    sound.playClick();
    showScreen('screen-title');
    sound.playBgm('title');
    updateTesterHud('STANDBY // SEG-V7', '🐱 SEG-V7 待機中！ボタン[A/B/C]で共テ公式を即チェックできるニャ！', '5.0V · OK');
}

// ============================================================================
// 4. STAGE 1: 7セグメントLED点灯ラボ ＆ 案① 7bit解読パズル＆4bit対比
// ============================================================================
const ST1_DECODE_PUZZLES = [
    {
        bits: [0, 1, 1, 0, 1, 1, 1],
        ansChar: 'H',
        opts: ['A', 'H', 'E', '4'],
        exp: '🎉 大正解ニャ！a(上)とd(下)が消えて、左右の縦4本＋真ん中gが光る <code>0110111</code> は大文字の「H」ニャ！'
    },
    {
        bits: [1, 0, 0, 0, 1, 1, 1],
        ansChar: 'F',
        opts: ['E', 'F', 'P', 'L'],
        exp: '🎉 完璧ニャ！上a・左ef・中央gの4本だけが光る <code>1000111</code> は大文字「F」ニャ！（下dが点くと「E」になるニャ）'
    },
    {
        bits: [0, 0, 1, 1, 1, 1, 1],
        ansChar: 'b',
        opts: ['6', 'b', 'd', '8'],
        exp: '🎉 素晴らしいニャ！上aと右上bが消えている <code>0011111</code> は小文字「b」ニャ！（上aが点くと数字の「6」ニャ！）'
    }
];

function toggleSt1Seg(idx) {
    appState.st1Bits[idx] = appState.st1Bits[idx] ? 0 : 1;
    if (appState.st1Bits[idx]) sound.playLightOn();
    else sound.playClick();
    renderStage1();
}

function setSt1Char(ch) {
    if (!CHAR_MAP[ch]) return;
    sound.playLightOn();
    appState.st1Bits = [...CHAR_MAP[ch]];
    renderStage1();
}

function setSt1AllOff() {
    sound.playClick();
    appState.st1Bits = [0, 0, 0, 0, 0, 0, 0];
    renderStage1();
}

function setSt1LedCount(n) {
    sound.playClick();
    appState.st1LedCount = n;
    document.querySelectorAll('#st1-n-btns .opt-pill').forEach(btn => {
        btn.classList.toggle('active', Number(btn.dataset.n) === n);
    });
    renderStage1Power();
}

function setSt1Mode(mode) {
    sound.playClick();
    appState.st1Mode = mode;
    document.querySelectorAll('#st1-mode-tabs .sub-tab').forEach(b => {
        b.classList.toggle('active', b.dataset.st1mode === mode);
    });
    const paneOrder = document.getElementById('st1-pane-order');
    const paneDecode = document.getElementById('st1-pane-decode');
    if (paneOrder) paneOrder.style.display = mode === 'order' ? 'block' : 'none';
    if (paneDecode) paneDecode.style.display = mode === 'decode' ? 'block' : 'none';
    if (mode === 'decode') renderSt1DecodePuzzle();
}

function renderSt1DecodePuzzle() {
    const p = ST1_DECODE_PUZZLES[appState.st1DecodeIdx];
    const prog = document.getElementById('st1-dec-prog');
    const bitsEl = document.getElementById('st1-dec-bits');
    const optsEl = document.getElementById('st1-dec-opts');
    if (prog) prog.textContent = `問題 ${appState.st1DecodeIdx + 1} / ${ST1_DECODE_PUZZLES.length}`;
    if (bitsEl) bitsEl.textContent = p.bits.join(' ');
    if (optsEl) {
        optsEl.innerHTML = p.opts.map(ch =>
            `<button type="button" class="opt-pill" onclick="answerSt1Decode('${ch}')">文字「${ch}」</button>`
        ).join('');
    }
}

function answerSt1Decode(ch) {
    const p = ST1_DECODE_PUZZLES[appState.st1DecodeIdx];
    const fb = document.getElementById('st1-dec-fb');
    // 左の特大LEDにも該当ビットを点灯させて視覚フィードバック！
    appState.st1Bits = [...p.bits];
    renderStage1();
    if (ch === p.ansChar) {
        sound.playSuccess();
        addRepairPoints(250, '7-BIT DECODE OK!!', `文字「${ch}」復元成功 +250 PT`, 'green');
        if (fb) fb.innerHTML = p.exp;
        appState.st1DecodeIdx = (appState.st1DecodeIdx + 1) % ST1_DECODE_PUZZLES.length;
        renderSt1DecodePuzzle();
    } else {
        sound.playHarisen();
        if (fb) fb.innerHTML = `❌ 残念ニャ！今、左のLEDに <code>${p.bits.join('')}</code> を点灯させておいたから、何の文字に見えるかじっくり見て選ぶニャ！`;
    }
}

function renderStage1Power() {
    const n = appState.st1LedCount;
    const total = Math.pow(2, n);
    const exprEl = document.getElementById('st1-pow-expr');
    const totEl = document.getElementById('st1-pow-total');
    const noteEl = document.getElementById('st1-pow-note');

    const mults = Array(n).fill('2').join(' × ');
    if (exprEl) exprEl.innerHTML = `${mults} = 2<sup>${n}</sup>`;
    if (totEl) totEl.textContent = total.toLocaleString();
    if (noteEl) {
        noteEl.textContent = n === 7
            ? '（全消灯 0000000 を含む128通り！ 127や 7×2=14 の罠に注意ニャ！）'
            : `（すべて消灯した ${'0'.repeat(n)} も1通りにカウントするニャ！）`;
    }
}

function renderStage1Pipeline(rec, binStr) {
    const el = document.getElementById('st1-pipeline-body');
    if (!el) return;
    if (/^[0-9]$/.test(rec)) {
        const num = Number(rec);
        const bit4 = num.toString(2).padStart(4, '0');
        el.innerHTML = `
            数値「<strong>${rec}</strong>」の保存：<span class="pipe-chip">${bit4} (4bit)</span>
            ➔ デコーダIC ➔
            LED直接点灯：<span class="pipe-chip amber">${binStr} (7bit)</span><br>
            <small style="color:#94A3B8;">※数字10種を記憶するだけなら4bit（2<sup>4</sup>=16）で済むけど、7本LEDを光らせるには7bit信号が必要ニャ！</small>
        `;
    } else {
        el.innerHTML = `
            現在の点灯パターン：<span class="pipe-chip amber">${binStr} (7bit制御信号)</span> ➔ <strong>${rec}</strong><br>
            <small style="color:#94A3B8;">※上のクイックボタンで数字（0, 3, 5, 8）を押すと「4bit数値符号 ➔ 7bit点灯信号」の変換が見えるニャ！</small>
        `;
    }
}

function renderStage1() {
    const wrap = document.getElementById('st1-svg-wrap');
    if (wrap) {
        wrap.innerHTML = buildSevenSegSvg(appState.st1Bits, {
            colorClass: 'on-red',
            showLabels: true,
            clickable: true
        });
    }

    const row = document.getElementById('st1-bits-row');
    if (row) {
        row.innerHTML = appState.st1Bits.map((b, i) => `
            <button type="button" class="bit-sw-btn ${b ? 'on' : ''}" onclick="toggleSt1Seg(${i})">
                <small>${SEG_NAMES[i]}</small>
                <strong>${b}</strong>
            </button>
        `).join('');
    }

    const binStr = appState.st1Bits.join('');
    const decVal = parseInt(binStr, 2);
    const rec = recognizeBits(appState.st1Bits);

    const binEl = document.getElementById('st1-bin-str');
    const decEl = document.getElementById('st1-dec-str');
    const badgeEl = document.getElementById('st1-char-badge');
    if (binEl) binEl.textContent = binStr;
    if (decEl) decEl.textContent = String(decVal);
    if (badgeEl) {
        badgeEl.textContent = `認識：${rec}`;
        badgeEl.className = 'status-pill ' + (rec.startsWith('未定義') ? 'warn' : 'ok');
    }

    renderStage1Pipeline(rec, binStr);
    renderStage1Power();
    if (appState.screen === 'play' && appState.stage === 1) {
        updateTesterHud(`SIG: ${binStr} (${rec})`, undefined, `5.0V · ${decVal}`);
    }
}

function mountSt1Orders() {
    LegoUI.mountReverseOrder({
        containerId: 'st1-reverse-order',
        soundEngine: sound,
        onAllClear: () => addRepairPoints(400, 'ORDER ALL CLEAR!!', '7セグ点灯オーダー完全制覇 +400 PT', 'yellow'),
        orders: [
            {
                prompt: '壊れた炊飯器に数字の「3」（a,b,c,d,g点灯）を点灯させてほしいニャ！',
                targetLabel: '数字「3」(1111001)',
                hint: '左上の f と左下の e だけを消灯（0）にするニャ！（クイックボタン「3」でもOK）',
                check: () => {
                    const ok = appState.st1Bits.join('') === CHAR_MAP['3'].join('');
                    if (ok) addRepairPoints(180, 'LED REPAIR OK!!', '数字「3」点灯完了 +180 PT', 'green');
                    return ok;
                }
            },
            {
                prompt: 'エラー頭文字の大文字「E」（a,d,e,f,g点灯）を点灯させるニャ！',
                targetLabel: '大文字「E」(1001111)',
                hint: '右側の b と c だけを消して、残りの5本を点けるニャ！',
                check: () => {
                    const ok = appState.st1Bits.join('') === CHAR_MAP['E'].join('');
                    if (ok) addRepairPoints(180, 'LED REPAIR OK!!', '大文字「E」点灯完了 +180 PT', 'green');
                    return ok;
                }
            },
            {
                prompt: '2025本試の重要ワナ！128通りのうちの「全消灯」状態を作るニャ！',
                targetLabel: '全消灯 (0000000)',
                hint: '7本すべてのLEDをOFF（0）にするニャ！これも大切な1通りニャ！',
                check: () => {
                    const ok = appState.st1Bits.join('') === '0000000';
                    if (ok) addRepairPoints(220, '0000000 VERIFIED!!', '全消灯も1通り！ +220 PT', 'yellow');
                    return ok;
                }
            }
        ]
    });
}

// ============================================================================
// 5. STAGE 2: ボクバナナの文字鑑定（1本差黄色点滅＋無理ゲー文字）
// ============================================================================
const UPPER_8 = ['A', 'E', 'F', 'H', 'J', 'L', 'P', 'U'];
const LOWER_5 = ['b', 'c', 'd', 'n', 'y'];
const NG_EXAMPLES = [
    { key: 'B_NG', label: 'B (大文字)', bits: CHAR_MAP['8'], clashChar: '8', reason: '大文字の「B」は7本すべて点灯し、数字の「8」と100%完全一致して判別不能！だから小文字「b」を使うんだが！' },
    { key: 'O_NG', label: 'O (大文字)', bits: CHAR_MAP['0'], clashChar: '0', reason: '大文字の「O」は外周6本点灯で、数字の「0」と完全一致してしまうため緊急謝罪＆不採用だ！' },
    { key: 'I_NG', label: 'I (大文字)', bits: CHAR_MAP['1'], clashChar: '1', reason: '大文字の「I」は右2本（b, c）点灯で、数字の「1」と完全一致してしまうため不採用だ！' },
    { key: 'S_NG', label: 'S (大文字)', bits: CHAR_MAP['5'], clashChar: '5', reason: '大文字の「S」は数字の「5」（1011011）と完全一致してしまい、エラーコードが誤読されるためNGだ！' },
    { key: 'D_NG', label: 'D (大文字)', bits: CHAR_MAP['0'], clashChar: '0', reason: '大文字の「D」も外周6本になって数字の「0」と区別できない！だから小文字「d」を使うんだぞ！' },
    { key: 'Z_NG', label: 'Z (大文字)', bits: CHAR_MAP['2'], clashChar: '2', reason: '大文字の「Z」は数字の「2」（1101101）と完全に同じ形になるため不採用だ！' }
];

// 案②：1本差ギリギリ区別ペア ＆ 無理ゲー表現不能文字
const SPECIAL_CASES = [
    {
        key: 'DIFF_6_b',
        kind: 'diff',
        label: '⚖️ 6 vs b（1本差）',
        leftChar: '6',
        rightChar: 'b',
        diffIdx: 0, // a
        note: '✨ <strong>奇跡の1本差！</strong> 数字「6（1011111）」は一番上の横棒 <code>a</code> が点灯、小文字「b（0011111）」は <code>a</code> が消灯！この黄色点滅の1本だけでしっかり区別できるぞ！'
    },
    {
        key: 'DIFF_9_y',
        kind: 'diff',
        label: '⚖️ 9 vs y（1本差）',
        leftChar: '9',
        rightChar: 'y',
        diffIdx: 0, // a
        note: '✨ <strong>ここも上の棒 a が命！</strong> 数字「9（1111011）」と小文字「y（0111011）」も、一番上の横棒 <code>a</code> があるかないか1本差で区別できるんだが！'
    },
    {
        key: 'DIFF_A_H',
        kind: 'diff',
        label: '⚖️ A vs H（1本差）',
        leftChar: 'A',
        rightChar: 'H',
        diffIdx: 0, // a
        note: '✨ <strong>屋根があるか無いか！</strong> 大文字「A（1110111）」と「H（0110111）」も、一番上の <code>a</code> だけで見分けがつくぞ！'
    },
    {
        key: 'IMP_M',
        kind: 'imposs',
        label: '🍌 無理ゲー：M',
        bits: [1, 1, 1, 0, 1, 1, 0],
        note: '🍌 <strong>ボクバナナ緊急謝罪！</strong> 「M」は真ん中に斜め・縦の棒がない7セグだと「Π（パイ）」にしか見えないんだが…だから不採用！'
    },
    {
        key: 'IMP_W',
        kind: 'imposs',
        label: '🍌 無理ゲー：W',
        bits: [0, 1, 1, 1, 1, 1, 0],
        note: '🍌 <strong>ただの「U」になったんだが！？</strong> 真ん中の山が作れないから「W」は7セグメントLEDでは表現不能だ！'
    },
    {
        key: 'IMP_K',
        kind: 'imposs',
        label: '🍌 無理ゲー：K',
        bits: [0, 1, 1, 0, 1, 1, 1],
        note: '🍌 <strong>斜めの線が無いから「H」と完全一致！</strong> K・M・V・W・X は斜め線が描けないため7セグでは表現できないんだぞ！'
    }
];

const ST2_QUIZZES = [
    {
        q: 'Q1. 7セグLEDで「大文字B」ではなく「小文字b」を採用する最大の理由は？',
        opts: ['大文字Bは数字8と同じ形になるから', 'LED全体の消費電力を半分以下に抑えるため', '小文字bの方が画面デザイン上カッコいいから'],
        ans: 0,
        okMsg: '🍌 大正解だ！大文字Bは「1111111」で数字8と完全被りするから小文字「b(0011111)」にするんだぞ！'
    },
    {
        q: 'Q2. 数字の「6」と小文字「b」、数字の「9」と小文字「y」を区別する決定的な1本は？',
        opts: ['一番上の横棒（a）', '真ん中の横棒（g）', '一番下の横棒（d）'],
        ans: 0,
        okMsg: '🍌 完璧だ！一番上の横棒「a」が点けば数字（6・9）、消えれば小文字（b・y）になるぞ！'
    },
    {
        q: 'Q3. 2025年本試験で7セグLEDが表示できるアルファベット13種の内訳は？',
        opts: ['大文字10種 ＋ 小文字3種', '大文字8種 ＋ 小文字5種', '大文字6種 ＋ 小文字7種'],
        ans: 1,
        okMsg: '🍌 完璧だ！大文字8種（A,E,F,H,J,L,P,U）＋小文字5種（b,c,d,n,y）＝13種だ！'
    }
];

function selectSt2Char(key) {
    sound.playClick();
    appState.st2Selected = key;
    renderStage2();
}

function renderStage2() {
    const upWrap = document.getElementById('st2-upper-btns');
    const loWrap = document.getElementById('st2-lower-btns');
    const ngWrap = document.getElementById('st2-ng-btns');
    const spWrap = document.getElementById('st2-special-btns');

    if (upWrap) {
        upWrap.innerHTML = UPPER_8.map(ch =>
            `<button type="button" class="char-chip ${appState.st2Selected === ch ? 'active' : ''}" onclick="selectSt2Char('${ch}')">${ch}</button>`
        ).join('');
    }
    if (loWrap) {
        loWrap.innerHTML = LOWER_5.map(ch =>
            `<button type="button" class="char-chip ${appState.st2Selected === ch ? 'active' : ''}" onclick="selectSt2Char('${ch}')">${ch}</button>`
        ).join('');
    }
    if (ngWrap) {
        ngWrap.innerHTML = NG_EXAMPLES.map(item =>
            `<button type="button" class="char-chip ng ${appState.st2Selected === item.key ? 'active' : ''}" onclick="selectSt2Char('${item.key}')">${item.label}</button>`
        ).join('');
    }
    if (spWrap) {
        spWrap.innerHTML = SPECIAL_CASES.map(item =>
            `<button type="button" class="char-chip ${item.kind === 'diff' ? 'diff-pair' : 'imposs'} ${appState.st2Selected === item.key ? 'active' : ''}" onclick="selectSt2Char('${item.key}')">${item.label}</button>`
        ).join('');
    }

    const leftWrap = document.getElementById('st2-svg-left');
    const rightWrap = document.getElementById('st2-svg-right');
    const leftName = document.getElementById('st2-left-name');
    const rightName = document.getElementById('st2-right-name');
    const vsBadge = document.getElementById('st2-vs-badge');
    const pill = document.getElementById('st2-verdict-pill');
    const note = document.getElementById('st2-detail-note');

    const ngHit = NG_EXAMPLES.find(x => x.key === appState.st2Selected);
    const spHit = SPECIAL_CASES.find(x => x.key === appState.st2Selected);

    if (ngHit) {
        if (leftWrap) leftWrap.innerHTML = buildSevenSegSvg(ngHit.bits, { colorClass: 'on-red', showLabels: true });
        if (rightWrap) rightWrap.innerHTML = buildSevenSegSvg(CHAR_MAP[ngHit.clashChar], { colorClass: 'on-amber', showLabels: true });
        if (leftName) leftName.textContent = ngHit.label;
        if (rightName) rightName.textContent = `数字「${ngHit.clashChar}」と完全一致！`;
        if (vsBadge) { vsBadge.textContent = '❌ 衝突NG'; vsBadge.className = 'st2-vs-badge warn'; }
        if (pill) { pill.textContent = '不採用（数字と重複）'; pill.className = 'status-pill warn'; }
        if (note) note.innerHTML = `🚨 <strong>出荷NG！</strong> ${ngHit.reason}`;
    } else if (spHit && spHit.kind === 'diff') {
        if (leftWrap) leftWrap.innerHTML = buildSevenSegSvg(CHAR_MAP[spHit.leftChar], { colorClass: 'on-green', showLabels: true, diffIdx: spHit.diffIdx });
        if (rightWrap) rightWrap.innerHTML = buildSevenSegSvg(CHAR_MAP[spHit.rightChar], { colorClass: 'on-green', showLabels: true, diffIdx: spHit.diffIdx });
        if (leftName) leftName.textContent = `文字「${spHit.leftChar}」(${SEG_NAMES[spHit.diffIdx]}点灯)`;
        if (rightName) rightName.textContent = `文字「${spHit.rightChar}」(${SEG_NAMES[spHit.diffIdx]}消灯)`;
        if (vsBadge) { vsBadge.textContent = `⚡ ${SEG_NAMES[spHit.diffIdx]}の1本差`; vsBadge.className = 'st2-vs-badge'; }
        if (pill) { pill.textContent = '1本差でギリギリ区別OK！'; pill.className = 'status-pill ok'; }
        if (note) note.innerHTML = spHit.note;
    } else if (spHit && spHit.kind === 'imposs') {
        if (leftWrap) leftWrap.innerHTML = buildSevenSegSvg(spHit.bits, { colorClass: 'on-red', showLabels: true });
        if (rightWrap) rightWrap.innerHTML = buildSevenSegSvg([0, 0, 0, 0, 0, 0, 0], { colorClass: 'on-red' });
        if (leftName) leftName.textContent = spHit.label;
        if (rightName) rightName.textContent = '斜め線・中央縦棒が存在しない！';
        if (vsBadge) { vsBadge.textContent = '🍌 表現不能'; vsBadge.className = 'st2-vs-badge warn'; }
        if (pill) { pill.textContent = '物理的に表現不能！'; pill.className = 'status-pill warn'; }
        if (note) note.innerHTML = spHit.note;
    } else {
        const ch = appState.st2Selected;
        const isUpper = UPPER_8.includes(ch);
        const bits = CHAR_MAP[ch] || CHAR_MAP['A'];
        if (leftWrap) leftWrap.innerHTML = buildSevenSegSvg(bits, { colorClass: 'on-green', showLabels: true });
        if (rightWrap) rightWrap.innerHTML = buildSevenSegSvg([0, 0, 0, 0, 0, 0, 0], { colorClass: 'on-green' });
        if (leftName) leftName.textContent = `${ch}（${isUpper ? '大文字8種' : '小文字5種'}）`;
        if (rightName) rightName.textContent = '数字0〜9と被りなし！';
        if (vsBadge) { vsBadge.textContent = '✅ 採用OK'; vsBadge.className = 'st2-vs-badge'; }
        if (pill) { pill.textContent = isUpper ? '採用OK（大文字8種）' : '採用OK（小文字5種）'; pill.className = 'status-pill ok'; }
        if (note) {
            note.innerHTML = isUpper
                ? `✅ <strong>大文字「${ch}」は採用OK！</strong> 7ビット符号 <code>${bits.join('')}</code> はどの数字とも重複しないぞ！`
                : `✅ <strong>小文字「${ch}」は採用OK！</strong> 大文字だと数字と被る文字でも、小文字の形 <code>${bits.join('')}</code> にすれば見分けられるぞ！`;
        }
    }

    renderSt2Quiz();
}

function renderSt2Quiz() {
    const q = ST2_QUIZZES[appState.st2QuizIdx];
    const prog = document.getElementById('st2-quiz-prog');
    const qEl = document.getElementById('st2-quiz-q');
    const optsEl = document.getElementById('st2-quiz-opts');
    if (prog) prog.textContent = `問題 ${appState.st2QuizIdx + 1} / ${ST2_QUIZZES.length}`;
    if (qEl) qEl.textContent = q.q;
    if (optsEl) {
        const correctTxt = q.opts[q.ans];
        const distractors = q.opts.filter((_, i) => i !== q.ans);
        for (let i = distractors.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [distractors[i], distractors[j]] = [distractors[j], distractors[i]];
        }
        const ansSlot = Math.floor(Math.random() * q.opts.length);
        appState.st2QuizAnsSlot = ansSlot;
        const shuffled = [];
        let dIdx = 0;
        for (let s = 0; s < q.opts.length; s++) {
            shuffled.push(s === ansSlot ? correctTxt : distractors[dIdx++]);
        }
        optsEl.innerHTML = shuffled.map((txt, idx) =>
            `<button type="button" class="opt-pill" onclick="answerSt2Quiz(${idx})">${txt}</button>`
        ).join('');
    }
}

function answerSt2Quiz(idx) {
    const q = ST2_QUIZZES[appState.st2QuizIdx];
    const fb = document.getElementById('st2-quiz-fb');
    if (idx === appState.st2QuizAnsSlot) {
        sound.playSuccess();
        addRepairPoints(200, 'CHAR CHECK OK!!', '文字鑑定スピード検定 +200 PT', 'yellow');
        if (fb) fb.textContent = q.okMsg;
        appState.st2QuizIdx = (appState.st2QuizIdx + 1) % ST2_QUIZZES.length;
        renderSt2Quiz();
    } else {
        sound.playHarisen();
        if (fb) fb.textContent = '❌ 惜しいんだが！上の赤ボタン（B, O, S）や黄色ボタン（6 vs b）を押して形を比べてみるぞ！';
    }
}

// ============================================================================
// 6. STAGE 3: チルペンギンのエラーコード部品数＆案③途中式ブロック検定
// ============================================================================
const ST3_FORMULA_DRILLS = [
    {
        prompt: '🐧 <strong>検定①：</strong>1桁目＝大文字(8)、2桁目＝小文字(5)、3桁目以降＝数字(10)で、<strong>300種類以上</strong>のエラーを表す最小の途中式と合計部品数を組むペン！',
        prefixCount: 2,
        goal: 300,
        ans: { op: 'mul', numDigits: 1, totalParts: 3 },
        numOpts: [1, 2, 3],
        totOpts: [1, 2, 3, 4],
        okMsg: '🎉 完璧ペン！8 × 5 × 10 = 400通り ≧ 300。先頭2桁＋数字1桁＝合計 3個！次いくペン！'
    },
    {
        prompt: '🐧 <strong>検定②（2025本試 問2カ型）：</strong>1桁目＝大文字(8)、2桁目＝小文字(5)、3桁目以降＝数字(10)で、<strong>6,000種類以上</strong>を表す最小の途中式と合計部品数を組むペン！',
        prefixCount: 2,
        goal: 6000,
        ans: { op: 'mul', numDigits: 3, totalParts: 5 },
        numOpts: [2, 3, 4],
        totOpts: [3, 4, 5, 6],
        okMsg: '🎉 神設計ペン！数字2桁だと 8×5×100=4,000不足、数字3桁で 8×5×1000=40,000クリア！先頭2桁を忘れず足して合計 5個ペン！'
    },
    {
        prompt: '🐧 <strong>検定③：</strong>1桁目＝大文字(8)、2桁目以降すべて＝数字(10)のルールで、<strong>900種類以上</strong>を表す最小の途中式と合計部品数を組むペン！',
        prefixCount: 1,
        goal: 900,
        ans: { op: 'mul', numDigits: 3, totalParts: 4 },
        numOpts: [2, 3, 4],
        totOpts: [3, 4, 5],
        okMsg: '🏆 全3問完全制覇ペン！8×100=800不足 ➔ 8×1000=8,000クリア！先頭1桁＋数字3桁＝合計 4個！これで氷山でチルれるペン！'
    }
];

function getSt3SlotSpec(rule, index) {
    if (rule === 'exam2025') {
        if (index === 0) return { label: '1桁目:大文字', count: 8, sample: 'E' };
        if (index === 1) return { label: '2桁目:小文字', count: 5, sample: 'b' };
        return { label: `${index + 1}桁目:数字`, count: 10, sample: String((index * 3 + 1) % 10) };
    }
    if (rule === 'upper_num') {
        if (index === 0) return { label: '1桁目:大文字', count: 8, sample: 'A' };
        return { label: `${index + 1}桁目:数字`, count: 10, sample: String((index * 2 + 3) % 10) };
    }
    return { label: `${index + 1}桁目:数字`, count: 10, sample: String((index + 4) % 10) };
}

function calcSt3Total(digits, rule) {
    let prod = 1;
    let sum = 0;
    const factors = [];
    for (let i = 0; i < digits; i++) {
        const sp = getSt3SlotSpec(rule, i);
        prod *= sp.count;
        sum += sp.count;
        factors.push(sp.count);
    }
    return { prod, sum, factors };
}

function setSt3Digits(d) {
    sound.playClick();
    appState.st3Digits = d;
    document.querySelectorAll('#st3-digits-btns .opt-pill').forEach(b => {
        b.classList.toggle('active', Number(b.dataset.d) === d);
    });
    renderStage3();
}

function setSt3Rule(rule) {
    sound.playClick();
    appState.st3Rule = rule;
    document.querySelectorAll('#st3-rule-btns .opt-pill').forEach(b => {
        b.classList.toggle('active', b.dataset.rule === rule);
    });
    renderStage3();
}

function setSt3Goal(g) {
    sound.playClick();
    appState.st3Goal = g;
    document.querySelectorAll('#st3-goal-btns .opt-pill').forEach(b => {
        b.classList.toggle('active', Number(b.dataset.g) === g);
    });
    renderStage3();
}

function setSt3Mode(mode) {
    sound.playClick();
    appState.st3Mode = mode;
    document.querySelectorAll('#st3-mode-tabs .sub-tab').forEach(b => {
        b.classList.toggle('active', b.dataset.st3mode === mode);
    });
    const pOrd = document.getElementById('st3-pane-order');
    const pFrm = document.getElementById('st3-pane-formula');
    if (pOrd) pOrd.style.display = mode === 'order' ? 'block' : 'none';
    if (pFrm) pFrm.style.display = mode === 'formula' ? 'block' : 'none';
    if (mode === 'formula') renderSt3FormulaDrill();
}

function renderSt3FormulaDrill() {
    const d = ST3_FORMULA_DRILLS[appState.st3DrillIdx];
    const prog = document.getElementById('st3-drill-prog');
    const prEl = document.getElementById('st3-drill-prompt');
    const slots = document.getElementById('st3-drill-slots');
    if (prog) prog.textContent = `検定 ${appState.st3DrillIdx + 1} / ${ST3_FORMULA_DRILLS.length}`;
    if (prEl) prEl.innerHTML = d.prompt;
    if (!slots) return;

    const pk = appState.st3DrillPick;
    slots.innerHTML = `
        <div class="drill-slot-col">
            <div class="drill-slot-title">① 計算ルール</div>
            <button type="button" class="drill-chip ${pk.op === 'mul' ? 'selected' : ''}" onclick="pickSt3DrillOpt('op', 'mul')">× 掛け算(積の法則)</button>
            <button type="button" class="drill-chip ${pk.op === 'add' ? 'selected' : ''}" onclick="pickSt3DrillOpt('op', 'add')">＋ 足し算</button>
        </div>
        <div class="drill-slot-col">
            <div class="drill-slot-title">② 数字(10種)の桁数</div>
            ${d.numOpts.map(n => `<button type="button" class="drill-chip ${pk.numDigits === n ? 'selected' : ''}" onclick="pickSt3DrillOpt('numDigits', ${n})">数字 ${n} 桁 (×10<sup>${n}</sup>)</button>`).join('')}
        </div>
        <div class="drill-slot-col">
            <div class="drill-slot-title">③ LED合計部品数</div>
            ${d.totOpts.map(t => `<button type="button" class="drill-chip ${pk.totalParts === t ? 'selected' : ''}" onclick="pickSt3DrillOpt('totalParts', ${t})">全部で ${t} 個</button>`).join('')}
        </div>
    `;
}

function pickSt3DrillOpt(key, val) {
    sound.playClick();
    appState.st3DrillPick[key] = val;
    renderSt3FormulaDrill();
}

function checkSt3FormulaDrill() {
    const d = ST3_FORMULA_DRILLS[appState.st3DrillIdx];
    const pk = appState.st3DrillPick;
    const fb = document.getElementById('st3-drill-fb');
    if (!pk.op || pk.numDigits === null || pk.totalParts === null) {
        sound.playHarisen();
        if (fb) { fb.className = 'drill-fb-box ng'; fb.textContent = '⚠️ ①〜③の3つのブロックを全部選んでから採点するペン！'; }
        return;
    }

    const errs = [];
    if (pk.op !== d.ans.op) {
        errs.push('① 足し算の罠にハマってるペン！組合せの総数は必ず【× 掛け算（積の法則）】ペン！');
    }
    if (pk.numDigits < d.ans.numDigits) {
        errs.push(`② 数字 ${pk.numDigits} 桁だと目標 ${d.goal.toLocaleString()}種類 に足りないペン！もう1桁増やすペン！`);
    } else if (pk.numDigits > d.ans.numDigits) {
        errs.push(`② 数字 ${pk.numDigits} 桁は多すぎ（最小じゃない）ペン！1桁少なくても足りるか確認するペン！`);
    }
    if (pk.totalParts === d.ans.numDigits && pk.totalParts !== d.ans.totalParts) {
        errs.push(`③ 出たー！超頻出ミス！先頭の文字用LED（${d.prefixCount}個）を足し忘れてるペン！合計は ${d.prefixCount} + ${d.ans.numDigits} = ${d.ans.totalParts}個 ペン！`);
    } else if (pk.totalParts !== d.ans.totalParts) {
        errs.push(`③ 合計部品数が違うペン！先頭文字用（${d.prefixCount}個）＋ 数字用（${d.ans.numDigits}個）を足し算するペン！`);
    }

    if (errs.length === 0) {
        sound.playSuccess();
        addRepairPoints(260, 'FORMULA PASS!!', '積の法則・途中式パーフェクト +260 PT', 'green');
        if (fb) { fb.className = 'drill-fb-box ok'; fb.textContent = d.okMsg; }
        appState.st3DrillIdx = (appState.st3DrillIdx + 1) % ST3_FORMULA_DRILLS.length;
        appState.st3DrillPick = { op: null, numDigits: null, totalParts: null };
        renderSt3FormulaDrill();
    } else {
        sound.playHarisen();
        if (fb) { fb.className = 'drill-fb-box ng'; fb.innerHTML = errs.join('<br>'); }
    }
}

function renderStage3() {
    const d = appState.st3Digits;
    const rule = appState.st3Rule;
    const goal = appState.st3Goal;
    const { prod, sum, factors } = calcSt3Total(d, rule);

    const headCnt = document.getElementById('st3-count-head');
    if (headCnt) headCnt.textContent = String(d);

    const strip = document.getElementById('st3-led-strip');
    if (strip) {
        let html = '';
        for (let i = 0; i < d; i++) {
            const sp = getSt3SlotSpec(rule, i);
            const color = i === 0 && rule !== 'num_only' ? 'on-amber' : (i === 1 && rule === 'exam2025' ? 'on-green' : 'on-red');
            html += `
                <div class="led-slot-card">
                    <div class="led-slot-head">${sp.label}</div>
                    <div class="small-led-housing">${buildSevenSegSvg(CHAR_MAP[sp.sample], { colorClass: color })}</div>
                    <div class="led-slot-foot mono">${sp.count} 通り</div>
                </div>
            `;
        }
        strip.innerHTML = html;
    }

    const exprEl = document.getElementById('st3-formula-expr');
    const trapEl = document.getElementById('st3-trap-compare');
    if (exprEl) exprEl.textContent = `${factors.join(' × ')} = ${prod.toLocaleString()} 通り`;
    if (trapEl) trapEl.textContent = `⚠️ 足し算の罠：${factors.join(' + ')} = ${sum} 通り（掛け算が正解！）`;

    const isOk = prod >= goal;
    const pill = document.getElementById('st3-goal-pill');
    if (pill) {
        pill.textContent = isOk
            ? `✅ 目標 ${goal.toLocaleString()}種類 クリア！（余裕あり）`
            : `🚨 目標 ${goal.toLocaleString()}種類 にあと ${(goal - prod).toLocaleString()}不足！`;
        pill.className = 'status-pill ' + (isOk ? 'ok' : 'warn');
    }

    const pct = Math.min(100, Math.round((prod / goal) * 100));
    const meterTxt = document.getElementById('st3-meter-txt');
    const meterFill = document.getElementById('st3-meter-fill');
    if (meterTxt) meterTxt.textContent = `${prod.toLocaleString()} / ${goal.toLocaleString()} 通り（${isOk ? '達成！' : pct + '%'}）`;
    if (meterFill) {
        meterFill.style.width = `${pct}%`;
        meterFill.classList.toggle('short', !isOk);
    }

    if (appState.st3Mode === 'formula') renderSt3FormulaDrill();
}

function mountSt3Orders() {
    LegoUI.mountReverseOrder({
        containerId: 'st3-reverse-order',
        soundEngine: sound,
        orders: [
            {
                prompt: '【大文字→小文字→数字…】ルールで「300種類以上」のエラーを表示できる最小の部品個数にセットするペン！',
                targetLabel: '大文字→小文字→数字 / 最小個数',
                hint: '2個は40通りで不足。3個なら 8×5×10 = 400通りで最小クリアペン！',
                check: () => appState.st3Rule === 'exam2025' && appState.st3Digits === 3
            },
            {
                prompt: '2025本試と同じ構造！【大文字→小文字→数字…】で「5,000種類以上」を表示できる最小の部品個数にするペン！',
                targetLabel: '大文字→小文字→数字 / 5,000種以上最小',
                hint: '4個だと 8×5×10×10 = 4,000通りで足りないペン！5個なら40,000通り！先頭2桁も数えて全部で5個ペン！',
                check: () => appState.st3Rule === 'exam2025' && appState.st3Digits === 5
            },
            {
                prompt: 'ラスト発注！【大文字(8)→数字(10)→数字…】ルールに変えて「7,000種類以上」を表せる最小の部品個数にセットするペン！',
                targetLabel: '大文字→数字 / 7,000種以上最小',
                hint: 'ルールを「大文字(8)→数字(10)…」に切替！3個は8×10×10=800不足、4個で 8×10×10×10 = 8,000通りクリアペン！',
                check: () => appState.st3Rule === 'upper_num' && appState.st3Digits === 4
            }
        ]
    });
}

// ============================================================================
// 7. STAGE 4: 絶対拒絶魔シバイヌンの断線故障バグ探偵（全3事件）
// ============================================================================
const BUG_CASES = [
    {
        brief: '🐕 <strong>事件1：</strong>不良炊飯器でエラー「<strong>8 3</strong>」を表示したはずが、「<strong>0</strong>」と「<strong>真ん中抜きの謎3</strong>」に化けてしまったワン！断線している1本のLEDはどれ？',
        chars: ['8', '3'],
        brokenIdx: 6,
        expLabel: '正常：8 と 3',
        actLabel: '故障：0 と 謎記号（中央が消灯）',
        expText: '🎉 <strong>名探偵ワン！正解は「g（中央の横棒）」！</strong><br>数字の「8（1111111）」から真ん中の <code>g</code> だけが断線（0）すると、外周6本だけの「0（1111110）」に化けてしまうワン！'
    },
    {
        brief: '🐕 <strong>事件2：</strong>エラーコード「<strong>8 9</strong>」を表示したはずが、なんと別の数字「<strong>6 5</strong>」に誤読されてしまったワン！どの1本が断線した？',
        chars: ['8', '9'],
        brokenIdx: 1,
        expLabel: '正常：8 と 9',
        actLabel: '故障：6 と 5 に完全誤読！',
        expText: '🎉 <strong>見事ニャ…じゃなかった見事ワン！正解は「b（右上の縦棒）」！</strong><br>「8」から右上 <code>b</code> が消えると「6」になり、「9」から右上 <code>b</code> が消えると「5」に化ける恐ろしい故障パターンワン！'
    },
    {
        brief: '🐕 <strong>事件3：</strong>電子レンジのエラー頭文字「<strong>E 2</strong>」を出したら、「<strong>F</strong>」と「<strong>下が抜けた2</strong>」になったワン！断線しているLEDを告発せよ！',
        chars: ['E', '2'],
        brokenIdx: 3,
        expLabel: '正常：E と 2',
        actLabel: '故障：F と 下抜け2',
        expText: '🎉 <strong>完全解決ワン！正解は「d（一番下の横棒）」！</strong><br>大文字「E（1001111）」から底辺 <code>d</code> だけが消えると、大文字「F（1000111）」に化けてエラー種別が誤認されてしまうワン！'
    }
];

function selectBugCase(idx) {
    sound.playClick();
    appState.st4CaseIdx = idx;
    document.querySelectorAll('#st4-case-tabs .sub-tab').forEach((b, i) => {
        b.classList.toggle('active', i === idx);
    });
    renderStage4();
}

function renderStage4() {
    const c = BUG_CASES[appState.st4CaseIdx];
    const brief = document.getElementById('st4-brief');
    const expWrap = document.getElementById('st4-svg-expected');
    const actWrap = document.getElementById('st4-svg-actual');
    const expLbl = document.getElementById('st4-exp-label');
    const actLbl = document.getElementById('st4-act-label');
    const choices = document.getElementById('st4-seg-choices');
    const fb = document.getElementById('st4-feedback');

    if (brief) brief.innerHTML = c.brief;
    if (expLbl) expLbl.textContent = c.expLabel;
    if (actLbl) actLbl.textContent = c.actLabel;

    if (expWrap) {
        expWrap.innerHTML = c.chars.map(ch =>
            `<div class="small-led-housing">${buildSevenSegSvg(CHAR_MAP[ch], { colorClass: 'on-green', showLabels: true })}</div>`
        ).join('');
    }
    if (actWrap) {
        actWrap.innerHTML = c.chars.map(ch => {
            const brokenBits = [...CHAR_MAP[ch]];
            brokenBits[c.brokenIdx] = 0;
            return `<div class="small-led-housing">${buildSevenSegSvg(brokenBits, { colorClass: 'on-red', showLabels: true })}</div>`;
        }).join('');
    }

    if (choices) {
        choices.innerHTML = SEG_JA.map((lbl, idx) =>
            `<button type="button" class="seg-accuse-btn" data-seg="${idx}" onclick="accuseSegment(${idx})">${lbl}</button>`
        ).join('');
    }
    if (fb) {
        fb.className = 'verdict-card neutral';
        fb.textContent = '左の「正常画面（緑）」と「故障画面（赤）」を比べて、消えてしまった棒（a〜g）を選ぶワン！';
    }
}

function accuseSegment(segIdx) {
    const c = BUG_CASES[appState.st4CaseIdx];
    const fb = document.getElementById('st4-feedback');
    const btns = document.querySelectorAll('#st4-seg-choices .seg-accuse-btn');
    btns.forEach(b => {
        b.classList.remove('correct', 'wrong');
        if (Number(b.dataset.seg) === segIdx) {
            b.classList.add(segIdx === c.brokenIdx ? 'correct' : 'wrong');
        }
    });

    if (segIdx === c.brokenIdx) {
        sound.playSuccess();
        addRepairPoints(280, 'FAULT FOUND!!', `断線セグメント [${SEG_NAMES[segIdx]}] 特定 +280 PT`, 'yellow');
        if (fb) { fb.className = 'verdict-card ok'; fb.innerHTML = c.expText; }
    } else {
        sound.playHarisen();
        if (fb) {
            fb.className = 'verdict-card ng';
            fb.innerHTML = `❌ <strong>${SEG_JA[segIdx]}</strong> は違うワン！緑では光っていて赤で消えた棒を嗅ぎ分けるワン！`;
        }
    }
}

// ============================================================================
// 8. STAGE 5: 早弁おにぎり検品官のチェックディジット＆案④自力算出ドリル
// ============================================================================
const ST5_PRESETS = [
    [3, 1, 8, 4, 2],
    [4, 8, 2, 5, 1],
    [6, 2, 9, 1, 4],
    [5, 3, 7, 2, 8]
];
let st5PresetIdx = 0;

// 案④：自力算出ドリル（2025本試 問3「キ」＆ 余りR=0トラップ）
const ST5_CD_DRILLS = [
    {
        method: 'A',
        digits: [2, 4, 1, 3, 5],
        ans: 5,
        prompt: '🍙 <strong>ドリル①（方法A：単純合計）</strong>：5桁IDのすべての桁を足し、10で割った余りRを10から引いたチェックディジット C はいくつムスビ？',
        hint: '2 + 4 + 1 + 3 + 5 = 15 ➔ 10で割った余り R = 5 ➔ 10 - 5 = ？',
        okMsg: '🎉 正解ムスビ！合計15 ➔ 余り5 ➔ C = 10 - 5 = 5！次は2025本試「問3キ」そっくりの方法Bに挑戦ムスビ！'
    },
    {
        method: 'B',
        digits: [1, 3, 2, 4, 5],
        ans: 9,
        prompt: '🍙 <strong>ドリル②（方法B：2025本試 問3「キ」型！）</strong>：奇数桁（N5, N3, N1）を <strong>×3倍</strong>、偶数桁（N4, N2）をそのまま足して10で割った余りRを10から引いた C はいくつ？',
        hint: '(1×3) + 3 + (2×3) + 4 + (5×3) = 3 + 3 + 6 + 4 + 15 = 31 ➔ 余り R = 1 ➔ 10 - 1 = ？',
        okMsg: '🔥 お見事ムスビ！3 + 3 + 6 + 4 + 15 = 31 ➔ 余り1 ➔ C = 9！最後は超ひっかけトラップ問題ムスビ！'
    },
    {
        method: 'A',
        digits: [3, 2, 1, 4, 0],
        ans: 0,
        prompt: '🍙 <strong>ドリル③（余りR=0 鉄板トラップ！）</strong>：【方法A（単純合計）】で 3, 2, 1, 4, 0 のチェックディジット C を求めるムスビ！引っかかるなムスビ！',
        hint: '3 + 2 + 1 + 4 + 0 = 10 ➔ 10で割った余り R = 0！Rが0のときのルールを思い出すムスビ！',
        okMsg: '🏆 全3問パーフェクトムスビ！余りR=0のときは「10」ではなく「0」にする鉄則、一生忘れるなムスビ！'
    }
];

function calcCheckDigits(digits) {
    const sumA = digits.reduce((acc, v) => acc + v, 0);
    const remA = sumA % 10;
    const cdA = remA === 0 ? 0 : (10 - remA);

    const weights = [3, 1, 3, 1, 3];
    const sumB = digits.reduce((acc, v, i) => acc + v * weights[i], 0);
    const remB = sumB % 10;
    const cdB = remB === 0 ? 0 : (10 - remB);

    return { sumA, remA, cdA, sumB, remB, cdB };
}

function setSt5Mode(mode) {
    sound.playClick();
    appState.st5Mode = mode;
    document.querySelectorAll('#st5-mode-tabs .sub-tab').forEach(b => {
        b.classList.toggle('active', b.dataset.st5mode === mode);
    });
    const pScan = document.getElementById('st5-pane-scan');
    const pCalc = document.getElementById('st5-pane-calc');
    if (pScan) pScan.style.display = mode === 'scan' ? 'block' : 'none';
    if (pCalc) pCalc.style.display = mode === 'calc' ? 'block' : 'none';
    if (mode === 'calc') renderSt5CdDrill();
}

function stepSt5Digit(pos, delta) {
    sound.playClick();
    appState.st5Digits[pos] = (appState.st5Digits[pos] + delta + 10) % 10;
    renderStage5();
}

function randomizeSt5Id() {
    sound.playClick();
    st5PresetIdx = (st5PresetIdx + 1) % ST5_PRESETS.length;
    appState.st5Digits = [...ST5_PRESETS[st5PresetIdx]];
    if (appState.st5Mistake === 'swap_diff5') {
        appState.st5Mistake = 'none';
        document.querySelectorAll('#st5-mistake-btns .opt-pill').forEach(b => {
            b.classList.toggle('active', b.dataset.m === 'none');
        });
    }
    renderStage5();
}

function applySt5Mistake(mode) {
    sound.playClick();
    appState.st5Mistake = mode;
    if (mode === 'swap_diff5') {
        // 差が5のペア(N4=7, N3=2)を持つIDへ切替して数学的隠れ弱点を実演！
        appState.st5Digits = [4, 7, 2, 5, 1];
    }
    document.querySelectorAll('#st5-mistake-btns .opt-pill').forEach(b => {
        b.classList.toggle('active', b.dataset.m === mode);
    });
    renderStage5();
}

function renderSt5CdDrill() {
    const d = ST5_CD_DRILLS[appState.st5DrillIdx];
    const prog = document.getElementById('st5-drill-prog');
    const pr = document.getElementById('st5-drill-prompt');
    const strip = document.getElementById('st5-drill-id-strip');
    const pad = document.getElementById('st5-drill-keypad');

    if (prog) prog.textContent = `ドリル ${appState.st5DrillIdx + 1} / ${ST5_CD_DRILLS.length}`;
    if (pr) pr.innerHTML = d.prompt;
    if (strip) {
        const wLabels = d.method === 'B'
            ? ['N5(×3)', 'N4(×1)', 'N3(×3)', 'N2(×1)', 'N1(×3)']
            : ['N5(×1)', 'N4(×1)', 'N3(×1)', 'N2(×1)', 'N1(×1)'];
        strip.innerHTML = d.digits.map((v, i) => `
            <div class="cd-digit-badge">
                <small>${wLabels[i]}</small>
                <strong>${v}</strong>
            </div>
        `).join('') + `
            <div class="cd-digit-badge target">
                <small>検査数字C</small>
                <strong>？</strong>
            </div>
        `;
    }
    if (pad) {
        let html = '';
        for (let n = 0; n <= 9; n++) {
            html += `<button type="button" class="key-num-btn" onclick="answerSt5CdDrill(${n})">${n}</button>`;
        }
        html += `<button type="button" class="key-num-btn trap10" onclick="answerSt5CdDrill(10)">10</button>`;
        pad.innerHTML = html;
    }
}

function answerSt5CdDrill(val) {
    const d = ST5_CD_DRILLS[appState.st5DrillIdx];
    const fb = document.getElementById('st5-drill-fb');
    if (val === 10) {
        sound.playHarisen();
        if (fb) {
            fb.className = 'drill-fb-box ng';
            fb.textContent = '🍙 引っかかったムスビ！チェックディジットは1桁の数字だから、余りR=0のときは「10」じゃなく「0」にするルールムスビ！';
        }
        return;
    }
    if (val === d.ans) {
        sound.playSuccess();
        addRepairPoints(280, 'CHECK DIGIT OK!!', `C = ${val} 算出パーフェクト +280 PT`, 'green');
        if (fb) { fb.className = 'drill-fb-box ok'; fb.textContent = d.okMsg; }
        appState.st5DrillIdx = (appState.st5DrillIdx + 1) % ST5_CD_DRILLS.length;
        renderSt5CdDrill();
    } else {
        sound.playHarisen();
        if (fb) {
            fb.className = 'drill-fb-box ng';
            fb.textContent = `❌ C = ${val} は違うムスビ！ヒント：${d.hint}`;
        }
    }
}

function renderStage5() {
    const orig = appState.st5Digits;
    const origRes = calcCheckDigits(orig);

    const ledRow = document.getElementById('st5-correct-leds');
    if (ledRow) {
        const labels = ['N5(奇×3)', 'N4(偶×1)', 'N3(奇×3)', 'N2(偶×1)', 'N1(奇×3)'];
        let html = orig.map((d, i) => `
            <div class="st5-digit-cell">
                <small>${labels[i]}</small>
                <div class="st5-mini-led">${buildSevenSegSvg(CHAR_MAP[String(d)], { colorClass: 'on-green' })}</div>
                <div class="st5-step-row">
                    <button type="button" class="st5-step-btn" onclick="stepSt5Digit(${i}, -1)" aria-label="減らす">-</button>
                    <button type="button" class="st5-step-btn" onclick="stepSt5Digit(${i}, 1)" aria-label="増やす">+</button>
                </div>
            </div>
        `).join('');
        html += `
            <div class="st5-digit-cell cd-cell">
                <small>検査数字C(B)</small>
                <div class="st5-mini-led">${buildSevenSegSvg(CHAR_MAP[String(origRes.cdB)], { colorClass: 'on-amber' })}</div>
                <div class="st5-step-row"><small class="mono text-amber">自動計算</small></div>
            </div>
        `;
        ledRow.innerHTML = html;
    }

    const calcA = document.getElementById('st5-calc-a');
    const calcB = document.getElementById('st5-calc-b');
    const cdAEl = document.getElementById('st5-cd-a');
    const cdBEl = document.getElementById('st5-cd-b');
    if (calcA) calcA.textContent = `${orig.join('+')} = ${origRes.sumA} (余り${origRes.remA} ➔ C=${origRes.cdA})`;
    if (calcB) calcB.textContent = `${orig[0]}×3+${orig[1]}+${orig[2]}×3+${orig[3]}+${orig[4]}×3 = ${origRes.sumB} (余り${origRes.remB} ➔ C=${origRes.cdB})`;
    if (cdAEl) cdAEl.textContent = String(origRes.cdA);
    if (cdBEl) cdBEl.textContent = String(origRes.cdB);

    const entered = [...orig];
    let desc = '元のIDをそのまま正しく入力しました。';
    if (appState.st5Mistake === 'single') {
        entered[2] = (entered[2] + 3) % 10;
        desc = `3桁目（N3）を ${orig[2]} ➔ ${entered[2]} に1桁だけ打ち間違えました！`;
    } else if (appState.st5Mistake === 'swap_adj') {
        [entered[1], entered[2]] = [entered[2], entered[1]];
        desc = `隣り合う N4(${orig[1]}) と N3(${orig[2]}) の順序を逆に打ち間違えました！`;
    } else if (appState.st5Mistake === 'swap_odd') {
        [entered[0], entered[2]] = [entered[2], entered[0]];
        desc = `同じ奇数桁どうし N5(${orig[0]}) と N3(${orig[2]}) の順序を逆に打ち間違えました！`;
    } else if (appState.st5Mistake === 'swap_diff5') {
        [entered[1], entered[2]] = [entered[2], entered[1]];
        desc = `隣り合う「差が5のペア」N4(7) と N3(2) を逆入力（4 2 7 5 1）しました！`;
    }

    const entEl = document.getElementById('st5-entered-id');
    const descEl = document.getElementById('st5-mistake-desc');
    if (entEl) entEl.textContent = entered.join(' ');
    if (descEl) descEl.textContent = desc;

    const testRes = calcCheckDigits(entered);
    const isErr = appState.st5Mistake !== 'none';
    const caughtA = testRes.cdA !== origRes.cdA;
    const caughtB = testRes.cdB !== origRes.cdB;

    const boxA = document.getElementById('st5-res-a');
    const boxB = document.getElementById('st5-res-b');
    const takeEl = document.getElementById('st5-takeaway');

    if (boxA) {
        if (!isErr) {
            boxA.className = 'scan-box ok';
            boxA.innerHTML = `<strong>【方法A】✅ 正常通過</strong><br>再計算 C=${testRes.cdA} == 記録 ${origRes.cdA}`;
        } else if (caughtA) {
            boxA.className = 'scan-box caught';
            boxA.innerHTML = `<strong>【方法A】🚨 ミス検出！</strong><br>再計算 C=${testRes.cdA} ≠ 記録 ${origRes.cdA}`;
        } else {
            boxA.className = 'scan-box miss';
            boxA.innerHTML = `<strong>【方法A】😱 すり抜け！</strong><br>合計 ${testRes.sumA} が変わらず C=${testRes.cdA} で素通り！`;
        }
    }

    if (boxB) {
        if (!isErr) {
            boxB.className = 'scan-box ok';
            boxB.innerHTML = `<strong>【方法B】✅ 正常通過</strong><br>再計算 C=${testRes.cdB} == 記録 ${origRes.cdB}`;
        } else if (caughtB) {
            boxB.className = 'scan-box caught';
            boxB.innerHTML = `<strong>【方法B】🚨 一発検挙！</strong><br>重みが崩れ C=${testRes.cdB} ≠ 記録 ${origRes.cdB}`;
        } else {
            boxB.className = 'scan-box miss';
            boxB.innerHTML = `<strong>【方法B】😱 すり抜け！</strong><br>重み付き和 ${testRes.sumB} の余りも ${testRes.remB} で一致し素通り！`;
        }
    }

    if (takeEl) {
        if (appState.st5Mistake === 'none') {
            takeEl.innerHTML = '🍙 上のボタンから <strong>「🔀 隣り合う2桁を逆入力」</strong> や <strong>「🤯 差が5のペア」</strong> を押してみてムスビ！';
        } else if (appState.st5Mistake === 'single') {
            takeEl.innerHTML = '✅ <strong>1桁だけの入力ミス</strong>なら、方法Aも方法Bも合計が必ずズレるため100%検出できるムスビ！';
        } else if (appState.st5Mistake === 'swap_adj') {
            takeEl.innerHTML = '🔥 <strong>2025年本試験の核心ムスビ！</strong> 隣り合う2桁の逆入力は、単純合計（方法A）ではすり抜けるけど、<strong>奇数桁×3（方法B）なら重みが違うので一発検挙</strong>できるムスビ！';
        } else if (appState.st5Mistake === 'swap_diff5') {
            takeEl.innerHTML = '🤯 <strong>鳥肌レベルの数学的真実！</strong> 差が5のペア（7と2）を入れ替えると、方法Bの和の変化量が <code>(3 - 1) × 5 = 10</code> となり10の倍数になるため余りRが変わらずすり抜けるムスビ！<strong>だから2025本試験には「検出できることがある」と書いてあった</strong>ムスビ！';
        } else {
            takeEl.innerHTML = '🧠 <strong>超上級ひっかけ解説！</strong> 奇数桁どうし（N5とN3）はどちらも同じ「×3」なので、入れ替えても和が変わらず方法Bでも検出できないムスビ！';
        }
    }

    if (appState.st5Mode === 'calc') renderSt5CdDrill();
}

// ============================================================================
// 9. LEGO Suite 全マシマシ完全体（見開き2類題＋赤ペン＋60秒検定＋カルテ＋投影＋カンペ）
// ============================================================================
const segSuite = LegoSuite.create({
    appId: 'ch3-7seg',
    appTitle: '7セグメントLED電光修理工房',
    unitTitle: '7セグメントLED・積の法則・チェックディジット',
    shortUnit: '7セグ＆検品C',
    chapter: 3,
    charName: 'LED職人おにぎり＆柴犬',
    mascotSrc: './avatar_onigiri.jpg',
    mascotQuote: '消灯込み 2⁷=128通り！積の法則は掛け算！チェックディジットは重み×3がカギだムスビ！',
    passcode: PASSCODE,
    sound,
    getScore: () => appState.repairPts,
    addScore: (pts, title, sub) => addRepairPoints(pts, title, sub, 'yellow'),
    onMiss: (title, sub) => triggerTesterCallout(title, sub, 'pink'),
    onSyncVisuals: (emoji, job) => {
        const acc = document.getElementById('seg-title-acc');
        const jp = document.getElementById('seg-title-job');
        if (acc) acc.textContent = emoji;
        if (jp) jp.textContent = `⚡ ${job} // 2025共テ対応`;
    },
    jobLadder: [
        { minScore: 0, title: '時給1,100円 ハンダ見習い' },
        { minScore: 1000, title: '7セグ修理リーダー' },
        { minScore: 2500, title: 'SEG-V7 主任電工' },
        { minScore: 4500, title: '伝説のコタツ電工マイスター' }
    ],
    epithets: [
        '128通りを見通すLED職人',
        '積の法則の電光マスター',
        '差が5の罠も見抜く検品おにぎり',
        '深夜のハンダ付けレジェンド'
    ],
    extraHubCards: [
        { icon: '📝', title: '共通テスト厳選4問（速攻）', desc: '2025本試問2・問3の厳選4問スピード特訓', onClick: () => examModal.open() },
        { icon: '📘', title: '7セグ虎の巻（公式集）', desc: '7セグ配線・積の法則・チェックディジット公式', onClick: () => toraModal.open() }
    ],
    cramFormulas: [
        { head: '① n本LEDの点灯パターン総数', body: '1本につきON/OFFの2通り ➔ 消灯込みで 2のn乗通り！（7本＝128、8本＝256）' },
        { head: '② エラーコードの積の法則', body: '各桁の文字種数を掛け算！例：大文字8 × 小文字5 × 数字10 ＝ 400通り' },
        { head: '③ 7bit点灯データ vs 4bit数値', body: 'LED点灯信号は7本＝7bit、0〜9の数値保存だけなら 2⁴=16 なので最小4bit！' },
        { head: '④ チェックディジットの急所', body: '単純合計は隣桁入替を検出不可。奇数桁×3の重み付きなら検出可能（差5ペアは例外！）' }
    ],
    problemSets: [
        {
            shortName: '類題1（基本）：LED点灯パターン＆積の法則',
            badge: '2025本試 問2型（全7空欄）',
            rescueSteps: [
                { head: '① 消灯込み2のn乗', body: 'LED1本で2通り(0/1)なので<br>7本＝<b>2⁷=128通り</b><br>8本＝<b>2⁸=256通り</b>！' },
                { head: '② 積の法則は掛け算', body: '桁ごとの候補数を<b>全部掛ける</b>！<br>例：8 × 5 × 10 = 400通り<br>もう1桁(×10)で4,000通り！' },
                { head: '③ 必要最小ビット数', body: '0〜9の10種類を数値保存：<br>3bit(8通り)は不足<br><b>4bit(16通り)</b>が最小！' }
            ],
            passageHtml: `
                <p class="ls-passage-text">
                    家電の表示パネルに使う7セグメントLED（<strong>図1</strong>）は、7本のLEDそれぞれを点灯(1)・消灯(0)で制御する。すべてのLEDが消灯した状態も含めると、7本LEDの点灯パターンは全部で
                    <span class="ls-blank-chip" id="ls-chip-0">ア</span> ある。右下にドットLEDを1本追加した8セグメントLEDなら
                    <span class="ls-blank-chip" id="ls-chip-1">イ</span> になる。
                </p>

                <div class="ls-figure-box">
                    <div class="ls-figure-title">💡 図1：7セグメントLED（a〜g配線）＆ 8セグメントLED（＋ドットdp）実物図</div>
                    <div class="ls-img-figure">
                        <img src="./led_hero.jpg" alt="7セグメントLED電光修理工房" class="ls-img-thumb">
                        <div class="ls-svg-dark">
                            <svg viewBox="0 0 340 94" role="img" aria-label="7セグと8セグLED比較図">
                                <!-- 7セグ -->
                                <rect x="14" y="6" width="136" height="82" rx="8" fill="#0B1324" stroke="#38BDF8" stroke-width="1.4"/>
                                <text x="82" y="19" fill="#A5F3FC" font-size="9" font-weight="900" text-anchor="middle">7本LED ＝ ［ア］</text>
                                <g transform="translate(56,24)" fill="#FACC15" stroke="#060D1A" stroke-width="0.8">
                                    <rect x="8" y="0" width="32" height="7" rx="3"/><text x="24" y="6" fill="#060D1A" font-size="7" font-weight="900" text-anchor="middle">a</text>
                                    <rect x="40" y="7" width="7" height="22" rx="3"/><text x="43.5" y="21" fill="#060D1A" font-size="7" font-weight="900" text-anchor="middle">b</text>
                                    <rect x="40" y="34" width="7" height="22" rx="3"/><text x="43.5" y="48" fill="#060D1A" font-size="7" font-weight="900" text-anchor="middle">c</text>
                                    <rect x="8" y="55" width="32" height="7" rx="3"/><text x="24" y="61" fill="#060D1A" font-size="7" font-weight="900" text-anchor="middle">d</text>
                                    <rect x="1" y="34" width="7" height="22" rx="3"/><text x="4.5" y="48" fill="#060D1A" font-size="7" font-weight="900" text-anchor="middle">e</text>
                                    <rect x="1" y="7" width="7" height="22" rx="3"/><text x="4.5" y="21" fill="#060D1A" font-size="7" font-weight="900" text-anchor="middle">f</text>
                                    <rect x="8" y="28" width="32" height="7" rx="3"/><text x="24" y="34" fill="#060D1A" font-size="7" font-weight="900" text-anchor="middle">g</text>
                                </g>
                                <text x="170" y="52" fill="#34D399" font-size="16" font-weight="900" text-anchor="middle">▶</text>
                                <!-- 8セグ -->
                                <rect x="190" y="6" width="136" height="82" rx="8" fill="#0B1324" stroke="#FB7185" stroke-width="1.4"/>
                                <text x="258" y="19" fill="#FECDD3" font-size="9" font-weight="900" text-anchor="middle">8本LED(+dp) ＝ ［イ］</text>
                                <g transform="translate(228,24)" fill="#34D399" stroke="#060D1A" stroke-width="0.8">
                                    <rect x="8" y="0" width="32" height="7" rx="3"/>
                                    <rect x="40" y="7" width="7" height="22" rx="3"/>
                                    <rect x="40" y="34" width="7" height="22" rx="3"/>
                                    <rect x="8" y="55" width="32" height="7" rx="3"/>
                                    <rect x="1" y="34" width="7" height="22" rx="3"/>
                                    <rect x="1" y="7" width="7" height="22" rx="3"/>
                                    <rect x="8" y="28" width="32" height="7" rx="3"/>
                                    <circle cx="57" cy="58" r="5" fill="#FB7185"/>
                                    <text x="57" y="49" fill="#FECDD3" font-size="7.5" font-weight="900" text-anchor="middle">+dp</text>
                                </g>
                            </svg>
                        </div>
                    </div>
                </div>

                <div class="ls-figure-box">
                    <div class="ls-figure-title">📊 表1：エラーコード各桁の割り当て文字種 ＆ 積の法則ブロック図</div>
                    <table class="ls-table">
                        <thead><tr><th>桁位置</th><th>割り当てる文字種</th><th>使える種類数</th></tr></thead>
                        <tbody>
                            <tr><td>1桁目</td><td>大文字アルファベット（A,C,E,F,H,L,P,U）</td><td>8 種類</td></tr>
                            <tr><td>2桁目</td><td>小文字アルファベット（b,c,d,h,o）</td><td>5 種類</td></tr>
                            <tr><td>3桁目以降</td><td>数字（0〜9）</td><td>各 10 種類</td></tr>
                        </tbody>
                    </table>
                    <div class="ls-bit-strip" style="margin-top:6px;">
                        <div class="ls-bit-cell on"><small>1桁目</small><strong>8種</strong></div>
                        <div class="ls-bit-cell"><small>［ウ］</small><strong>×</strong></div>
                        <div class="ls-bit-cell on"><small>2桁目</small><strong>5種</strong></div>
                        <div class="ls-bit-cell"><small>［ウ］</small><strong>×</strong></div>
                        <div class="ls-bit-cell on"><small>3桁目</small><strong>10種</strong></div>
                        <div class="ls-bit-cell hi"><small>3桁総数</small><strong>［エ］</strong></div>
                        <div class="ls-bit-cell"><small>4桁目追加</small><strong>×10</strong></div>
                        <div class="ls-bit-cell hi"><small>4桁総数</small><strong>［オ］</strong></div>
                    </div>
                </div>
                <p class="ls-passage-text">
                    各桁の候補数から総コード数を求めるには <span class="ls-blank-chip" id="ls-chip-2">ウ</span> を用いる。上の表で3桁のエラーコードを作ると総数は
                    <span class="ls-blank-chip" id="ls-chip-3">エ</span> となり、4桁目にも数字を追加した4桁コードでは
                    <span class="ls-blank-chip" id="ls-chip-4">オ</span> になる。したがって <strong>1,500種類以上</strong>のエラーを区別するには最小で
                    <span class="ls-blank-chip" id="ls-chip-5">カ</span> のLED部品が必要である。なお、0〜9の10個の数字を数値として記憶するだけなら最小
                    <span class="ls-blank-chip" id="ls-chip-6">キ</span> で表現できる。
                </p>
            `,
            blanks: [
                { label: 'ア', title: '空欄［ア］：7本LED（消灯込み）の点灯パターン総数', opts: ['2⁷（128通り）', '7²（49通り）', '7 × 2（14通り）', '2⁷ − 1（127通り）'], ans: 0, hint: '1本あたりON/OFFの2通りを7回掛け算するよ！全消灯も1通りに含める点に注意！', exp: '消灯込みで <strong>2⁷ = 128通り</strong> です（全消灯を引く127の罠に注意！）。' },
                { label: 'イ', title: '空欄［イ］：8本LED（消灯込み）の点灯パターン総数', opts: ['256通り', '128通り', '255通り', '16通り'], ans: 0, hint: 'LEDが1本増えると総数は <strong>2倍</strong>！<code>128 × 2</code> はいくつ？', exp: '<code>2⁸ = 128 × 2 = 256通り</code> です！' },
                { label: 'ウ', title: '空欄［ウ］：各桁の候補数から総数を求める法則', opts: ['積の法則（掛け算）', '和の法則（足し算）', '商の法則（割り算）', '差の法則（引き算）'], ans: 0, hint: '1桁目の各文字に対して2桁目が5通りずつ枝分かれするよ！足し算？掛け算？', exp: '同時に選んで並べる組み合わせ総数は <strong>積の法則（掛け算）</strong> で求めます。' },
                { label: 'エ', title: '空欄［エ］：表の3桁エラーコード（8種 × 5種 × 10種）の総数', opts: ['400通り', '23通り', '800通り', '1000通り'], ans: 0, hint: '式：<code>8 × 5 × 10</code>！<code>8 × 5 = 40</code> に <code>× 10</code> をしよう！', exp: '<code>8 × 5 × 10 = 400通り</code> です（足し算して23にするミスに注意！）。' },
                { label: 'オ', title: '空欄［オ］：4桁目にも数字（10種）を足した4桁コード総数', opts: ['4,000通り', '410通り', '800通り', '40,000通り'], ans: 0, hint: '3桁の400通りに、さらに <code>× 10</code> を掛けよう！', exp: '<code>400 × 10 = 4,000通り</code> になります。' },
                { label: 'カ', title: '空欄［カ］：1,500種類以上のエラーを区別できる最小のLED部品数', opts: ['4個', '3個', '5個', '6個'], ans: 0, hint: '3個だと400通りで足りない！4個にすると何通りになるか上の［エ］［オ］を見比べよう！', exp: '3個＝400通り（不足）、<strong>4個＝4,000通り（1,500以上をクリア！）</strong> なので最小4個です。' },
                { label: 'キ', title: '空欄［キ］：0〜9の10種類の数字を数値として表す最小ビット数', opts: ['4ビット', '7ビット', '3ビット', '10ビット'], ans: 0, hint: '3ビットは 2³=8通りで不足、4ビットは 2⁴=16通りで10種類が全部入るよ！', exp: '2³=8 < 10 ≤ 2⁴=16 なので、数値表現だけなら最小 <strong>4ビット</strong> です（7セグの7bitと混同注意！）。' }
            ]
        },
        {
            shortName: '類題2（応用）：断線故障推理＆チェックディジット',
            badge: '2025本試 問3型（全6空欄）',
            rescueSteps: [
                { head: '① 断線LEDの見抜き方', body: '本来の点灯セットと誤表示セットを<b>引き算</b>！消えている1本が犯人！' },
                { head: '② 方法A vs 方法B', body: '方法A(単純合計)：隣桁入替で和が不変➔<b>検出不可</b><br>方法B(奇数桁×3)：重み差で<b>検出可能</b>！' },
                { head: '③ 方法Bの例外', body: '重み差は 3−1=2！隣り合う2桁の<b>差が5</b>だと 2×5=10 で余りが同じになりすり抜ける！' }
            ],
            passageHtml: `
                <div class="ls-figure-box">
                    <div class="ls-figure-title">🔧 図1：7セグLED 断線故障ビフォー／アフター実物点灯図（赤＝点灯 / 暗灰＝断線・消灯）</div>
                    <div class="ls-fig-grid2">
                        <div class="ls-fig-sub">
                            <div class="ls-fig-cap">事件①：「8」➔「0」に見えた！（断線＝［ア］）</div>
                            <div class="ls-svg-dark">
                                <svg viewBox="0 0 190 76" role="img" aria-label="8が0に見える断線図">
                                    <g transform="translate(24,8)">
                                        <rect x="6" y="0" width="26" height="6" rx="2" fill="#FB7185"/>
                                        <rect x="32" y="6" width="6" height="20" rx="2" fill="#FB7185"/>
                                        <rect x="32" y="32" width="6" height="20" rx="2" fill="#FB7185"/>
                                        <rect x="6" y="52" width="26" height="6" rx="2" fill="#FB7185"/>
                                        <rect x="0" y="32" width="6" height="20" rx="2" fill="#FB7185"/>
                                        <rect x="0" y="6" width="6" height="20" rx="2" fill="#FB7185"/>
                                        <rect x="6" y="26" width="26" height="6" rx="2" fill="#FACC15"/>
                                        <text x="19" y="66" fill="#CBD5E1" font-size="8.5" font-weight="900" text-anchor="middle">本来「8」</text>
                                    </g>
                                    <text x="95" y="42" fill="#FACC15" font-size="16" font-weight="900" text-anchor="middle">▶</text>
                                    <g transform="translate(122,8)">
                                        <rect x="6" y="0" width="26" height="6" rx="2" fill="#FB7185"/>
                                        <rect x="32" y="6" width="6" height="20" rx="2" fill="#FB7185"/>
                                        <rect x="32" y="32" width="6" height="20" rx="2" fill="#FB7185"/>
                                        <rect x="6" y="52" width="26" height="6" rx="2" fill="#FB7185"/>
                                        <rect x="0" y="32" width="6" height="20" rx="2" fill="#FB7185"/>
                                        <rect x="0" y="6" width="6" height="20" rx="2" fill="#FB7185"/>
                                        <rect x="6" y="26" width="26" height="6" rx="2" fill="#1E293B" stroke="#FACC15" stroke-dasharray="3 2"/>
                                        <text x="19" y="66" fill="#FEF08A" font-size="8.5" font-weight="900" text-anchor="middle">誤表示「0」</text>
                                    </g>
                                </svg>
                            </div>
                        </div>
                        <div class="ls-fig-sub">
                            <div class="ls-fig-cap">事件②：「9」➔「5」に見えた！（断線＝［イ］）</div>
                            <div class="ls-svg-dark">
                                <svg viewBox="0 0 190 76" role="img" aria-label="9が5に見える断線図">
                                    <g transform="translate(24,8)">
                                        <rect x="6" y="0" width="26" height="6" rx="2" fill="#FB7185"/>
                                        <rect x="32" y="6" width="6" height="20" rx="2" fill="#FACC15"/>
                                        <rect x="32" y="32" width="6" height="20" rx="2" fill="#FB7185"/>
                                        <rect x="6" y="52" width="26" height="6" rx="2" fill="#FB7185"/>
                                        <rect x="0" y="32" width="6" height="20" rx="2" fill="#1E293B"/>
                                        <rect x="0" y="6" width="6" height="20" rx="2" fill="#FB7185"/>
                                        <rect x="6" y="26" width="26" height="6" rx="2" fill="#FB7185"/>
                                        <text x="19" y="66" fill="#CBD5E1" font-size="8.5" font-weight="900" text-anchor="middle">本来「9」</text>
                                    </g>
                                    <text x="95" y="42" fill="#FACC15" font-size="16" font-weight="900" text-anchor="middle">▶</text>
                                    <g transform="translate(122,8)">
                                        <rect x="6" y="0" width="26" height="6" rx="2" fill="#FB7185"/>
                                        <rect x="32" y="6" width="6" height="20" rx="2" fill="#1E293B" stroke="#FACC15" stroke-dasharray="3 2"/>
                                        <rect x="32" y="32" width="6" height="20" rx="2" fill="#FB7185"/>
                                        <rect x="6" y="52" width="26" height="6" rx="2" fill="#FB7185"/>
                                        <rect x="0" y="32" width="6" height="20" rx="2" fill="#1E293B"/>
                                        <rect x="0" y="6" width="6" height="20" rx="2" fill="#FB7185"/>
                                        <rect x="6" y="26" width="26" height="6" rx="2" fill="#FB7185"/>
                                        <text x="19" y="66" fill="#FEF08A" font-size="8.5" font-weight="900" text-anchor="middle">誤表示「5」</text>
                                    </g>
                                </svg>
                            </div>
                        </div>
                    </div>
                    <table class="ls-table" style="margin-top:6px;">
                        <thead><tr><th>表示数字</th><th>本来の点灯（a上/b右上/c右下/d下/e左下/f左上/g中央）</th><th>故障時の見え方</th></tr></thead>
                        <tbody>
                            <tr><td>8</td><td>a, b, c, d, e, f, g（全7本）</td><td>「0」（a, b, c, d, e, f）➔ 消えた［ア］</td></tr>
                            <tr><td>9</td><td>a, b, c, d, f, g</td><td>「5」（a, c, d, f, g）➔ 消えた［イ］</td></tr>
                        </tbody>
                    </table>
                </div>
                <p class="ls-passage-text">
                    <strong>図1</strong>のように、数字「8」が「0」に見えた場合は <span class="ls-blank-chip" id="ls-chip-0">ア</span> が断線しており、数字「9」が「5」に見えた場合は
                    <span class="ls-blank-chip" id="ls-chip-1">イ</span> が断線している。
                </p>

                <div class="ls-figure-box">
                    <div class="ls-figure-title">🔢 表2：検査桁［ウ］の2方式比較（番号「2, 4, 1, 3」での実験）</div>
                    <table class="ls-table">
                        <thead><tr><th>方式</th><th>計算ルール（10で割った余り）</th><th>「2,4,1,3」の余り</th><th>隣桁入替「4,2,1,3」</th></tr></thead>
                        <tbody>
                            <tr><td><b>方法A（単純和）</b></td><td>2 + 4 + 1 + 3</td><td class="hl-blank">［エ］</td><td class="hl-blank">［オ］</td></tr>
                            <tr><td><b>方法B（重み付）</b></td><td>2×3 + 4×1 + 1×3 + 3×1</td><td>16 → 余り6</td><td>原則検出可（例外：［カ］）</td></tr>
                        </tbody>
                    </table>
                </div>

                <p class="ls-passage-text">
                    番号の打ち間違いを検出するため末尾に付け足す検査用の1桁を <span class="ls-blank-chip" id="ls-chip-2">ウ</span> という。<strong>表2</strong>の方法Aの余りは
                    <span class="ls-blank-chip" id="ls-chip-3">エ</span> だが、隣り合う2桁の逆入力ミスは
                    <span class="ls-blank-chip" id="ls-chip-4">オ</span>。重み付き方式（方法B）なら逆入力を検出できるが、例外として
                    <span class="ls-blank-chip" id="ls-chip-5">カ</span> だけは余りが一致してすり抜けてしまう。
                </p>
            `,
            blanks: [
                { label: 'ア', title: '空欄［ア］：「8」が「0」に見えたときに断線しているLED', opts: ['g（真ん中の横棒）', 'a（一番上の横棒）', 'b（右上の縦棒）', 'e（左下の縦棒）'], ans: 0, hint: '「8」と「0」の違いは真ん中の1本だけ！表で消えている記号を探そう！', exp: '「8」から中央の横棒 <strong>g</strong> が消えると「0」になります。' },
                { label: 'イ', title: '空欄［イ］：「9」が「5」に見えたときに断線しているLED', opts: ['b（右上の縦棒）', 'a（一番上の横棒）', 'c（右下の縦棒）', 'g（真ん中の横棒）'], ans: 0, hint: '表で「9」(a,b,c,d,f,g) と「5」(a,c,d,f,g) を見比べて消えている1文字を探そう！', exp: '「9」から右上の縦棒 <strong>b</strong> が消えると「5」になります。' },
                { label: 'ウ', title: '空欄［ウ］：入力ミス検出のため末尾に付加する検査用の桁', opts: ['チェックディジット', 'パリティビット検査', 'サンプリングレート', 'ランレングス圧縮符号'], ans: 0, hint: 'バーコードやISBN書籍番号の末尾にも付いている検査数字（Check Digit）！', exp: '番号の誤入力を検出する検査用数字を <strong>チェックディジット</strong> といいます。' },
                { label: 'エ', title: '空欄［エ］：「2, 4, 1, 3」の単純合計を10で割った余り（方法A）', opts: ['0', '1', '5', '8'], ans: 0, hint: '<code>2 + 4 + 1 + 3</code> を全部足してから、10で割った余りを求めよう！', exp: '<code>2 + 4 + 1 + 3 = 10</code>、10で割った余りは <strong>0</strong> です。' },
                { label: 'オ', title: '空欄［オ］：方法A（単純合計）で隣り合う2桁の逆入力を検出できるか', opts: ['合計が変わらず検出不可', '必ず合計がズレて検出できる', '余りが2倍になって検出できる', '桁数が増えて自動で修復される'], ans: 0, hint: '<code>2 + 4</code> と <code>4 + 2</code> は足し算の答えが変わる？変わらない？', exp: '足し算は順序を変えても合計が同じなため、方法Aでは <strong>合計が変わらず検出不可</strong> です。' },
                { label: 'カ', title: '空欄［カ］：重み付き方式（奇数桁×3）でも隣桁入替がすり抜ける例外', opts: ['2桁の差が5のとき', '2桁の合計が10のとき', '2桁がどちらも偶数のとき', '2桁がどちらも奇数のとき'], ans: 0, hint: '重みの差は <code>3 - 1 = 2</code>！2 ×（2桁の差）が10の倍数になる差はいくつ？', exp: '<code>(3 - 1) × 5 = 10</code> となり10で割った余りが変わらないため、<strong>2桁の差が5のとき</strong>だけすり抜けます！' }
            ]
        }
    ],
    diagnoseMistake: (q, txt) => {
        if (txt.includes('127') || txt.includes('255') || txt.includes('14通り') || txt.includes('49通り')) {
            return { id: 'led_count', name: '全消灯忘れ／掛け算うっかり症候群', tip: 'n本LEDは消灯込みで必ず「2のn乗」！（7本=128、8本=256）' };
        }
        if (txt.includes('和の法則') || txt.includes('23通り') || txt.includes('410通り')) {
            return { id: 'prod_add', name: '積の法則なのに足し算症候群', tip: '各桁の候補数を組み合わせるときは足し算ではなく掛け算（積の法則）だムスビ！' };
        }
        if (q.label === 'オ' || q.label === 'カ') {
            return { id: 'cd_trap', name: 'チェックディジット重み盲点症候群', tip: '単純合計は逆入力に弱い！奇数桁×3の重み差2×差5=10の例外までセットで覚えよう！' };
        }
        return { id: 'seg_slip', name: '7セグ配線うっかり見落とし症候群', tip: '表の本来の点灯リストと誤表示リストの差分1文字を落ち着いて見比べよう！' };
    },
    redPenCases: [
        {
            id: 's_rp1', tab: '答案1：おにぎり職人', student: '🍙 おにぎり職人の模試答案',
            intro: '7本LEDの点灯パターン総数についての答案だムスビ。<strong>勘違い箇所をタップ</strong>！',
            segments: [
                { text: '7セグメントLEDには7本の独立したLEDが入っているムスビ。', isWrong: false },
                { text: '1本につきON/OFFの2通りなので全部で 7 × 2 = 14通りあるムスビ！', isWrong: true },
                { text: 'すべてのLEDが消灯している状態も1通りとして数えるムスビ。', isWrong: false }
            ],
            tsukkomiPrompt: '🎯 そこが間違い！正しくツッコんで論破せよ！',
            tsukkomiOpts: ['2⁷ = 128通りだよ！', '7² = 49通りだよ！', '7 + 2 = 9通りだよ！'],
            tsukkomiAns: 0,
            diag: { id: 'led_count', name: '2のn乗うっかり掛け算症候群', tip: '7本なら 2×2×2×2×2×2×2 = 2⁷ = 128通りだよ！' },
            exp: '独立した7本それぞれが2通りなので、掛け算7回の <strong>2⁷ = 128通り</strong> です！'
        },
        {
            id: 's_rp2', tab: '答案2：柴犬番長', student: '🐕 柴犬番長のエラーコード答案',
            intro: '1桁目8種類・2桁目10種類のコード総数を求めた答案だワン。<strong>ミス箇所をタップ</strong>！',
            segments: [
                { text: '1桁目には大文字8種類、2桁目には数字10種類を割り当てるワン。', isWrong: false },
                { text: '作れるコード総数は 8 + 10 = 18通りになるワン！', isWrong: true },
                { text: 'コード数を増やしたいときはLED部品の桁数を増やすワン。', isWrong: false }
            ],
            tsukkomiPrompt: '🎯 ナイス発見！正しい法則でツッコもう！',
            tsukkomiOpts: ['積の法則で 80通りだよ！', '和の法則で 18通りだよ！', '差の法則で 2通りだよ！'],
            tsukkomiAns: 0,
            diag: { id: 'prod_add', name: '積の法則なのに足し算症候群', tip: '桁の組み合わせ総数は「積の法則」で掛け算（8×10=80）！' },
            exp: '1桁目8通りそれぞれに2桁目が10通り付くので、積の法則で <code>8 × 10 = 80通り</code> です！'
        },
        {
            id: 's_rp3', tab: '答案3：ボクバナナ', student: '🍌 ボクバナナの検品C答案',
            intro: 'チェックディジット（方法A：単純合計）の特徴についての答案バナナ。<strong>勘違い箇所をタップ</strong>！',
            segments: [
                { text: '1桁だけの打ち間違いなら単純合計でも確実に検出できるバナナ。', isWrong: false },
                { text: 'さらに隣り合う2桁を逆に入力したミスも単純合計で100%防げるバナナ！', isWrong: true },
                { text: '奇数桁を3倍する重み付き方式なら逆入力を検出できることがあるバナナ。', isWrong: false }
            ],
            tsukkomiPrompt: '🎯 そこが定番ひっかけ！ズバッとツッコもう！',
            tsukkomiOpts: ['合計が同じなので防げないよ！', '桁数が減るので絶対に防げるよ！', '余りが必ず0になり防げるよ！'],
            tsukkomiAns: 0,
            diag: { id: 'cd_trap', name: 'チェックディジット重み盲点症候群', tip: '足し算は順番を変えても同じ合計になるため単純合計では逆入力を検出不可！' },
            exp: '例：<code>2+4 = 4+2 = 6</code> で合計が変わらないため、単純合計（方法A）では <strong>防げません</strong>！'
        }
    ],
    generateSpeedQ: () => {
        const pick = (opts, ansVal) => {
            const arr = [...opts].sort(() => Math.random() - 0.5);
            return { opts: arr, ans: arr.indexOf(ansVal) };
        };
        const t = Math.floor(Math.random() * 4);
        if (t === 0) {
            const n = [4, 5, 6, 7, 8][Math.floor(Math.random() * 5)];
            const ans = `${Math.pow(2, n)}通り`;
            const opts = Array.from(new Set([ans, `${Math.pow(2, n) - 1}通り`, `${n * 2}通り`, `${Math.pow(2, n - 1)}通り`]));
            return { tag: 'LED総数', text: `${n}本のLED（消灯込み）で表せる点灯パターン総数は？`, ...pick(opts, ans) };
        }
        if (t === 1) {
            const a = [4, 5, 6, 8][Math.floor(Math.random() * 4)];
            const b = [5, 10][Math.floor(Math.random() * 2)];
            const ans = `${a * b}通り`;
            const opts = [ans, `${a + b}通り`, `${a * b * 2}通り`, `${Math.max(2, a * b - 10)}通り`];
            return { tag: '積の法則', text: `1桁目が ${a}種類、2桁目が ${b}種類 のコード総数は？`, ...pick(opts, ans) };
        }
        if (t === 2) {
            const d1 = Math.floor(Math.random() * 9) + 1;
            const d2 = Math.floor(Math.random() * 9) + 1;
            const d3 = Math.floor(Math.random() * 9) + 1;
            const rem = String((d1 + d2 + d3) % 10);
            const set = new Set([rem]);
            while (set.size < 4) set.add(String(Math.floor(Math.random() * 10)));
            return { tag: '方法A検品', text: `番号「${d1}, ${d2}, ${d3}」の単純合計を10で割った余りは？`, ...pick(Array.from(set), rem) };
        }
        const qs = [
            { text: '0〜9の10種類の数字を数値として表す最小ビット数は？', ans: '4bit', opts: ['3bit', '4bit', '7bit', '8bit'] },
            { text: '方法B(奇数桁×3)で隣桁入替がすり抜ける2桁の差は？', ans: '差が5', opts: ['差が1', '差が3', '差が5', '差が9'] },
            { text: '「8」から中央の横棒gが断線するとどの数字に見える？', ans: '0', opts: ['0', '3', '6', '9'] }
        ];
        const q = qs[Math.floor(Math.random() * qs.length)];
        return { tag: '2025共テ', text: q.text, ...pick(q.opts, q.ans) };
    },
    projectorQuestions: [
        { badge: 'LIVE Q1 // 2025共テ本試 問2', q: '7セグメントLED（消灯込み）で表せる点灯パターンは全部で何通り？', choices: ['① 14通り', '② 49通り', '③ 127通り', '④ 128通り'], ans: 3, exp: '1本2通りを7回掛けて 2⁷ = 128通り！全消灯も1通りに含めるのがポイント！' },
        { badge: 'LIVE Q2 // 積の法則', q: '1桁目が大文字8種、2桁目が小文字5種、3桁目が数字10種のコード総数は？', choices: ['① 23通り', '② 400通り', '③ 800通り', '④ 4,000通り'], ans: 1, exp: '積の法則で 8 × 5 × 10 = 400通り！足し算して23にする罠に注意！' },
        { badge: 'LIVE Q3 // 7bit vs 4bit', q: '0〜9の数字を数値データとして保存するだけなら最小何ビット必要？', choices: ['① 3ビット', '② 4ビット', '③ 7ビット', '④ 10ビット'], ans: 1, exp: '2³=8は不足、2⁴=16で10種類すべて収まるので最小4ビット！' },
        { badge: 'LIVE Q4 // 断線故障推理', q: '数字「9」(a,b,c,d,f,g)が「5」(a,c,d,f,g)に見えた！断線しているLEDは？', choices: ['① a（上）', '② b（右上）', '③ c（右下）', '④ g（中央）'], ans: 1, exp: '「9」から右上の縦棒 b が消えると「5」になります！' },
        { badge: 'LIVE Q5 // チェックディジット', q: '重み付きチェックディジット（奇数桁×3）でも隣桁の逆入力がすり抜けるのは？', choices: ['① 差が1のペア', '② 差が3のペア', '③ 差が5のペア', '④ 差が7のペア'], ans: 2, exp: '重みの差(3−1=2) × 差5 = 10 となり10の倍数で余りが変わらないため！' }
    ]
});

window.segSuite = segSuite;

// ============================================================================
// 10. 起動初期化
// ============================================================================
window.addEventListener('DOMContentLoaded', () => {
    sound.syncButtons();
    mountSt1Orders();
    mountSt3Orders();
    renderStage1();
    segSuite.syncVisuals();
    updateTesterHud('STANDBY // SEG-V7', '🐱 SEG-V7 起動完了！ボタン[A/B/C]で共テ公式を即チェックできるニャ！', '5.0V · OK');
});
