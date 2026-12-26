// マイカレ 本体
//
// もくじ（「===== 名前」で検索すると、その場所へ飛べる）
//   ・祝日
//   ・アプリ本体
//   ・どこでも使う道具
//   ・予定の通知
//   ・画面上の時計
//   ・画面の下のバーと、スワイプで開く目次
//   ・カレンダー
//   ・授業・年収・バックアップの共通ヘルパー
//   ・毎日やることリスト
//   ・今日の画面
//   ・時間割
//   ・給料・年収の壁
//   ・実際の出勤・退勤
//   ・締め日・支給日
//   ・収入の明細
//   ・バイト以外の収入
//   ・準備・買い物メモ
//   ・リンク集
//   ・目次ページのレイアウト
//   ・設定
//   ・勤務先・シフト
//   ・シフト希望表
//   ・表示の切り替え
//   ・シフト登録
//   ・時給の履歴・土日祝の時給
//   ・給料の集計
//   ・学期・休み・休講
//   ・長期休暇
//   ・単位・卒業要件
//   ・長期休暇・大事な予定のカウントダウン
//   ・授業の一覧から選ぶ
//   ・時間割の共有
//   ・カレンダーで日付を押したときの画面
//   ・「今日」に出すものの編集
//   ・バックアップをファイルで保存・復元
//   ・使う人のタイプ・メニュー
//   ・移動・通学
//   ・時間割を写真から入力
//   ・閲覧・書き出し
//   ・年収の壁チェック
//   ・着せ替え

// ===== 祝日（祝日法のルールから計算・オフラインで動く） =====
(function () {
  'use strict';
  // 祝日法のルールから計算（2020〜2099年）。通信不要なのでオフラインでも動く
  var cache = {};
  function pad(n) {
    return (n < 10 ? '0' : '') + n;
  }
  function key(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function holidaysOf(y) {
    if (cache[y]) return cache[y];
    var base = {};
    if (y < 2020 || y > 2099) return (cache[y] = base);
    function add(m, d, name) {
      base[y + '-' + pad(m) + '-' + pad(d)] = name;
    }
    function monday(m, nth) {
      // 第nth月曜日
      var first = new Date(y, m - 1, 1).getDay();
      return 1 + ((8 - first) % 7) + (nth - 1) * 7;
    }
    function equinox(c) {
      return Math.floor(c + 0.242194 * (y - 1980)) - Math.floor((y - 1980) / 4);
    }

    add(1, 1, '元日');
    add(1, monday(1, 2), '成人の日');
    add(2, 11, '建国記念の日');
    add(2, 23, '天皇誕生日');
    add(3, equinox(20.8431), '春分の日');
    add(4, 29, '昭和の日');
    add(5, 3, '憲法記念日');
    add(5, 4, 'みどりの日');
    add(5, 5, 'こどもの日');
    if (y === 2020) {
      add(7, 23, '海の日');
      add(7, 24, 'スポーツの日');
      add(8, 10, '山の日');
    } else if (y === 2021) {
      add(7, 22, '海の日');
      add(7, 23, 'スポーツの日');
      add(8, 8, '山の日');
    } else {
      add(7, monday(7, 3), '海の日');
      add(8, 11, '山の日');
      add(10, monday(10, 2), 'スポーツの日');
    }
    add(9, monday(9, 3), '敬老の日');
    add(9, equinox(23.2488), '秋分の日');
    add(11, 3, '文化の日');
    add(11, 23, '勤労感謝の日');

    // 法改正などで変わった年は、ここに add(月, 日, '名前'); を足す

    var all = Object.assign({}, base);
    Object.keys(base).forEach(function (k) {
      var p = k.split('-'),
        m = p[1] - 1,
        d = +p[2];
      // 日曜と重なった祝日 → 次の「祝日でない日」が振替休日
      if (new Date(y, m, d).getDay() === 0) {
        var n = 1;
        while (base[key(new Date(y, m, d + n))]) n++;
        all[key(new Date(y, m, d + n))] = '振替休日';
      }
    });
    Object.keys(base).forEach(function (k) {
      var p = k.split('-'),
        m = p[1] - 1,
        d = +p[2];
      // 祝日に挟まれた平日 → 国民の休日
      var mid = key(new Date(y, m, d + 1));
      if (!all[mid] && base[key(new Date(y, m, d + 2))]) all[mid] = '国民の休日';
    });
    return (cache[y] = all);
  }
  function holidayName(dateStr) {
    return holidaysOf(+String(dateStr).slice(0, 4))[dateStr] || '';
  }
  window.mykaleHoliday = holidayName;
})();

// ===== アプリ本体 =====
// Register Service Worker for offline PWA support (only on https/localhost)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

(() => {
  // ===== どこでも使う道具 =====
  const STORAGE_KEY = 'mycale_dokkyo_v2';
  const gid = (id) => document.getElementById(id);
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const DOWN = ['日', '月', '火', '水', '木', '金', '土'];
  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

  // 「もっと色を選ぶ」で出る色（標準の12色とあわせて48色）
  const MORE_COLORS = [
    ['さくら', '#fbcfe8'],
    ['コーラル', '#fecaca'],
    ['ピーチ', '#fed7aa'],
    ['クリーム', '#fde68a'],
    ['レモン', '#fef08a'],
    ['ライム', '#d9f99d'],
    ['ミント', '#bbf7d0'],
    ['アクア', '#a5f3fc'],
    ['そら', '#bae6fd'],
    ['あじさい', '#c7d2fe'],
    ['ラベンダー', '#ddd6fe'],
    ['ライラック', '#f5d0fe'],
    ['サーモン', '#fb7185'],
    ['あんず', '#fb923c'],
    ['ひまわり', '#fbbf24'],
    ['わかば', '#a3e635'],
    ['クローバー', '#4ade80'],
    ['ひすい', '#34d399'],
    ['ターコイズ', '#2dd4bf'],
    ['スカイ', '#38bdf8'],
    ['つゆくさ', '#60a5fa'],
    ['すみれ', '#a78bfa'],
    ['オーキッド', '#e879f9'],
    ['つつじ', '#f472b6'],
    ['ワイン', '#9f1239'],
    ['れんが', '#b45309'],
    ['オリーブ', '#4d7c0f'],
    ['もり', '#15803d'],
    ['ふかみどり', '#0f766e'],
    ['うみ', '#0369a1'],
    ['ネイビー', '#1e3a8a'],
    ['なす', '#5b21b6'],
    ['ぶどう', '#86198f'],
    ['ココア', '#78350f'],
    ['グレージュ', '#a8a29e'],
    ['すみ', '#334155'],
  ].map(([n, h]) => ({ name: n, short: n, hex: h }));
  const rgbOf = (h) => {
    const m = /^#?([0-9a-f]{6})/i.exec(h || '') || [0, '3b82f6'],
      v = parseInt(m[1], 16);
    return [v >> 16, (v >> 8) & 255, v & 255];
  };
  const lumOf = (h) => {
    const [a, b, c] = rgbOf(h).map((x) => {
      x /= 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * a + 0.7152 * b + 0.0722 * c;
  };
  const inkOn = (h) => (lumOf(h) > 0.5 ? '#1f2937' : '#fff'); // 淡い色の上は濃い文字にする
  const tintA = (h) => (lumOf(h) > 0.5 ? 0.6 : 0.24); // 時間割の色の濃さ
  const tint = (h) => `--c:${rgbOf(h).join(',')};--a:${tintA(h)}`;
  const tintHex = (h) =>
    '#' +
    rgbOf(h)
      .map((x) =>
        Math.round(255 - (255 - x) * tintA(h))
          .toString(16)
          .padStart(2, '0')
      )
      .join(''); // 書き出し用（白い紙の上）
  let moreC = false;
  // 色の選択欄。標準の12色のあとに、かくれた36色を付ける
  function colorDots(sel, attr, o = {}) {
    const q = String(sel || '').toLowerCase(),
      base = o.base || COLORS,
      ex = MORE_COLORS.filter((c) => !o.deep || lumOf(c.hex) < 0.52),
      dot = (c, x) =>
        `<button type="button" class="color-dot ${x ? 'cx' : ''} ${o.soft ? 'soft' : ''} ${c.hex.toLowerCase() === q ? 'selected' : ''}" ${attr}="${c.hex}" style="${o.soft ? tint(c.hex) : `background:${c.hex}`}" title="${c.name}" aria-label="${c.name}"></button>`;
    return {
      html: base.map((c) => dot(c)).join('') + ex.map((c) => dot(c, 1)).join(''),
      open: moreC || ex.some((c) => c.hex === q),
      n: base.length + ex.length,
    };
  }
  const moreBtn = (d) =>
    `<button type="button" class="sm-link" data-morec="${d.n}">${d.open ? '色を少なくする' : `🎨 もっと色を選ぶ（全${d.n}色）`}</button>`;
  const colorGrid = (id, sel, attr, o) => {
    const d = colorDots(sel, attr, o);
    return `<div class="color-grid ${d.open ? 'more' : ''}" id="${id}">${d.html}</div>${moreBtn(d)}`;
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-morec]');
    if (!b) return;
    const on = b.previousElementSibling.classList.toggle('more');
    moreC = on;
    b.textContent = on ? '色を少なくする' : `🎨 もっと色を選ぶ（全${b.dataset.morec}色）`;
  });

  const COLORS = [
    { name: 'レッド(バイト)', short: 'レッド', hex: '#ef4444' },
    { name: 'パープル(部活)', short: 'パープル', hex: '#8b5cf6' },
    { name: 'オレンジ(提出期限)', short: 'オレンジ', hex: '#f97316' },
    { name: 'グリーン(勉強)', short: 'グリーン', hex: '#10b981' },
    { name: 'ブルー(遊び)', short: 'ブルー', hex: '#3b82f6' },
    { name: 'ピンク', short: 'ピンク', hex: '#ec4899' },
    { name: 'イエロー', short: 'イエロー', hex: '#eab308' },
    { name: 'ティール', short: 'ティール', hex: '#14b8a6' },
    { name: 'インディゴ', short: 'インディゴ', hex: '#6366f1' },
    { name: 'シアン', short: 'シアン', hex: '#06b6d4' },
    { name: 'ローズ', short: 'ローズ', hex: '#f43f5e' },
    { name: 'スレート', short: 'スレート', hex: '#64748b' },
  ];

  const DEFAULT_PERIOD_TIMES = {
    1: '09:00〜',
    2: '10:50〜',
    3: '13:20〜',
    4: '15:10〜',
    5: '17:00〜',
    6: '18:50〜',
  };

  const WALL_DATA_CHECKED = '2026-12-20';
  function wallDefsForYear(year) {
    const y = Number(year);
    if (y < 2025 || y > 2027) return null; // 未確認の年
    const n = y >= 2026; // 2026・2027年分は同一制度
    const d = [
      {
        id: 'res',
        amount: n ? 1190000 : 1100000,
        basis: 'tax',
        desc: '住民税が非課税になる目安（自治体で差あり）',
      },
      { id: 'w130', amount: 1300000, basis: 'si', desc: '社会保険の扶養上限（交通費含む）' },
      { id: 'dep', amount: n ? 1360000 : 1230000, basis: 'tax', desc: '親の扶養控除の上限（19〜22歳以外）' },
      { id: 'w150', amount: 1500000, basis: 'si', desc: '19〜22歳の社会保険の扶養上限（交通費含む）' },
      {
        id: 'spc',
        amount: n ? 1590000 : 1500000,
        basis: 'tax',
        desc: '19〜22歳：親の控除63万円が満額の上限',
      },
      { id: 'work', amount: n ? 1630000 : 1500000, basis: 'tax', desc: '勤労学生控除を使える上限' },
      { id: 'tax', amount: n ? 1780000 : 1600000, basis: 'tax', desc: '本人の所得税がかかり始める年収' },
      {
        id: 'spcEnd',
        amount: n ? 1970000 : 1880000,
        basis: 'tax',
        desc: '19〜22歳：親の控除がゼロになる年収',
      },
    ];
    if (n)
      d.push({
        id: 'spouse',
        amount: 1690000,
        basis: 'tax',
        desc: '配偶者特別控除が満額の上限（配偶者向け）',
      });
    const tagMap = { w130: '社保', w150: '社保', spc: '親控除', work: '勤労学生' };
    return d.map((w) => {
      const tag = tagMap[w.id];
      return { ...w, label: `${w.amount / 10000}万円の壁${tag ? `（${tag}）` : ''}` };
    });
  }
  const WALL_PRESETS = {
    student1922: ['res', 'w150', 'spc', 'tax', 'spcEnd'],
    general: ['res', 'w130', 'dep', 'tax'],
    workingStudent: ['res', 'w150', 'work', 'tax'],
    none: ['res', 'tax'],
  };
  // 社会保険の扶養の上限。19〜22歳（150万円の壁を選んでいる人）は150万円、それ以外は130万円
  function siLimit() {
    const s = state.settings,
      w = s.selectedWalls || [],
      young =
        w.includes('w150') !== w.includes('w130')
          ? w.includes('w150')
          : ['student1922', 'workingStudent'].includes(s.wallPreset);
    return young ? 1500000 : 1300000;
  }
  const OLD_WALL_IDS = {
    w119: 'res',
    w130: 'w130',
    w136: 'dep',
    w150: 'w150',
    w159: 'spc',
    w163: 'work',
    w178: 'tax',
    w197: 'spcEnd',
  };
  const migrateWalls = (ids) => [
    ...new Set((ids || []).map((i) => OLD_WALL_IDS[i] || i).filter((i) => i !== 'w103')),
  ];

  const ATT_TYPES = {
    present: { label: '出席（○）', mark: '○', cls: 'att-present' },
    absent: { label: '欠席（✕）', mark: '✕', cls: 'att-absent' },
    late: { label: '遅刻（L）', mark: 'L', cls: 'att-late' },
    cancel: { label: '休講（休）', mark: '休', cls: 'att-cancel' },
    other_p: { label: 'その他（出席扱い）（◎）', mark: '◎', cls: 'att-other-p' },
    other_a: { label: 'その他（欠席扱い）（△）', mark: '△', cls: 'att-other-a' },
    exclude: { label: 'その他（算出除外）（除）', mark: '除', cls: 'att-exclude' },
  };

  function todayStr() {
    return fmtDate(new Date());
  }
  const isShown = (k) => !(state.settings.hidden && state.settings.hidden[k]); // 表示の切り替え
  const isHoliday = (ds) => !!(window.mykaleHoliday && window.mykaleHoliday(ds)); // 祝日なら true
  function fmtDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  function uid() {
    return 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }
  function esc(str) {
    return String(str ?? '').replace(
      /[&<>"']/g,
      (s) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        })[s]
    );
  }
  function yen(n) {
    return '¥' + Math.round(n || 0).toLocaleString('ja-JP');
  }
  function isValidUrl(url) {
    return /^https?:\/\/.+/i.test(String(url || '').trim());
  }

  async function hashPasscode(pin, forceFb = false) {
    const salt = 'mycale_salt_v2_';
    const text = salt + pin;
    if (!forceFb && window.crypto && crypto.subtle) {
      const buf = new TextEncoder().encode(text);
      const digest = await crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    let h = 5381;
    for (let i = 0; i < text.length; i++) {
      h = (h << 5) + h + text.charCodeAt(i);
      h = h & h;
    }
    return 'fb_' + Math.abs(h).toString(16);
  }

  function defaultState() {
    return {
      settings: {
        themeColor: '#3b82f6',
        reminderDays: 3,
        passcodeHash: '',
        showSat: false,
        show6th: false,
        periodTimes: { ...DEFAULT_PERIOD_TIMES },
        wallPreset: 'student1922',
        selectedWalls: [...WALL_PRESETS.student1922],
      },
      events: [],
      timetable: {},
      jobs: [],
      manualIncomes: [],
      otherIncomes: [],
      shopping: [],
      links: [],
      customPages: [],
      routines: [],
      routineLog: {},
    };
  }

  const FIRST_RUN = (() => {
    try {
      return !localStorage.getItem(STORAGE_KEY) && !localStorage.getItem('mycale_dokkyo_v1');
    } catch (e) {
      return false;
    }
  })();
  const BROKEN_KEY = 'mycale_broken'; // 読みこめなかったデータの控え
  let loadBroken = false;
  let state = loadState();
  function ttKey() {
    return state.settings.ttYear + '-' + state.settings.ttTerm;
  }
  // 保存データ・バックアップを、今のアプリで使える形にそろえる（足りない項目はうめ、読めない項目は除く）
  function normalizeState(src) {
    const base = defaultState(),
      ps = isObj(src.settings) ? src.settings : {},
      st = { ...base, ...src };
    Object.keys(base).forEach((k) => {
      if (Array.isArray(base[k]) ? !Array.isArray(st[k]) : !isObj(st[k])) st[k] = base[k];
      else if (Array.isArray(base[k])) st[k] = st[k].filter(isObj);
    });
    st.events = st.events
      .filter((e) => /^\d{4}-\d\d-\d\d$/.test(e.date))
      .map((e) => ({ ...e, id: e.id || uid(), title: String(e.title ?? '') }));
    st.jobs = st.jobs.map((j) => ({ ...j, breakRule: j.breakRule || 'legal' }));
    st.settings = {
      ...base.settings,
      ...ps,
      selectedWalls: Array.isArray(ps.selectedWalls)
        ? migrateWalls(ps.selectedWalls)
        : base.settings.selectedWalls,
      periodTimes: { ...DEFAULT_PERIOD_TIMES, ...(isObj(ps.periodTimes) ? ps.periodTimes : {}) },
    };
    delete st.settings.passcode; // 昔の版が、暗号化せずに持っていたパスコード

    // 時間割（学年・学期ごと）
    const mo = new Date().getMonth() + 1,
      s = st.settings;
    s.ttYear = Number(s.ttYear) || 2;
    s.ttTerm = s.ttTerm || (mo >= 4 && mo <= 9 ? 'spring' : 'autumn');
    const k = s.ttYear + '-' + s.ttTerm;
    if (!isObj(st.ttSets)) st.ttSets = {};
    if (!Object.keys(st.ttSets).length) st.ttSets[k] = st.timetable;
    if (!isObj(st.ttSets[k])) st.ttSets[k] = {};
    st.timetable = st.ttSets[k];

    // 移動・通学のページは必ず1つ置く
    let cm =
      st.customPages.find((c) => c.fixed && c.layout === 'commute') ||
      st.customPages.find((c) => c.layout === 'commute');
    if (!cm) {
      cm = { id: uid(), name: '移動・通学', layout: 'commute', items: [] };
      st.customPages.unshift(cm);
    }
    cm.fixed = true;
    return st;
  }
  function loadState() {
    let raw = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('mycale_dokkyo_v1');
      if (raw) {
        const d = JSON.parse(raw);
        if (!isObj(d)) throw new Error('broken');
        return normalizeState(d);
      }
    } catch (e) {
      console.error(e);
      // 読めなかったデータは、上書きで消えないように別の場所へ残しておく
      if (raw)
        try {
          localStorage.setItem(BROKEN_KEY, raw);
          loadBroken = true;
        } catch {}
    }
    return normalizeState({});
  }
  function saveState() {
    try {
      state.ttSets = state.ttSets || {};
      state.ttSets[ttKey()] = state.timetable;
      const json = JSON.stringify(state);
      try {
        localStorage.setItem(STORAGE_KEY, json);
      } catch {
        // 容量が足りないときは、「復元の取り消し」用の控えを消してもう一度だけ試す
        localStorage.removeItem('mycale_prerestore');
        localStorage.setItem(STORAGE_KEY, json);
      }
      npLater();
    } catch (e) {
      console.error(e);
      alert('保存に失敗しました。ストレージ容量を確認し、設定からバックアップを取ってください。');
    }
  }

  // ===== 予定の通知（決めた時刻に、明日・今日の予定をまとめて知らせる） =====
  // 予定を保存するたびに、「いつ・何を出すか」を暗号化して自分の通知サーバー（Cloudflare）へ自動で送っておく。
  // その時刻にサーバーが通知を送り、sw.js が元の文にもどして表示する。鍵はこの端末の中だけにある。
  const NP_KEY = 'mycale_push';
  let np = {};
  try {
    np = JSON.parse(localStorage.getItem(NP_KEY)) || {};
  } catch {}
  const npSave = () => {
    try {
      localStorage.setItem(NP_KEY, JSON.stringify(np));
    } catch {}
  };
  const npB64 = (buf) => {
    let t = '';
    new Uint8Array(buf).forEach((x) => (t += String.fromCharCode(x)));
    return btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  const npCan = () =>
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!window.indexedDB;
  // 暗号の鍵（sw.js からも読めるよう IndexedDB に置く）
  function npCryptKey() {
    return new Promise((ok, ng) => {
      const q = indexedDB.open('mycale-push', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('k');
      q.onerror = () => ng(q.error);
      q.onsuccess = () => {
        const db = q.result,
          g = db.transaction('k').objectStore('k').get('aes');
        g.onerror = () => ng(g.error);
        g.onsuccess = async () => {
          if (g.result) {
            db.close();
            ok(g.result);
            return;
          }
          try {
            const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
                'encrypt',
                'decrypt',
              ]),
              t = db.transaction('k', 'readwrite');
            t.objectStore('k').put(k, 'aes');
            t.oncomplete = () => {
              db.close();
              ok(k);
            };
            t.onerror = () => ng(t.error);
          } catch (e) {
            ng(e);
          }
        };
      };
    });
  }
  async function npEnc(k, o) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    return {
      iv: npB64(iv),
      c: npB64(
        await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify(o)))
      ),
    };
  }
  // 通知する時刻。day: 1＝前の日に「明日の予定」、0＝当日に「今日の予定」
  const NP_MAX = 5;
  const npSlots = () => {
    if (!Array.isArray(np.slots) || !np.slots.length) np.slots = [{ day: 1, t: '20:00' }];
    return np.slots;
  };
  const npSlotText = (x) => `${x.day ? '前の日' : '当日'}の${x.t}`;
  // その日の通知文。予定がなければ null
  function npMsg(d, day) {
    const L = getEventsForDate(d)
      .filter((x) => !x.ev.done)
      .map((x) => {
        const e = x.ev,
          t = e.startTime ? e.startTime + (e.endTime ? '〜' + e.endTime : '') : '終日';
        return `${t} ${x.isTarget ? '🎯' : ''}${[...String(e.title || '予定')].slice(0, 30).join('')}`;
      });
    if (!L.length) return null;
    return {
      t: `${day ? '明日' : '今日'}の予定 ${L.length}件（${Number(d.slice(5, 7))}/${Number(d.slice(8))} ${DOWN[new Date(d + 'T00:00:00').getDay()]}）`,
      b: L.slice(0, 8).join('\n') + (L.length > 8 ? `\nほか${L.length - 8}件` : ''),
      g: day ? 'tomorrow' : 'today',
    };
  }
  // これから出す通知の一覧（180日先まで、近い順に400件まで）
  function npItems() {
    const now = Date.now(),
      from = todayStr(),
      a = new Date(),
      to = fmtDate(new Date(a.getFullYear(), a.getMonth(), a.getDate() + 180)),
      days = new Set(),
      out = {};
    state.events.forEach((e) => {
      if (e.done) return;
      [e.date, e.targetDate].forEach((d) => d && d >= from && d <= to && days.add(d));
    });
    days.forEach((d) =>
      npSlots().forEach((x) => {
        const [y, m, dd] = d.split('-').map(Number),
          [h, mi] = x.t.split(':').map(Number),
          at = new Date(y, m - 1, dd - x.day, h, mi).getTime(),
          msg = at > now && npMsg(d, x.day);
        if (msg) out[`${at}-${x.day}`] = { k: `${at}-${x.day}`, at, msg };
      })
    );
    return Object.values(out)
      .sort((p, q) => p.at - q.at)
      .slice(0, 400);
  }
  async function npPost(path, body, keep) {
    const s = JSON.stringify(body),
      r = await fetch(np.url + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: s,
        keepalive: !!keep && s.length < 60000,
      });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
    return j;
  }
  async function npSub() {
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, ng) => setTimeout(() => ng(new Error('アプリの準備が終わっていません')), 10000)),
    ]);
    let s = await reg.pushManager.getSubscription();
    if (s && np.sk !== np.key) {
      await s.unsubscribe();
      s = null;
    }
    if (!s) {
      const k = np.key.replace(/-/g, '+').replace(/_/g, '/');
      s = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: Uint8Array.from(atob(k), (c) => c.charCodeAt(0)),
      });
      np.sk = np.key;
      npSave();
    }
    return s.toJSON();
  }
  let npT = 0,
    npQ = Promise.resolve();
  // 変わったときと、1日1回だけ送る
  function npSync(force, keep) {
    const run = async () => {
      if (!np.on) return;
      const plain = npItems(),
        sig = JSON.stringify(plain);
      if (!force && !np.err && np.sig === sig && np.day === todayStr()) return;
      try {
        if (Notification.permission !== 'granted') throw new Error('permission');
        const sub = await npSub(),
          k = await npCryptKey(),
          items = [];
        for (const x of plain) items.push({ k: x.k, at: x.at, ...(await npEnc(k, x.msg)) });
        const res = await npPost('/sync', { id: np.id, sub, items }, keep);
        if (res.v !== 2) throw new Error('old server');
        Object.assign(np, {
          sig,
          day: todayStr(),
          at: Date.now(),
          n: items.length,
          next: plain.length ? plain[0].at : 0,
          err: '',
        });
      } catch (e) {
        np.err = String((e && e.message) || e);
      }
      npSave();
    };
    return (npQ = npQ.then(run, run));
  }
  function npLater() {
    if (!np.on) return;
    clearTimeout(npT);
    npT = setTimeout(() => npSync(), 1500);
  }
  document.addEventListener('visibilitychange', () => {
    clearTimeout(npT);
    if (np.on) npSync(false, document.hidden);
  });
  window.addEventListener('online', npLater);
  const npErrText = () =>
    np.err === 'permission'
      ? 'iPhoneの「設定」→「通知」→「マイカレ」で、通知を許可してください。'
      : np.err === 'old server'
        ? '通知サーバーが古い版です。GitHubの worker.js と wrangler.toml を新しいものに上書きしてください。'
        : navigator.onLine === false
          ? '電波がないため、最新の予定をまだ送れていません。つながると自動で送り直します。'
          : '通知サーバーに最新の予定を送れていません。アプリを開いたときに自動で送り直します。続くときは「🔔 通知」から設定し直してください。';
  function openNotify(msg) {
    const at = np.at ? new Date(np.at) : null,
      note = msg ? `<div class="hm-bk warn" role="status">${esc(msg)}</div>` : '',
      ics =
        '<button type="button" class="sm-link" id="npIcs">iPhoneのカレンダーに手動で送る（前の方法）</button>';
    let h;
    if (!npCan())
      h = `<p class="te-p">この開き方では通知を使えません。iPhoneでは、Safariの共有ボタンから「ホーム画面に追加」したマイカレを開いてください（iOS 16.4以上）。</p>${ics}`;
    else if (!np.on)
      h = `<p class="te-p" style="margin:0 0 10px">決めた時刻に、予定をまとめて通知します（はじめは、前の日の20時）。時刻はあとから変えたり増やしたりできます。最初に1回だけ設定すれば、あとはカレンダーに書くだけで届きます。</p>
        <div class="form-group"><label class="form-label" for="npUrl">通知サーバーのURL</label><input id="npUrl" class="form-control" type="url" inputmode="url" autocapitalize="off" autocorrect="off" placeholder="https://mycale-push.〇〇.workers.dev" value="${esc(np.url || '')}"></div>
        <button type="button" class="btn btn-primary btn-block" id="npOn">通知をオンにする</button>
        <p class="te-p" style="margin:10px 0">予定は、この端末の中で暗号化してから送ります。サーバーで分かるのは「いつ通知するか」だけです。</p>${ics}`;
    else {
      const p2 = (n) => String(n).padStart(2, '0'),
        when = (ms) => {
          const d = new Date(ms);
          return `${mdw(fmtDate(d))}${p2(d.getHours())}:${p2(d.getMinutes())}`;
        };
      h = `<div class="hm-bk ${np.err ? 'warn' : 'ok'}">${np.err ? '⚠️ ' + esc(npErrText()) : `✅ 通知はオンです${np.next > Date.now() ? `<br>次の通知：${when(np.next)}` : ''}`}</div>
        <span class="form-label">通知する時刻</span>
        ${npSlots()
          .map(
            (x, i) =>
              `<div class="np-s"><select class="form-control" data-np-day="${i}" aria-label="知らせる内容"><option value="1" ${x.day ? 'selected' : ''}>前の日（明日の予定）</option><option value="0" ${x.day ? '' : 'selected'}>当日（今日の予定）</option></select><input type="time" class="form-control" data-np-t="${i}" value="${x.t}" aria-label="時刻"><button type="button" class="jv-x" data-np-del="${i}" aria-label="この時刻を消す" ${npSlots().length > 1 ? '' : 'disabled'}>✕</button></div>`
          )
          .join('')}
        ${npSlots().length < NP_MAX ? '<button type="button" class="sm-link" id="npAdd">＋ 時刻を追加</button>' : ''}
        <p class="te-p" style="margin:6px 0 10px">時刻や予定を変えると、自動で反映されます。予定がない日は通知しません。${at ? `<br>最後に反映：${when(np.at)}` : ''}</p>
        <button type="button" class="btn btn-primary btn-block" id="npTest">今すぐテスト通知を送る</button>
        <button type="button" class="btn btn-secondary btn-block" id="npOff" style="margin:8px 0">通知をオフにする</button>`;
    }
    openModal('🔔 予定の通知', note + h);
    // 時刻の変更。画面を書き直してから、サーバーへ反映する
    const slotChanged = async (redraw) => {
      npSave();
      if (redraw) openNotify();
      await npSync();
      if (gid('npTest') && !(document.activeElement && document.activeElement.dataset.npT)) openNotify();
    };
    modalBody.querySelectorAll('[data-np-day]').forEach((x) =>
      x.addEventListener('change', () => {
        np.slots[x.dataset.npDay].day = Number(x.value);
        slotChanged();
      })
    );
    modalBody.querySelectorAll('[data-np-t]').forEach((x) => {
      x.addEventListener('change', () => {
        if (!/^\d\d:\d\d$/.test(x.value)) return;
        np.slots[x.dataset.npT].t = x.value;
        npSave();
        npLater(); // 選んでいる途中の時刻は送らず、落ち着いてから反映する
      });
      x.addEventListener('blur', () => {
        if (!x.value) x.value = np.slots[x.dataset.npT].t;
        slotChanged();
      });
    });
    modalBody.querySelectorAll('[data-np-del]').forEach((x) =>
      x.addEventListener('click', () => {
        np.slots.splice(Number(x.dataset.npDel), 1);
        slotChanged(true);
      })
    );
    const on = (id, f) => {
      const b = gid(id);
      if (b) b.onclick = () => f(b);
    };
    on('npIcs', () => openIcs());
    on('npAdd', () => {
      const has = (day, t) => npSlots().some((x) => x.day === day && x.t === t),
        next = [
          [0, '07:00'],
          [1, '20:00'],
          [1, '21:00'],
          [0, '12:00'],
          [1, '18:00'],
        ].find((x) => !has(...x)) || [0, '08:00'];
      np.slots.push({ day: next[0], t: next[1] });
      slotChanged(true);
    });
    on('npOn', async (b) => {
      let u = gid('npUrl').value.trim();
      if (u && !/^https?:/i.test(u)) u = 'https://' + u;
      try {
        u = new URL(u).origin;
      } catch (e) {
        openNotify('URLを確かめてください。「https://」から始まるものを貼り付けます。');
        return;
      }
      // 通知の許可は、ボタンを押した直後でないと聞けない
      const p = Notification.requestPermission();
      b.disabled = true;
      b.textContent = '設定しています…';
      if ((await p) !== 'granted') {
        np.url = u;
        npSave();
        openNotify(
          '通知が許可されていません。iPhoneの「設定」→「通知」→「マイカレ」で許可してから、もう一度押してください。'
        );
        return;
      }
      try {
        const j = await (await fetch(u + '/key')).json();
        if (j.app !== 'mycale-push' || !j.key) throw 0;
        np.key = j.key;
      } catch (e) {
        np.url = u;
        npSave();
        openNotify('通知サーバーにつながりません。URLが合っているか確かめてください。');
        return;
      }
      Object.assign(np, {
        url: u,
        id: np.id || npB64(crypto.getRandomValues(new Uint8Array(24))),
        on: true,
      });
      npSave();
      await npSync(true);
      if (np.err) {
        const e =
          np.err === 'old server'
            ? npErrText()
            : '設定できませんでした（' + np.err + '）。もう一度押してください。';
        np.on = false;
        np.err = '';
        npSave();
        openNotify(e);
        return;
      }
      openNotify();
      if (currentPage === 'home') renderHome();
    });
    on('npTest', async (b) => {
      b.disabled = true;
      b.textContent = '送っています…';
      await npSync(true);
      let m = '';
      if (np.err) m = 'テストを送れませんでした。';
      else
        try {
          const a = new Date(),
            d = npMsg(fmtDate(new Date(a.getFullYear(), a.getMonth(), a.getDate() + 1)), 1) || {
              t: 'テスト通知',
              b: '通知は届いています。明日の予定はありません。',
              g: 'test',
            },
            r = await npPost('/test', { id: np.id, p: await npEnc(await npCryptKey(), d) });
          m = r.ok
            ? 'テストを送りました。数秒で届きます。届かないときは、iPhoneの「設定」→「通知」→「マイカレ」と、集中モードを確かめてください。'
            : `通知を送れませんでした（${r.status} ${r.why}）。いったんオフにして、オンにし直してください。`;
        } catch (e) {
          m = 'テストを送れませんでした（' + ((e && e.message) || e) + '）。';
        }
      openNotify(m);
    });
    on('npOff', async (b) => {
      b.disabled = true;
      np.on = false;
      np.err = '';
      npSave();
      try {
        const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
        if (s) await s.unsubscribe(); // 端末側で止めるので、サーバーにつながらなくても通知は来なくなる
      } catch {}
      await npPost('/off', { id: np.id }).catch(() => {});
      openNotify('通知をオフにしました。');
      if (currentPage === 'home') renderHome();
    });
  }

  // Navigation State
  let currentPage = 'home';
  let currentCustomPageId = null;
  let currentSettingTab = 'color';
  let calYear = new Date().getFullYear();
  let calMonth = new Date().getMonth();
  let selectedDate = todayStr();
  let salaryYear = new Date().getFullYear();

  function applyTheme() {
    applySkin();
    if (state.settings.accentOn) {
      const c = state.settings.themeColor || '#3b82f6';
      document.documentElement.style.setProperty('--primary', c);
      document.documentElement.style.setProperty('--primary-light', c + '1a');
    }
  }

  // Passcode Lock
  let pinInput = '';
  function initLock() {
    if (!state.settings.passcodeHash) return;
    gid('lockScreen').classList.add('open');
    pinInput = '';
    updatePinDots();
  }
  function updatePinDots() {
    document
      .querySelectorAll('#pinDots .pin-dot')
      .forEach((d, i) => d.classList.toggle('filled', i < pinInput.length));
  }
  gid('keypad').addEventListener('click', async (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const key = btn.dataset.key;
    if (!key) return;
    if (key === 'del') pinInput = pinInput.slice(0, -1);
    else if (pinInput.length < 4) pinInput += key;
    updatePinDots();
    if (pinInput.length === 4) {
      const savedHash = state.settings.passcodeHash || '';
      const h = await hashPasscode(pinInput, savedHash.startsWith('fb_'));
      if (h === savedHash) {
        gid('lockScreen').classList.remove('open');
      } else {
        gid('lockMsg').textContent = 'パスコードが違います';
        pinInput = '';
        setTimeout(() => {
          updatePinDots();
          gid('lockMsg').textContent = 'パスコードを入力してください';
        }, 500);
      }
    }
  });

  // Drawer & Navigation
  const drawer = gid('drawer');
  const drawerBackdrop = gid('drawerBackdrop');
  function openDrawer() {
    drawer.classList.add('open');
    drawerBackdrop.classList.add('open');
    renderDrawer();
  }
  function closeDrawer() {
    if (drawerEdit) {
      drawerEdit = false;
    }
    drawer.classList.remove('open');
    drawerBackdrop.classList.remove('open');
  }
  gid('closeDrawerBtn').addEventListener('click', closeDrawer);
  drawerBackdrop.addEventListener('click', closeDrawer);
  gid('drawerSetBtn').addEventListener('click', () => navigateTo('settings'));

  // ===== 画面の下のバーと、スワイプで開く目次 =====
  const TAB_NAMES = {
    timetable: '時間割',
    salary: 'バイト',
    routine: '毎日',
    shopping: '準備',
    commute: '移動',
    credits: '単位',
    links: 'リンク',
  };
  const TAB_FIXED = [
    ['home', '今日'],
    ['calendar', 'カレンダー'],
    ['menu', '目次'],
  ];
  // 左の2つは、目次に出しているページから選ぶ（時間割・バイトを使わない人には、次のページが入る）
  function drawTabs() {
    const free = Object.keys(TAB_NAMES)
        .filter((k) => menuOn(k))
        .slice(0, 2)
        .map((k) => [k, k === 'salary' && utype() === 'work' ? 'シフト' : TAB_NAMES[k]]),
      cm = cmPage(),
      now =
        currentPage === 'jobs'
          ? 'salary'
          : currentPage === 'custom' && cm && cm.id === currentCustomPageId
            ? 'commute'
            : currentPage;
    gid('tabBar').innerHTML = [...free, ...TAB_FIXED.filter(([k]) => k !== 'calendar' || menuOn(k))]
      .map(
        ([k, l]) =>
          `<button type="button" data-tab="${k}" ${k === 'menu' ? 'id="menuBtn"' : ''} ${k === now ? 'class="on" aria-current="page"' : ''}>${icon(k)}<span>${l}</span></button>`
      )
      .join('');
    gid('addFab').hidden = !(['home', 'calendar'].includes(currentPage) && isShown('addFab'));
  }
  gid('tabBar').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    const k = b.dataset.tab;
    if (k === 'menu') openDrawer();
    else if (k === currentPage) {
      // 開いている画面のボタンをもう一度押したら、一番上へ。カレンダーは今月にもどる
      if (k === 'calendar') gid('calTodayBtn').click();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (k === 'commute') navigateTo('custom', cmPage().id);
    else navigateTo(k);
  });
  gid('addFab').addEventListener('click', () => {
    if (currentPage === 'home') selectedDate = todayStr();
    openEventModal(null);
  });

  // 左へスワイプで目次を開き、右へスワイプで閉じる
  (() => {
    let s = null;
    const busy = () =>
      document.querySelector('.modal-backdrop.open, #daySheet.open, .lock-screen.open, .vw-zoom');
    // 横にスクロールできる場所や入力欄では、そちらの操作を優先する
    const own = (el) => {
      for (; el && el !== document.body; el = el.parentElement) {
        if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) return true;
        if (el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(el).overflowX))
          return true;
      }
      return false;
    };
    document.addEventListener(
      'touchstart',
      (e) => {
        const t = e.touches[0];
        s =
          e.touches.length === 1 && !busy() && !own(e.target)
            ? { x: t.clientX, y: t.clientY, at: Date.now() }
            : null;
      },
      { passive: true }
    );
    document.addEventListener(
      'touchmove',
      (e) => {
        if (!s) return;
        if (e.touches.length !== 1) {
          s = null;
          return;
        }
        const dx = e.touches[0].clientX - s.x,
          dy = Math.abs(e.touches[0].clientY - s.y),
          open = drawer.classList.contains('open');
        // たてに動かしているとき・ゆっくりなぞっているときは、スワイプとみなさない
        if ((dy > 24 && dy > Math.abs(dx)) || Date.now() - s.at > 800) s = null;
        else if (Math.abs(dx) > 55 && Math.abs(dx) > dy * 1.8) {
          if (dx < 0 && !open) openDrawer();
          else if (dx > 0 && open) closeDrawer();
          s = null;
        }
      },
      { passive: true }
    );
    ['touchend', 'touchcancel'].forEach((n) =>
      document.addEventListener(n, () => (s = null), { passive: true })
    );
  })();

  function navigateTo(page, customId = null) {
    closeDay();
    if (page !== currentPage || customId !== currentCustomPageId) window.scrollTo(0, 0); // 前の画面のスクロール位置を残さない
    currentPage = page;
    currentCustomPageId = customId;
    document.querySelectorAll('.page').forEach((p) => p.classList.remove('active'));
    gid(`page-${page}`).classList.add('active');

    const badges = {
      home: '今日',
      routine: '毎日やること',
      calendar: 'カレンダー',
      timetable: '時間割',
      salary: 'バイト・年収の壁',
      jobs: '勤務先・シフト',
      view: '閲覧・保存',
      credits: '単位',
      shopping: '準備・買い物',
      links: 'リンク集',
      settings: '設定',
    };
    let badgeText = badges[page] || 'マイカレ';
    if (page === 'custom') {
      const cp = state.customPages.find((x) => x.id === customId);
      badgeText = cp ? cp.name : 'リスト';
    }
    gid('currentPageBadge').textContent = badgeText;
    closeDrawer();
    renderCurrentPage();
  }

  gid('settingsBtn').addEventListener('click', () => navigateTo('settings'));

  /* 目次などのマーク（同じ線の形＋項目ごとの淡い色） */
  const ICONS = {
    clock: ['#ef4444', '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'],
    sprout: [
      '#10b981',
      '<path d="M12 20v-8"/><path d="M12 12c0-3.5 2.5-6 7-6 0 4-2.5 6-7 6z"/><path d="M12 14c0-3-2-5-6-5 0 3.5 2 5 6 5z"/>',
    ],
    home: [
      '#3b82f6',
      '<path d="M4 11.2 12 4l8 7.2V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/><path d="M9.5 20.5V14h5v6.5"/>',
    ],
    routine: [
      '#10b981',
      '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.2 12.3 2.7 2.7 5-5.6"/>',
    ],
    calendar: [
      '#f43f5e',
      '<rect x="4" y="5.5" width="16" height="15" rx="3"/><path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4"/>',
    ],
    timetable: [
      '#8b5cf6',
      '<path d="M12 5 2.8 9.5 12 14l9.2-4.5z"/><path d="M6.5 11.6v4.6c1.6 1.5 3.4 2.2 5.5 2.2s3.9-.7 5.5-2.2v-4.6"/>',
    ],
    credits: [
      '#6366f1',
      '<path d="M6.5 3.5H18a1.5 1.5 0 0 1 1.5 1.5v15.5H7A2.5 2.5 0 0 1 4.5 18V5.5a2 2 0 0 1 2-2z"/><path d="M4.5 18A2.5 2.5 0 0 1 7 15.5h12.5M9 8h6.5"/>',
    ],
    salary: [
      '#f59e0b',
      '<circle cx="12" cy="12" r="8.5"/><path d="m8.8 7.8 3.2 4.4 3.2-4.4M12 12.2v4.5M9.3 12.4h5.4M9.3 14.7h5.4"/>',
    ],
    shopping: [
      '#ec4899',
      '<path d="M5.5 8.5h13l1 10.5a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19z"/><path d="M8.5 11V7.2a3.5 3.5 0 0 1 7 0V11"/>',
    ],
    links: [
      '#64748b',
      '<path d="M10 14a4 4 0 0 0 5.8.2l3-3a4 4 0 0 0-5.7-5.7l-1.4 1.4"/><path d="M14 10a4 4 0 0 0-5.8-.2l-3 3a4 4 0 0 0 5.7 5.7l1.4-1.4"/>',
    ],
    commute: [
      '#14b8a6',
      '<rect x="5.5" y="3.5" width="13" height="13.5" rx="3"/><path d="M5.5 11h13M12 3.5V11M8.5 17l-2 3.5M15.5 17l2 3.5"/><path d="M8.8 14h.01M15.2 14h.01"/>',
    ],
    view: [
      '#0ea5e9',
      '<path d="M12 15V4M8 7.8 12 4l4 3.8"/><path d="M4.5 13.5V18A2.5 2.5 0 0 0 7 20.5h10a2.5 2.5 0 0 0 2.5-2.5v-4.5"/>',
    ],
    settings: [
      '#64748b',
      '<path d="M4 7h9M18.5 7H20M4 17h1.5M11 17h9"/><circle cx="15.8" cy="7" r="2.7"/><circle cx="8.2" cy="17" r="2.7"/>',
    ],
    menu: ['#64748b', '<path d="M4.5 7h15M4.5 12h15M4.5 17h15"/>'],
    check: ['#10b981', '<path d="m4 6.5 1.5 1.5L8.5 5M4 16.5 5.5 18l3-3M12 7h8M12 17h8"/>'],
    cards: [
      '#6366f1',
      '<rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13.5" width="16" height="7" rx="2"/>',
    ],
    memo: [
      '#f59e0b',
      '<path d="M6 3.5h8.5L19 8v11a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V4.5a1 1 0 0 1 1-1z"/><path d="M8.5 11h7M8.5 14h7M8.5 17h4"/>',
    ],
    progress: ['#ec4899', '<path d="M5 20.5V13M12 20.5V4M19 20.5V9"/>'],
    kanban: [
      '#8b5cf6',
      '<rect x="4" y="4" width="4.5" height="16" rx="1.5"/><rect x="10" y="4" width="4.5" height="11" rx="1.5"/><rect x="16" y="4" width="4.5" height="7" rx="1.5"/>',
    ],
  };
  function icon(k) {
    const [c, p] = ICONS[k] || ICONS.check;
    return `<i class="ic" style="--k:${c}" aria-hidden="true"><svg viewBox="0 0 24 24">${p}</svg></i>`;
  }
  const noMark = (t) => t.replace(/^\S+\s/, '');
  [
    ['viewBtn', 'view'],
    ['settingsBtn', 'settings'],
  ].forEach(([b, k]) => {
    gid(b).innerHTML = icon(k);
  });
  function renderDrawer() {
    const nav = gid('drawerNav');
    const fixed = [
      { id: 'home', label: '🏠 今日' },
      { id: 'routine', label: '✅ 毎日やること' },
      { id: 'calendar', label: '📅 カレンダー・ToDo' },
      { id: 'timetable', label: '🎓 大学の時間割' },
      { id: 'credits', label: '📘 単位・卒業要件' },
      { id: 'salary', label: '💴 バイト管理・年収の壁' },
      { id: 'shopping', label: '📝 準備・買い物メモ' },
      { id: 'links', label: '🔗 リンク集（各種サイト）' },
      { id: 'commute', label: '🚃 移動・通学' },
      { id: 'view', label: '📤 閲覧・PDF／写真で保存' },
    ];
    let cmP =
      state.customPages.find((c) => c.fixed && c.layout === 'commute') ||
      state.customPages.find((c) => c.layout === 'commute');
    if (!cmP) {
      cmP = { id: uid(), name: '移動・通学', layout: 'commute', items: [] };
      state.customPages.unshift(cmP);
      saveState();
    }
    if (!cmP.fixed) {
      cmP.fixed = true;
      saveState();
    }
    if (cmP.name === '電車・通学') {
      cmP.name = '移動・通学';
      saveState();
    }
    const cmId = cmP.id;
    // 目次の並び（settings.menuOrder）。追加ページは 'cp:ID'。非表示は settings.menuOff（データは消えない）
    const items = fixed
      .map((x) => ({
        k: x.id,
        label: noMark(menuLabel(x.id, x.label)),
        ic: x.id,
        on:
          x.id === 'commute'
            ? currentPage === 'custom' && currentCustomPageId === cmId
            : currentPage === x.id,
      }))
      .concat(
        state.customPages
          .filter((c) => !c.fixed)
          .map((c) => ({
            k: 'cp:' + c.id,
            cp: c.id,
            label: c.name,
            ic: c.layout || 'check',
            on: currentPage === 'custom' && currentCustomPageId === c.id,
          }))
      );
    const ord = state.settings.menuOrder || [],
      pos = (k) => {
        const p = ord.indexOf(k);
        return p < 0 ? 1000 + items.findIndex((x) => x.k === k) : p;
      };
    items.sort((a, b) => pos(a.k) - pos(b.k));
    const keep = (k) => k === 'home';
    gid('drawerEditBtn').textContent = drawerEdit ? '完了' : '並べかえ・表示';
    gid('drawerEditBtn').classList.toggle('on', drawerEdit);
    document.querySelector('.drawer-footer').style.display = drawerEdit ? 'none' : '';
    gid('drawer').classList.toggle('ed', drawerEdit);
    if (drawerEdit) {
      nav.innerHTML =
        `<p class="dr-p">▲▼で並べかえ、スイッチで目次に出すかを決めます。かくしても、入力した内容は消えません。もう一度出したいときは、ここでスイッチをもどします。</p>` +
        items
          .map(
            (x, i) =>
              `<div class="dr-r ${keep(x.k) || menuOn(x.k) ? '' : 'off'}">${icon(x.ic)}<span>${esc(x.label)}</span><button type="button" class="dr-m" data-mv="${i}" data-d="-1" ${i ? '' : 'disabled'} aria-label="${esc(x.label)}を上へ">▲</button><button type="button" class="dr-m" data-mv="${i}" data-d="1" ${i < items.length - 1 ? '' : 'disabled'} aria-label="${esc(x.label)}を下へ">▼</button>${keep(x.k) ? '<small class="dr-k">いつも表示</small>' : `<label class="jv-sw"><input type="checkbox" data-sh="${x.k}" ${menuOn(x.k) ? 'checked' : ''} aria-label="${esc(x.label)}を目次に出す"><span></span></label>`}</div>`
          )
          .join('') +
        `<button type="button" class="dr-x" id="drReset">最初の並びにもどす</button>`;
      nav.onclick = (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.id === 'drReset') {
          delete state.settings.menuOrder;
          saveState();
          renderDrawer();
          return;
        }
        if (b.dataset.mv) {
          const i = Number(b.dataset.mv),
            t = i + Number(b.dataset.d),
            L = items.map((x) => x.k);
          [L[i], L[t]] = [L[t], L[i]];
          state.settings.menuOrder = L;
          saveState();
          renderDrawer();
        }
      };
      nav.onchange = (e) => {
        const k = e.target.dataset.sh;
        if (!k) return;
        const o = new Set(state.settings.menuOff || []);
        if (e.target.checked) o.delete(k);
        else o.add(k);
        state.settings.menuOff = [...o];
        saveState();
        applyMenu();
        if (currentPage === 'home') renderCurrentPage();
        renderDrawer();
      };
      return;
    }
    nav.onclick = nav.onchange = null;
    nav.innerHTML = items
      .filter((x) => keep(x.k) || menuOn(x.k))
      .map((x) =>
        x.cp
          ? `<div class="nav-item-custom"><button class="nav-item ${x.on ? 'active' : ''}" data-custom="${x.cp}" style="flex:1;">${icon(x.ic)}<span>${esc(x.label)}</span></button><button class="nav-del-btn" data-del-custom="${x.cp}" title="削除" aria-label="${esc(x.label)}を削除">✕</button></div>`
          : `<button class="nav-item ${x.on ? 'active' : ''}" data-nav="${x.k}">${icon(x.ic)}<span>${esc(x.label)}</span></button>`
      )
      .join('');

    nav.querySelectorAll('[data-nav]').forEach((b) =>
      b.addEventListener('click', () => {
        if (b.dataset.nav === 'commute') navigateTo('custom', cmId);
        else if (b.dataset.nav === 'view') openView();
        else navigateTo(b.dataset.nav);
      })
    );
    nav
      .querySelectorAll('[data-custom]')
      .forEach((b) => b.addEventListener('click', () => navigateTo('custom', b.dataset.custom)));
    nav.querySelectorAll('[data-del-custom]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        confirmDeletePage(b.dataset.delCustom);
      });
    });
  }
  let drawerEdit = false;
  gid('drawerEditBtn').addEventListener('click', () => {
    drawerEdit = !drawerEdit;
    renderDrawer();
  });

  const LAYOUT_ICONS = { check: '✅', cards: '🗂️', memo: '📝', progress: '📊', kanban: '📋', commute: '🚃' };
  const LAYOUTS = [
    [
      'check',
      'チェックリスト型',
      '持ち物リスト・TODO・テスト範囲などに適しています',
      '<div class="pv-i">○ テスト持ち物: 電卓・筆記用具</div><div class="pv-i">✓ レポート提出準備</div>',
    ],
    [
      'cards',
      '2列カード型',
      '行きたいお店・欲しいもの・アイデア候補に適しています',
      '<div class="pv-g"><div class="pv-i">神保町 古書店</div><div class="pv-i">学食おすすめ</div></div>',
    ],
    [
      'memo',
      'シンプルメモ型',
      '講義の要点・日記・自由なメモ書きに適しています',
      '<b>12/21 講義メモ</b><div>・講義の要点</div><div class="pv-i">▾ ホームルーム</div>',
    ],
    [
      'progress',
      '進捗バー型',
      '読書・学習記録・目標達成・貯金管理に適しています',
      '<div class="pv-i">72% 完了 (18/25ページ)<div class="hr-bar" style="margin:4px 0 0"><div style="width:72%"></div></div></div>',
    ],
    [
      'kanban',
      'カンバン・ステータス型',
      '未着手・進行中・完了のステップ管理に適しています',
      '<span class="pv-c">未着手</span> <span class="pv-c b">進行中</span> <span class="pv-c g">完了</span>',
    ],
  ];
  gid('addCustomPageBtn').addEventListener('click', () => {
    let lay = 'check';
    openModal(
      '新しいページを追加',
      `<div class="form-group"><label class="form-label">ページ名（空なら種類の名前）</label><input type="text" id="cpName" class="form-control" placeholder="例：欲しいもの、読書記録"></div>
      <div style="margin-bottom:8px;color:var(--text-sub);font-size:13px">用途に合わせた5つのレイアウトから選ぶ</div>
      <div id="cpLayList">${LAYOUTS.map((l, i) => `<button type="button" class="cp-lay ${i === 0 ? 'on' : ''}" data-lay="${l[0]}"><div class="cp-lay-t"><span class="cp-ck">✓</span> <b>${l[1]}</b><small>${l[2]}</small></div><div class="cp-pv">${l[3]}</div></button>`).join('')}</div>
      <button class="btn btn-primary btn-block" id="cpCreateBtn">このレイアウトで作成する</button>
      <button class="btn btn-block" id="cpCancelBtn" style="margin-top:8px;background:none;color:var(--text-sub)">キャンセル</button>`
    );
    gid('cpLayList').addEventListener('click', (e) => {
      const bt = e.target.closest('[data-lay]');
      if (!bt) return;
      lay = bt.dataset.lay;
      document.querySelectorAll('#cpLayList .cp-lay').forEach((x) => x.classList.toggle('on', x === bt));
    });
    gid('cpCancelBtn').onclick = closeModal;
    gid('cpCreateBtn').onclick = () => {
      const L = LAYOUTS.find((l) => l[0] === lay);
      const np = {
        id: uid(),
        name: gid('cpName').value.trim() || L[1].replace('型', ''),
        layout: lay,
        items: [],
      };
      state.customPages.push(np);
      saveState();
      closeModal();
      navigateTo('custom', np.id);
    };
  });
  function confirmDeletePage(id) {
    const cp = state.customPages.find((x) => x.id === id);
    if (!cp || cp.fixed) return;
    openModal(
      'ページを削除',
      `<p style="margin:0 0 12px">「${esc(cp.name)}」を削除します。中のデータも消えます。よろしいですか？</p><button class="btn btn-block" id="cdOk" style="background:#ef4444;color:#fff">削除する</button><button class="btn btn-secondary btn-block" id="cdNo" style="margin-top:8px">キャンセル</button>`
    );
    gid('cdNo').onclick = closeModal;
    gid('cdOk').onclick = () => {
      state.customPages = state.customPages.filter((x) => x.id !== id);
      saveState();
      closeModal();
      if (currentPage === 'custom' && currentCustomPageId === id) navigateTo('calendar');
      else renderDrawer();
    };
  }

  // Modal helpers
  const modalBackdrop = gid('modalBackdrop');
  const modalTitle = gid('modalTitle');
  const modalBody = gid('modalBody');
  function openModal(title, html) {
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalBackdrop.classList.add('open');
  }
  function closeModal() {
    tpStop();
    modalBackdrop.classList.remove('open');
    modalBody.innerHTML = '';
  }
  gid('modalCloseBtn').addEventListener('click', closeModal);
  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeModal();
  });

  // 各ページの使い方（短い説明）。✕で隠し、「表示の切り替え」でもどせる
  const PAGE_HINTS = {
    home: '今日の予定・授業・移動・バイトと、明日の予定をまとめて見る画面です。くわしい内容は「開く」から見られます。',
    routine: '毎日くり返すことを登録します。チェックは翌日に自動で外れます。',
    calendar:
      '日付をタップすると、その日の予定と授業が開きます。試験や催しは、予定を追加するときに「あと何日」を出せます。',
    timetable:
      '空いたコマを押すと授業を登録、登録済みのコマを押すと出欠やメモを開きます。写真からの入力もできます。',
    credits: '取った科目と成績を入れると、卒業まであと何単位かが分かります。科目は時間割から取り込めます。',
    salary:
      '「＋」でシフトを登録すると、給料と年収の壁までの残りを自動で計算します。お年玉やボーナスは「給料」の一番下に入れられます。',
    jobs: '日付を押すとその日のシフトと予定が出ます。白抜きの丸は下書き、塗りの丸は登録済みです。',
    sheet: '日ごとに ○・時間・× を選びます。できた文章をコピーして、勤務先に送れます。',
    wish: '入れる曜日や時間の希望を決めておくと、シフトの自動作成に使われます。',
    shopping: '買う物・持ち物・手続きをメモします。期限を入れると、近いものから上に並びます。',
    links: 'よく使うサイトを入れておく場所です。入れ方は、下の「リンク集の使い方」を押すと出ます。',
    commute: '曜日を選んで「＋」で行き方を登録します。起きる時刻・出る時刻・着く時刻をまとめて確認できます。',
    view: '見たい内容を選んで、写真かPDFで保存できます。ここでは編集されないので安心です。',
    settings:
      '上のタイルを押すと、下の設定が切り替わります。機種変更の前は「データ移行」でファイルに保存してください。',
    check: '「項目を追加」で書き足し、終わったら丸を押してチェックします。',
    cards: 'カードを押すと編集できます。タグで種類を分けられます。',
    memo: 'タイトルを押すと中身が開きます。',
    progress: '「＋」「−」で進み具合を更新します。名前を押すと目標を変えられます。',
    kanban: '矢印でカードを「未着手→進行中→完了」と動かします。カードを押すと編集できます。',
  };
  // 使い方の説明は、ヘッダーの「？」を押したときだけ出す
  let helpOpen = false,
    helpKey = '';
  function drawHint() {
    const cp = currentPage === 'custom' && state.customPages.find((c) => c.id === currentCustomPageId),
      k = cp
        ? cp.layout || 'check'
        : currentPage === 'jobs' && jv.view !== 'shifts'
          ? jv.view === 'sheet'
            ? 'sheet'
            : 'wish'
          : currentPage;
    let el = gid('pageHint');
    if (!el) {
      el = document.createElement('div');
      el.id = 'pageHint';
      document.querySelector('main.container').prepend(el);
    }
    if (helpKey !== k) helpOpen = false;
    helpKey = k;
    const can = isShown('hints') && !!PAGE_HINTS[k],
      hb = gid('helpBtn');
    hb.hidden = !can;
    hb.classList.toggle('on', can && helpOpen);
    hb.setAttribute('aria-expanded', String(can && helpOpen));
    const show = can && helpOpen;
    el.style.display = show ? '' : 'none';
    if (!show) return;
    el.innerHTML = `<span>💡</span><p>${PAGE_HINTS[k]}</p><button type="button" aria-label="説明を閉じる">✕</button>`;
    el.querySelector('button').onclick = () => {
      helpOpen = false;
      drawHint();
    };
  }
  // ===== 画面上の時計：iPhoneの時計を秒まで表示。画面を見ていないあいだは止める =====
  let clkTimer = 0,
    clkLast = '';
  const clkW = DOWN;
  function clkTick() {
    const d = new Date(),
      p = (n) => String(n).padStart(2, '0'),
      t = `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
    if (t === clkLast) return;
    clkLast = t;
    gid('clkTime').textContent = t;
    gid('clkDate').textContent = `${d.getMonth() + 1}/${d.getDate()}（${clkW[d.getDay()]}）`;
  }
  function applyClock() {
    const on = isShown('clock') && !document.hidden;
    gid('clockBar').hidden = !isShown('clock');
    document.documentElement.classList.toggle('clock-on', isShown('clock'));
    clearInterval(clkTimer);
    clkTimer = 0;
    if (on) {
      clkTick();
      clkTimer = setInterval(clkTick, 200);
    }
  }
  document.addEventListener('visibilitychange', applyClock);
  gid('clkHide').addEventListener('click', () => {
    state.settings.hidden = { ...(state.settings.hidden || {}), clock: true };
    saveState();
    applyClock();
    toast('時計をかくしました。設定の「表示」から、また出せます');
  });
  applyClock();

  gid('helpBtn').addEventListener('click', () => {
    helpOpen = !helpOpen;
    drawHint();
    if (helpOpen) window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  function renderCurrentPage() {
    drawHint();
    drawTabs();
    if (currentPage === 'home') renderHome();
    else if (currentPage === 'routine') renderRoutinePage();
    else if (currentPage === 'calendar') renderCalendarPage();
    else if (currentPage === 'timetable') renderTimetable();
    else if (currentPage === 'salary') renderSalaryPage();
    else if (currentPage === 'jobs') renderJobsPage();
    else if (currentPage === 'view') renderViewPage();
    else if (currentPage === 'credits') renderCredits();
    else if (currentPage === 'shopping') renderShopping();
    else if (currentPage === 'links') renderLinks();
    else if (currentPage === 'custom') renderCustomPage();
    else if (currentPage === 'settings') renderSettings();
  }

  // ===== カレンダー =====
  function renderCalendarPage() {
    gid('calShiftRow').style.display =
      isShown('calShift') && menuOn('salary') && state.jobs.some((j) => j.status !== 'retired')
        ? 'flex'
        : 'none';
    renderReminders();
    gid('calCount').innerHTML = vacCard(true) + cdStrip();
    gid('calMonthTitle').textContent = `${calYear}年 ${calMonth + 1}月`;
    const grid = gid('calGrid');
    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const prevDays = new Date(calYear, calMonth, 0).getDate();
    const tStr = todayStr();

    const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;
    let html = '';

    for (let i = 0; i < totalCells; i++) {
      let dObj;
      let isOther = false;
      if (i < firstDay) {
        dObj = new Date(calYear, calMonth - 1, prevDays - firstDay + 1 + i);
        isOther = true;
      } else if (i >= firstDay + daysInMonth) {
        dObj = new Date(calYear, calMonth + 1, i - firstDay - daysInMonth + 1);
        isOther = true;
      } else {
        dObj = new Date(calYear, calMonth, i - firstDay + 1);
      }
      const dStr = fmtDate(dObj);
      const dow = dObj.getDay();
      const holName = window.mykaleHoliday(dStr);
      const cls = [
        'cal-cell',
        isOther ? 'other-month' : '',
        dStr === tStr ? 'today' : '',
        dStr === selectedDate ? 'selected' : '',
        dow === 0 ? 'sun' : '',
        dow === 6 ? 'sat' : '',
        holName ? 'holiday' : '',
      ].join(' ');

      const items = getEventsForDate(dStr)
          .filter((x) => !x.ev.jobId || isShown('calJobs'))
          .sort((a, b) => (b.ev.cd ? 1 : 0) - (a.ev.cd ? 1 : 0)),
        vb = isShown('vac') ? vacBand(dStr, dow) : null,
        big = items.some((x) => x.ev.cd && !x.ev.done);
      const badges = items
        .slice(0, 3)
        .map((it) => {
          const prefix = it.isTarget ? '🎯' : '';
          return it.ev.cd
            ? `<div class="cal-badge cdb ${it.ev.done ? 'done' : ''}">${esc(it.ev.cd)}${esc(it.ev.title)}</div>`
            : `<div class="cal-badge ${it.ev.done ? 'done' : ''}" style="background:${it.ev.color};color:${inkOn(it.ev.color)}">${prefix}${esc(it.ev.title)}</div>`;
        })
        .join('');
      const more =
        items.length > 3
          ? `<div style="font-size:8px;color:var(--text-sub);text-align:center;">+${items.length - 3}件</div>`
          : '';

      html += `<div class="${cls} ${vb ? vb.cls : ''} ${big ? 'big' : ''}" data-date="${dStr}">
        <div class="cal-day-num">${dObj.getDate()}</div>${holName ? `<div class="hol-name">${esc(holName)}</div>` : ''}${vb ? vb.html : ''}
        <div class="cal-badges">${badges}${more}</div>
      </div>`;
    }
    grid.innerHTML = html;
    grid.querySelectorAll('.cal-cell').forEach((cell) => {
      cell.addEventListener('click', () => {
        selectedDate = cell.dataset.date;
        renderCalendarPage();
        openDay();
      });
    });

    renderSelectedDateList();
  }

  function getEventsForDate(dStr) {
    const res = [];
    state.events.forEach((ev) => {
      if (ev.date === dStr) res.push({ ev, isTarget: false });
      if (ev.targetDate && ev.targetDate === dStr && ev.targetDate !== ev.date) {
        res.push({ ev, isTarget: true });
      }
    });
    res.sort((a, b) => (a.ev.startTime || '99:99').localeCompare(b.ev.startTime || '99:99'));
    return res;
  }

  // ===== 授業・年収・バックアップの共通ヘルパー =====
  function classesForDow(dow) {
    const pt = state.settings.periodTimes || DEFAULT_PERIOD_TIMES;
    return [1, 2, 3, 4, 5, 6]
      .map((p) => ({ p, c: (state.timetable || {})[dow + '_' + p], time: pt[p] || '' }))
      .filter((x) => x.c && x.c.name);
  }
  function renderSelectedClasses() {
    const el = gid('selectedDateClasses');
    if (!el) return;
    const cs = classesOn(selectedDate),
      nt = dayNote(selectedDate),
      inf = dayInfo(selectedDate),
      any = menuOn('timetable') && Object.values(inf.set).some((c) => c && c.name);
    el.innerHTML = any
      ? `<div style="margin-top:12px"><div class="card-title" style="font-size:14px">🎓 この日の授業<button class="hm-more" id="dayClsBtn">休講・変更 ›</button></div>${nt ? `<div class="dc-n">${esc(nt)}</div>` : cs.length ? '' : '<div class="text-muted">授業はありません</div>'}${cs.map((x) => `<div class="cls-line"><span>${x.p}限 ${esc(x.time)}</span><span>${esc(x.c.name)}${x.c.room ? ' ・' + esc(x.c.room) : ''}</span></div>`).join('')}</div>`
      : '';
    const dcb = gid('dayClsBtn');
    if (dcb) dcb.onclick = () => openDayClass(selectedDate);
  }
  // バイト以外の収入。扱い(tx)：none=壁に入れない／wage=給料／misc=もうけ（雑所得など）／temp=一時所得
  const OI_KINDS = [
    ['otoshi', '🎍', 'お年玉・お祝い', 'none', '人からもらったお金は、収入ではなく贈与の扱いです。'],
    ['kozukai', '👛', 'お小遣い・仕送り', 'none', '家族からの生活費や学費も、壁には入りません。'],
    [
      'bonus',
      '💰',
      'ボーナス',
      'wage',
      'バイト先からのボーナスや寸志は、給料と同じです。税金などが引かれる前の額を入れてください。',
    ],
    [
      'sell',
      '📦',
      '不用品を売った',
      'none',
      '自分で使っていた服・本・家具などを売ったお金は、税金がかかりません（1個30万円を超える貴金属などは別）。',
    ],
    [
      'resale',
      '🔁',
      '売買・転売',
      'misc',
      '売るために仕入れたものや、作って売ったものは、もうけの分を数えます。',
    ],
    [
      'gig',
      '🧰',
      '単発の仕事・副業',
      'misc',
      '給料としてもらった分は、下の「数え方」を「給料」にしてください。',
    ],
    ['gamble', '🎰', 'ギャンブル', 'temp', '当たった分だけを入れます。はずれた分のお金は引けません。'],
    ['prize', '🎁', '懸賞・賞金', 'temp', '懸賞や福引きの賞金などです。'],
    ['lottery', '🎫', '宝くじ', 'none', '宝くじの当せん金は、税金がかかりません。'],
    [
      'invest',
      '📈',
      '株・投資',
      'misc',
      'NISAの利益や、源泉徴収ありの特定口座で確定申告をしない分は、「数えない」にしてください。',
    ],
    [
      'scholar',
      '🎓',
      '給付の奨学金',
      'none',
      '返さなくてよい奨学金です。借りる奨学金は、収入ではないので入れなくて大丈夫です。',
    ],
    [
      'other',
      '✨',
      'その他',
      'misc',
      '分からないときは「もうけ」にしておくと、壁までの残りが少なめに出て安全です。',
    ],
  ];
  const OI_TX = {
    none: ['数えない', '壁に入れない'],
    wage: ['給料', '給料として数える'],
    misc: ['もうけ', 'もうけ（かかったお金を引いた額）を数える'],
    temp: ['一時所得', '1年分から50万円を引いた、残りの半分を数える'],
  };
  const OI_EX = {
    none: [
      '人からもらったお金や、税金がかからないお金です。',
      'いくら入っても、壁までの残りは減りません。',
      '例：お年玉1万円 → 壁に入るのは0円',
    ],
    wage: [
      '働いた先からもらうお金です。',
      '税金と社会保険、どちらの壁にも全額が入ります。',
      '例：ボーナス5万円 → 壁に入るのは5万円',
    ],
    misc: [
      '自分で物を売ったり、仕事を受けたりしてかせいだお金です。',
      '入ったお金から、仕入れや送料などを引いた残りが、どちらの壁にも入ります。',
      '例：3万円で仕入れて8万円で売れた → 壁に入るのは5万円',
    ],
    temp: [
      'ギャンブルや懸賞など、たまたま当たったお金です。',
      '1年で50万円までは、壁に入りません。超えたら、超えた分の半分だけが税金の壁に入ります。社会保険の壁には入りません。',
      '例：1年で70万円 → 70万−50万＝20万円、その半分の10万円が壁に入る',
    ],
  };
  const oiKind = (k) => OI_KINDS.find((x) => x[0] === k) || OI_KINDS[OI_KINDS.length - 1];
  const oiNet = (x) => Number(x.amount || 0) - (x.tx === 'misc' || x.tx === 'temp' ? Number(x.cost || 0) : 0);
  // 1年分のまとめ。upTo を渡すと、その日までの分だけ
  function otherSum(year, upTo) {
    const L = (state.otherIncomes || []).filter(
        (x) => String(x.date || '').slice(0, 4) === String(year) && (!upTo || x.date <= upTo)
      ),
      sum = (t) => L.filter((x) => x.tx === t).reduce((a, x) => a + oiNet(x), 0);
    const wage = sum('wage'),
      tempAll = sum('temp');
    return {
      L,
      wage,
      none: sum('none'),
      misc: Math.max(0, sum('misc')),
      tempAll,
      temp: Math.max(0, Math.floor((tempAll - 500000) / 2)),
      rest: L.filter((x) => x.tx !== 'wage').reduce((a, x) => a + oiNet(x), 0),
      gift: L.filter((x) => x.kind === 'otoshi' || x.kind === 'kozukai').reduce((a, x) => a + oiNet(x), 0),
    };
  }
  // 壁とくらべる額。税金の壁は給料の額で書かれているので、ほかの所得は「給与所得控除の最低額＋所得」に直して足す
  const wageDed = (year) => (Number(year) >= 2026 ? 740000 : 650000);
  const wallVal = (w, year, wage, trans, o) =>
    w.basis === 'si'
      ? wage + trans + o.misc
      : o.misc + o.temp > 0
        ? Math.max(wage, wageDed(year)) + o.misc + o.temp
        : wage;
  function calcYearIncome(year) {
    let wage = 0,
      trans = 0;
    payLedger(year).forEach((r) => {
      wage += r.uw;
      trans += r.ut;
    });
    state.manualIncomes.forEach((mi) => {
      if (Number(mi.year) === year) wage += Number(mi.amount || 0);
    });
    const o = otherSum(year);
    wage += o.wage;
    return { wage, trans, total: wage + trans, o, si: wage + trans + o.misc, cash: wage + trans + o.rest };
  }
  function backupAgeDays() {
    const lb = state.settings.lastBackup ? new Date(state.settings.lastBackup) : null;
    return lb && !isNaN(lb) ? Math.floor((Date.now() - lb.getTime()) / 86400000) : null;
  }

  // ===== 毎日やることリスト =====
  const RT_BANDS = [
    ['morning', '🌅', '朝'],
    ['day', '☀️', '昼'],
    ['night', '🌙', '夜'],
    ['any', '🔁', 'いつでも'],
  ];
  const RT_STARTERS = [
    ['💧', '水を飲む', 'morning'],
    ['💊', '薬・サプリ', 'morning'],
    ['📖', '勉強30分', 'day'],
    ['🏃', '運動・ストレッチ', 'day'],
    ['🦷', '歯みがき', 'night'],
    ['🛏️', '早く寝る', 'night'],
  ];
  let rtEdit = false,
    rtView = null; // rtView: 表示中の曜日（null＝今日）
  const RT_W = DOWN,
    RT_ORDER = [1, 2, 3, 4, 5, 6, 0];
  // 曜日の指定（days がない＝毎日）
  const rtDays = (r) => {
    const a = Array.isArray(r.days) ? RT_ORDER.filter((n) => r.days.includes(n)) : [];
    return a.length && a.length < 7 ? a : null;
  };
  const rtOn = (r, dow) => {
    const a = rtDays(r);
    return !a || a.includes(dow);
  };
  const rtDow = (d) => new Date(d + 'T00:00:00').getDay();
  const rtDaysLabel = (r) => {
    const a = rtDays(r);
    if (!a) return '毎日';
    const k = a.join();
    return k === '1,2,3,4,5' ? '平日' : k === '6,0' ? '土日' : a.map((n) => RT_W[n]).join('・');
  };
  function rtList() {
    if (!Array.isArray(state.routines)) state.routines = [];
    if (!state.routineLog || typeof state.routineLog !== 'object' || Array.isArray(state.routineLog))
      state.routineLog = {};
    return state.routines;
  }
  const rtDone = (d) => new Set((rtList(), state.routineLog)[d] || []);
  function rtStat(d) {
    const dn = rtDone(d),
      w = rtDow(d),
      act = rtList().filter((r) => (r.created || '0000') <= d && rtOn(r, w));
    return { total: act.length, done: act.filter((r) => dn.has(r.id)).length };
  }
  const rtDay = (n) => {
    const t = new Date();
    return fmtDate(new Date(t.getFullYear(), t.getMonth(), t.getDate() - n));
  };
  function rtStreak() {
    let n = 0;
    const first = rtList().reduce((m, r) => ((r.created || '0000') < m ? r.created || '0000' : m), '9999');
    for (let i = 0; i < 400; i++) {
      const dd = rtDay(i);
      if (dd < first) break;
      const st = rtStat(dd);
      if (!st.total) continue;
      /* やることがない曜日は連続記録を途切れさせない */ if (st.done === st.total) n++;
      else if (i > 0) break;
    }
    return n;
  }
  function routineHtml(full) {
    const regd = rtList(),
      tS = todayStr(),
      tW = rtDow(tS),
      editing = rtEdit && full;
    if (!regd.length)
      return `<div class="hm-empty">毎日のチェックを入れておけます。下から選ぶと、すぐ追加できます。</div><div class="tpl-list" style="margin:8px 0">${RT_STARTERS.map((x) => `<button type="button" class="sh-chip" data-rt-starter="${x[0]}|${x[1]}|${x[2]}">${x[0]} ${x[1]}</button>`).join('')}</div><button class="btn btn-primary btn-block" data-rt="add">＋ 自分で追加する</button>`;
    const vW = full && !editing && rtView !== null ? rtView : tW,
      preview = vW !== tW;
    const list = editing ? regd : regd.filter((r) => rtOn(r, vW)),
      varies = regd.some((r) => rtDays(r));
    const dn = preview ? new Set() : rtDone(tS),
      st = rtStat(tS),
      pct = st.total ? Math.round((st.done / st.total) * 100) : 0,
      all = st.total > 0 && st.done === st.total;
    const bands = RT_BANDS.filter((b) => list.some((r) => (r.band || 'any') === b[0])),
      multi = bands.length > 1;
    const head = `<div class="rt-head"><div><div class="rt-count"><b>${st.done}</b> / ${st.total}</div><div class="rt-msg">${!st.total ? '今日はお休みです' : all ? '🎉 今日は全部できました！' : 'あと' + (st.total - st.done) + '個'}</div></div><div class="rt-streak">🔥 ${rtStreak()}日</div></div><div class="hr-bar"><div style="width:${pct}%"></div></div>`;
    let h = preview ? '' : head;
    if (full && !editing)
      h += `<div class="rt-wd">${RT_ORDER.map((n) => `<button type="button" class="${n === vW ? 'on' : ''}" data-rt-view="${n}" aria-pressed="${n === vW}">${RT_W[n]}<small>${n === tW ? '今日' : regd.filter((r) => rtOn(r, n)).length + '個'}</small></button>`).join('')}</div>`;
    if (preview)
      h += `<div class="rt-pv"><b>${RT_W[vW]}曜日のリスト</b><button type="button" class="hm-more" data-rt-view="${tW}">今日に戻る ›</button></div>`;
    if (!list.length)
      h += `<div class="hm-empty">${preview ? 'この曜日' : '今日'}のやることはありません</div>`;
    bands.forEach((b) => {
      if (multi) h += `<div class="rt-band">${b[1]} ${b[2]}</div>`;
      h += `<div class="rt-grid" style="${multi ? '' : 'margin-top:10px'}">${list
        .filter((r) => (r.band || 'any') === b[0])
        .map(
          (r) =>
            `<button type="button" ${preview ? 'disabled' : ''} class="rt-tile ${preview ? 'pv' : ''} ${dn.has(r.id) ? 'on' : ''} ${editing ? 'edit' : ''}" data-rt="${r.id}"><span class="rt-ic">${esc(r.icon || '✅')}</span><span class="rt-nm">${esc(r.name)}${editing || varies ? `<small class="rt-dl">${rtDaysLabel(r)}</small>` : ''}</span>${preview ? '' : `<span class="rt-ck">${editing ? '✎' : dn.has(r.id) ? '✓' : ''}</span>`}</button>`
        )
        .join('')}</div>`;
    });
    if (full && !editing && !preview) {
      const W = DOWN;
      h += `<div class="rt-week">${[6, 5, 4, 3, 2, 1, 0]
        .map((i) => {
          const d = rtDay(i),
            s2 = rtStat(d),
            p = s2.total ? Math.round((s2.done / s2.total) * 100) : 0;
          return `<div class="rt-day ${s2.total && s2.done === s2.total ? 'full' : ''} ${s2.total ? '' : 'off'} ${i === 0 ? 'today' : ''}"><div class="rt-dbar"><div style="height:${p}%"></div></div><small>${W[new Date(d + 'T00:00:00').getDay()]}</small></div>`;
        })
        .join('')}</div>
        <div class="hm-sub" style="margin:6px 0 0">過去7日間の達成率（濃い色＝全部できた日）</div>`;
    }
    return h;
  }
  function rtRerender() {
    if (currentPage === 'home') renderHome();
    else if (currentPage === 'routine') renderRoutinePage();
  }
  function renderRoutinePage() {
    const el = gid('routineArea');
    if (!el) return;
    el.innerHTML = `<div class="card"><div class="rt-top"><div class="hm-date" style="font-size:18px;margin:0;white-space:nowrap">✅ 毎日やること</div>${rtList().length ? `<div class="rt-tools"><button type="button" class="btn btn-secondary btn-sm" data-rt="edit">${rtEdit ? '✔ 完了' : '✏️ 編集'}</button><button type="button" class="btn btn-primary btn-sm" data-rt="add">＋ 追加</button></div>` : ''}</div>${rtEdit && rtList().length ? '<div class="hm-sub" style="margin:0 0 8px">直したい項目をタップしてください</div>' : ''}${routineHtml(true)}</div><div class="hm-sub" style="padding:0 4px">「タスク」とは別のリストです。毎日でも、決まった曜日だけでも登録できます。日付が変わると、その日の曜日のリストに自動で切り替わり、チェックも最初に戻ります。</div>`;
    el.onclick = (e) => {
      const t = e.target.closest('button');
      if (t) rtClick(t, false);
    };
  }
  function rtClick(t, onHome) {
    const d = t.dataset;
    if (d.rtView !== undefined) {
      const n = Number(d.rtView);
      rtView = n === rtDow(todayStr()) ? null : n;
      rtRerender();
      return;
    }
    if (d.hm === 'rtpage') {
      rtView = null;
      navigateTo('routine');
      return;
    }
    if (d.rtStarter) {
      const [icon, name, band] = d.rtStarter.split('|');
      rtList().push({ id: uid(), name, icon, band, created: todayStr() });
      saveState();
      rtRerender();
      return;
    }
    if (d.rt === 'add') {
      rtModal(null);
      return;
    }
    if (d.rt === 'edit') {
      rtEdit = !rtEdit;
      rtRerender();
      return;
    }
    if (d.rt) {
      if (rtEdit && !onHome) {
        rtModal(d.rt);
        return;
      }
      const tS = todayStr();
      rtList();
      const cur = new Set(state.routineLog[tS] || []);
      cur.has(d.rt) ? cur.delete(d.rt) : cur.add(d.rt);
      state.routineLog[tS] = [...cur];
      const cut = rtDay(120);
      Object.keys(state.routineLog).forEach((k) => {
        if (k < cut) delete state.routineLog[k];
      });
      saveState();
      rtRerender();
    }
  }
  function rtModal(id) {
    const r = id ? rtList().find((x) => x.id === id) : null;
    const rest = r ? [] : RT_STARTERS.filter((x) => !rtList().some((y) => y.name === x[1]));
    openModal(
      r ? 'ルーティンを編集' : '毎日やることを追加',
      `<div class="form-group"><label class="form-label">くり返す曜日</label><div class="rt-quick"><button type="button" class="sh-chip" data-rt-q="0123456">毎日</button><button type="button" class="sh-chip" data-rt-q="12345">平日</button><button type="button" class="sh-chip" data-rt-q="06">土日</button></div><div class="rt-dsel">${RT_ORDER.map((n) => `<button type="button" data-rt-d="${n}">${RT_W[n]}</button>`).join('')}</div></div>${rest.length ? `<div class="form-group"><label class="form-label">よくある例（タップすると上の曜日で追加）</label><div class="tpl-list">${rest.map((x) => `<button type="button" class="sh-chip" data-rt-pick="${x[0]}|${x[1]}|${x[2]}">${x[0]} ${x[1]}</button>`).join('')}</div></div><div class="rt-or">または自分で作る</div>` : ''}<div class="form-group"><label class="form-label">やること</label><input type="text" id="rtName" class="form-control" value="${r ? esc(r.name) : ''}" placeholder="例：水を飲む、英単語10個"></div>
      <div class="form-group"><label class="form-label">アイコン（絵文字）</label><input type="text" id="rtIcon" class="form-control" maxlength="4" value="${r ? esc(r.icon || '') : '✅'}"><div class="tpl-list" style="margin-top:6px">${['💧', '🦷', '📖', '🏃', '🛏️', '💊', '🧘', '🍳', '📝', '🧹', '☀️', '🎧'].map((e) => `<button type="button" class="sh-chip" data-emo="${e}">${e}</button>`).join('')}</div></div>
      <div class="form-group"><label class="form-label">時間帯</label><select id="rtBand" class="form-control">${RT_BANDS.map((b) => `<option value="${b[0]}" ${(r ? r.band || 'any' : 'any') === b[0] ? 'selected' : ''}>${b[1]} ${b[2]}</option>`).join('')}</select></div>
      <button class="btn btn-primary btn-block" id="rtSave">保存</button>${r ? '<button class="btn btn-block" id="rtDel" style="margin-top:8px;background:#fee2e2;color:#b91c1c">削除</button>' : ''}`
    );
    let sel = new Set(
      r
        ? rtDays(r) || [0, 1, 2, 3, 4, 5, 6]
        : rtView !== null && currentPage === 'routine'
          ? [rtView]
          : [0, 1, 2, 3, 4, 5, 6]
    );
    const paintDays = () => {
      const k = [...sel].sort().join('');
      document.querySelectorAll('[data-rt-d]').forEach((b) => {
        const on = sel.has(Number(b.dataset.rtD));
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on);
      });
      document.querySelectorAll('[data-rt-q]').forEach((b) => b.classList.toggle('on', b.dataset.rtQ === k));
    };
    const pickDays = () => {
      if (!sel.size) {
        alert('曜日を1つ以上選んでください');
        return null;
      }
      return sel.size === 7 ? [] : [...sel].sort();
    };
    document.querySelectorAll('[data-rt-d]').forEach((b) =>
      b.addEventListener('click', () => {
        const n = Number(b.dataset.rtD);
        sel.has(n) ? sel.delete(n) : sel.add(n);
        paintDays();
      })
    );
    document.querySelectorAll('[data-rt-q]').forEach((b) =>
      b.addEventListener('click', () => {
        sel = new Set([...b.dataset.rtQ].map(Number));
        paintDays();
      })
    );
    paintDays();
    document.querySelectorAll('[data-rt-pick]').forEach((b) =>
      b.addEventListener('click', () => {
        const [icon, name, band] = b.dataset.rtPick.split('|'),
          days = pickDays();
        if (!days) return;
        rtList().push({ id: uid(), name, icon, band, days, created: todayStr() });
        saveState();
        rtRerender();
        b.disabled = true;
        b.textContent = '✓ ' + name + ' 追加済み';
        b.style.opacity = '.55';
      })
    );
    document.querySelectorAll('[data-emo]').forEach((b) =>
      b.addEventListener('click', () => {
        gid('rtIcon').value = b.dataset.emo;
      })
    );
    gid('rtSave').onclick = () => {
      const name = gid('rtName').value.trim();
      if (!name) {
        alert('やることを入力してください');
        return;
      }
      const days = pickDays();
      if (!days) return;
      const d = {
        name,
        days,
        icon: gid('rtIcon').value.trim() || '✅',
        band: gid('rtBand').value,
      };
      if (r) Object.assign(r, d);
      else rtList().push({ id: uid(), created: todayStr(), ...d });
      saveState();
      closeModal();
      rtRerender();
    };
    if (r)
      gid('rtDel').onclick = () => {
        state.routines = rtList().filter((x) => x.id !== r.id);
        saveState();
        closeModal();
        rtRerender();
      };
  }

  // ===== 今日の画面 =====
  function renderHome() {
    const el = gid('homeArea');
    if (!el) return;
    const now = new Date(),
      tS = fmtDate(now),
      dow = now.getDay(),
      W = DOWN;
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const lim = Number(state.settings.reminderDays ?? 3),
      parts = [];
    let hk = 'top';
    const h = { push: (x) => parts.push([hk, x]) }; // hk＝今作っている項目の名前
    h.push(
      `<div class="hm-date">${now.getMonth() + 1}月${now.getDate()}日（${W[dow]}）</div><div class="hm-sub row"><span>今日やることのまとめです</span><button class="hm-more" data-hm="edit">表示を編集 ›</button></div>`
    );

    if (np.on && np.err)
      h.push(
        `<div class="hm-bk warn">🔔 ${esc(npErrText())}<br><button class="btn btn-secondary btn-sm" data-hm="notify">通知の設定を開く</button></div>`
      );

    hk = 'vac';
    h.push(vacCard(false));
    hk = 'count';
    h.push(cdStrip());
    hk = 'quick';
    h.push(
      `<div class="hm-quick"><button class="btn btn-primary" data-hm="add">＋ 予定を追加</button><button class="btn btn-secondary" data-hm="cal">📅 カレンダー</button>${activeJobs().length && menuOn('salary') && isShown('homeShift') ? '<button class="btn btn-secondary" style="grid-column:1/-1" data-hm="shift">💼 シフト登録</button>' : ''}</div>`
    );
    hk = 'punch';
    if (menuOn('salary')) {
      const yd = fmtDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)),
        d3 = fmtDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 3)),
        isShift = (e) => e.jobId && e.startTime && e.endTime && jobById(e.jobId),
        today = state.events.filter(
          (e) =>
            isShift(e) &&
            (e.date === tS || (e.date === yd && e.endTime <= e.startTime && !(e.act && e.act.out)))
        ),
        left = state.events.filter(
          (e) => isShift(e) && e.date >= d3 && e.date < tS && !today.includes(e) && !e.act
        );
      const row = (e) => {
        const j = jobById(e.jobId),
          c = shiftPay(e, j),
          f = c.eff,
          a = e.act || {};
        const st = !f
          ? `予定 ${e.startTime}〜${e.endTime}`
          : f.absent
            ? '<span class="ac-bad">当欠</span>'
            : `${a.in || '--:--'}〜${a.out || ''}${effText(f) ? `　<span class="${f.late || f.early ? 'ac-bad' : 'ac-ok'}">${effText(f)}</span>` : ''}`;
        const btn = !f
          ? `<button class="btn btn-primary btn-sm" data-pin="${e.id}">出勤した</button><button class="btn btn-secondary btn-sm" data-pc="${e.id}">記録する</button>`
          : !f.absent && !a.out
            ? `<button class="btn btn-primary btn-sm" data-pout="${e.id}">退勤した</button><button class="btn btn-secondary btn-sm" data-pc="${e.id}">直す</button>`
            : `<button class="btn btn-secondary btn-sm" data-pc="${e.id}">直す</button>`;
        return `<div class="pc-r"><i class="jb-dot" style="background:${j.color || '#f59e0b'}"></i><div class="pc-m"><b>${esc(j.name)}${e.date !== tS ? `<small>（${mdw(e.date)}から）</small>` : ''}</b><small>${st}${f && !f.absent && a.out ? `・${yen(c.total)}` : ''}</small></div><div class="pc-b">${btn}</div></div>`;
      };
      if (today.length || left.length)
        h.push(
          `<div class="card"><div class="hm-tt"><b class="hm-h">${icon('clock')}今日のシフト</b></div>${today.map(row).join('')}${
            left.length
              ? `<div class="pc-l">まだ記録していないシフト</div>${left
                  .map((e) => {
                    const j = jobById(e.jobId);
                    return `<div class="pc-r"><i class="jb-dot" style="background:${j.color || '#f59e0b'}"></i><div class="pc-m"><b>${esc(j.name)}</b><small>${mdw(e.date)}　予定 ${e.startTime}〜${e.endTime}</small></div><div class="pc-b"><button class="btn btn-secondary btn-sm" data-pc="${e.id}">記録する</button></div></div>`;
                  })
                  .join('')}`
              : ''
          }</div>`
        );
    }
    hk = 'wall';
    (function () {
      const yr = now.getFullYear(),
        defs = wallDefsForYear(yr);
      if (!defs || !(state.jobs.length || (state.otherIncomes || []).length) || !menuOn('salary')) return;
      const yi = calcYearIncome(yr),
        sel = defs.filter((w) => (state.settings.selectedWalls || []).includes(w.id));
      const st = sel.map((w) => {
        const v = wallVal(w, yr, yi.wage, yi.trans, yi.o);
        return { w, v, pct: (v / w.amount) * 100, remain: w.amount - v };
      });
      const over = st.filter((x) => x.remain < 0).sort((a, b) => b.w.amount - a.w.amount);
      const near = st.filter((x) => x.remain >= 0 && x.pct >= 85).sort((a, b) => a.w.amount - b.w.amount);
      const mLeft = 12 - now.getMonth();
      if (over.length)
        h.push(
          `<div class="hm-bk" style="background:#fee2e2;color:#991b1b;border:1px solid #fca5a5">🚨 <b>${esc(over[0].w.label)}</b>を${yen(-over[0].remain)}超えています（${yr}年の見込み）。<br><small>扶養や税金への影響は、家族・勤務先・自治体で必ず確認してください。</small></div>`
        );
      if (near.length) {
        const n = near[0];
        h.push(
          `<div class="hm-bk warn">⚠️ <b>${esc(n.w.label)}</b>まであと<b>${yen(n.remain)}</b>（${Math.round(n.pct)}%）<br><small>${mLeft}か月で割ると 月あたり約${yen(Math.floor(n.remain / mLeft))}まで。<button class="hm-more" data-hm="salary" style="margin-left:4px">壁を確認 ›</button></small></div>`
        );
      }
    })();
    hk = 'top';
    if (state.settings.demo)
      h.push(
        `<div class="hm-bk demo-bk"><b>👀 お試しデータを表示中です</b><br><small>時間割・シフト・予定などは見本です。自由に触ってみてください。</small><div class="demo-b"><button class="btn btn-primary btn-sm" data-hm="demoEnd">消して自分で始める</button><button class="btn btn-secondary btn-sm" data-hm="demoKeep">このまま使う</button></div></div>`
      );
    if (!state.settings.userType)
      h.push(
        `<div class="hm-bk" style="background:var(--primary-light);border:1px solid var(--border)">👤 学生・社会人などのタイプを選ぶと、メニューを合わせられます。<br><button class="btn btn-primary btn-sm" data-hm="setup" style="margin-top:6px">タイプを選ぶ</button> ${FIRST_RUN ? '' : '<button class="btn btn-secondary btn-sm" data-hm="setupx" style="margin-top:6px">このまま使う（大学生）</button>'}</div>`
      );
    hk = 'routine';
    if (menuOn('routine'))
      h.push(
        `<div class="card"><div class="hm-tt"><b class="hm-h">${icon('routine')}毎日やること</b><button class="hm-more" data-hm="rtpage">管理 ›</button></div>${routineHtml(false)}</div>`
      );

    hk = 'trip';
    const tm1 = fmtDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)),
      trips = tripsOn(tS),
      left = trips.some((t) => (calcTrip(t).leave ?? -1) >= nowMin),
      tripRow = (t, i, today) => {
        const c = calcTrip(t),
          lg = t.legs[t.legs.length - 1] || {},
          ride = t.legs.findIndex((l) => MODES[l.mode].timed),
          rl = ride < 0 ? null : t.legs[ride],
          cl = goalClass(t, today ? dow : (dow + 1) % 7);
        return `<div class="hm-row ${i ? '' : 'first'} ${today && c.leave != null && c.leave < nowMin ? 'hm-past' : ''}"><div class="hm-time">${esc(goalName(t))}${goalTime(t) ? `<br>${goalTime(t)}` : ''}</div><div class="hm-main"><div class="tr-t">${c.wake != null ? `<span><small>⏰ 起床</small><b>${hm(c.wake)}</b></span>` : ''}<span><small>🚪 出発</small><b>${hm(c.leave)}</b></span>${rl ? `<span><small>${MODES[rl.mode].i} ${MODES[rl.mode].n}</small><b>${hm(c.dep[ride])}</b></span>` : ''}</div>${rl && (rl.line || rl.from) ? `<small>${esc([rl.line, rl.from && rl.from + '発'].filter(Boolean).join('　'))}</small>` : ''}<small>${cl ? `🎓 ${esc(cl.name)}　` : ''}🎯 ${esc(lg.to || t.goal.place || '')} ${hm(c.end)}着</small>${t.ev && t.ev.startTime ? `<small>📅 ${esc(t.ev.title)} ${t.ev.startTime}${t.ev.endTime ? '〜' + t.ev.endTime : ''}</small>` : ''}${t.warn ? `<small class="hm-soon">⚠️ ${esc(t.warn)}</small>` : ''}</div></div>`;
      },
      tripCard = (title, L, today) =>
        `<div class="card"><div class="hm-tt"><b class="hm-h">${icon('commute')}${title}</b><button class="hm-more" data-hm="commute">開く ›</button></div>${L.map((t, i) => tripRow(t, i, today)).join('')}</div>`,
      next = left ? [] : tripsOn(tm1);
    if (next.length) h.push(tripCard('明日の移動', next, false));
    if (trips.length) h.push(tripCard('今日の移動', trips, true));

    hk = 'class';
    const cs = classesOn(tS),
      cnote = dayNote(tS);
    if (menuOn('timetable'))
      h.push(
        `<div class="card"><div class="hm-tt"><b class="hm-h">${icon('timetable')}今日の授業</b><span><button class="hm-more" data-hm="dayc">休講・変更</button>　<button class="hm-more" data-hm="tt">時間割 ›</button></span></div>${cnote ? `<div class="dc-n">${esc(cnote)}</div>` : ''}${cs.length ? cs.map((x, i) => `<div class="hm-row ${i ? '' : 'first'}"><div class="hm-time">${x.p}限 ${esc(x.time)}</div><div class="hm-main"><b>${esc(x.c.name)}</b>${x.c.room ? `<small>${esc(x.c.room)}</small>` : ''}</div></div>`).join('') : cnote ? '' : '<div class="hm-empty">今日の授業はありません</div>'}</div>`
      );

    hk = 'event';
    const evCard = (title, evs, none) =>
      `<div class="card"><div class="hm-tt"><b class="hm-h">${icon('calendar')}${title}</b><span class="text-muted">${evs.length}件</span></div>${
        evs.length
          ? evs
              .map((it, i) => {
                const ev = it.ev,
                  job = ev.jobId ? state.jobs.find((j) => j.id === ev.jobId) : null;
                let pay = '';
                if (job && ev.startTime && ev.endTime) {
                  const c = shiftPay(ev, job);
                  pay = `実働${c.workHours.toFixed(2).replace(/\.00$/, '')}h・${yen(c.total)}`;
                }
                const tm = ev.startTime
                  ? ev.endTime
                    ? ev.startTime + '〜' + ev.endTime
                    : ev.startTime
                  : '終日';
                return `<div class="hm-row ${i ? '' : 'first'}"><button class="check-circle ${ev.done ? 'checked' : ''}" data-h-ev="${ev.id}">${ev.done ? '✓' : ''}</button><div class="hm-time">${esc(tm)}</div><div class="hm-main ${ev.done ? 'hm-past' : ''}">${it.isTarget ? '🎯 ' : ''}${esc(ev.title)}<small>${esc(ev.category || '予定')}${pay ? '・<span style="color:#ef4444;font-weight:700">' + pay + '</span>' : ''}</small></div></div>`;
              })
              .join('')
          : `<div class="hm-empty">${none}</div>`
      }</div>`;
    h.push(evCard('今日の予定', getEventsForDate(tS), '今日の予定はありません'));

    hk = 'tomorrow';
    h.push(
      evCard(
        `明日の予定<small class="text-muted">${mdw(tm1)}</small>`,
        getEventsForDate(tm1),
        '明日の予定はありません'
      )
    );

    hk = 'task';
    const todayD = new Date(tS + 'T00:00:00'),
      tasks = [];
    state.events.forEach((ev) => {
      if (ev.done || ev.jobId || (ev.cd && isShown('count'))) return;
      const d = Math.round((new Date(ev.date + 'T00:00:00') - todayD) / 86400000);
      if (d === 1 && !homeOff('tomorrow')) return; // 「明日の予定」に出しているので、ここには出さない
      if (d !== 0 && d <= lim && d >= -14)
        tasks.push({ kind: 'ev', id: ev.id, title: ev.title, diff: d, tag: ev.category || '予定' });
    });
    state.shopping.forEach((it) => {
      if (it.done || !it.date) return;
      const d = Math.round((new Date(it.date + 'T00:00:00') - todayD) / 86400000);
      if (d <= lim && d >= -14)
        tasks.push({ kind: 'sh', id: it.id, title: it.title, diff: d, tag: '準備・買い物' });
    });
    tasks.sort((a, b) => a.diff - b.diff);
    if (tasks.length)
      h.push(
        `<div class="card"><div class="hm-tt"><b class="hm-h">${icon('clock')}期限が近い・過ぎたタスク</b><span class="text-muted">${tasks.length}件</span></div>${tasks
          .slice(0, 8)
          .map(
            (t, i) =>
              `<div class="hm-row ${i ? '' : 'first'}"><button class="check-circle" data-h-${t.kind}="${t.id}"></button><div class="hm-main">${esc(t.title)}<small>${esc(t.tag)}・<span class="${t.diff < 0 ? 'hm-late' : 'hm-soon'}">${t.diff < 0 ? '期限切れ（' + -t.diff + '日前）' : 'あと' + t.diff + '日'}</span></small></div></div>`
          )
          .join('')}</div>`
      );

    hk = 'work';
    if ((state.jobs.length || (state.otherIncomes || []).length) && menuOn('salary')) {
      const dd = (now.getDay() + 6) % 7,
        a = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dd),
        b = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 6),
        A = fmtDate(a),
        B = fmtDate(b);
      let hrs = 0;
      state.events.forEach((ev) => {
        if (!ev.jobId || !ev.startTime || !ev.endTime || ev.date < A || ev.date > B) return;
        const job = state.jobs.find((j) => j.id === ev.jobId);
        if (job) hrs += shiftPay(ev, job).workHours;
      });
      const fh = (x) => {
        const m = Math.round(x * 60);
        return Math.floor(m / 60) + '時間' + (m % 60 ? (m % 60) + '分' : '');
      };
      const yi = calcYearIncome(now.getFullYear()),
        left = siLimit() - yi.si;
      h.push(`<div class="card"><div class="hm-tt"><b class="hm-h">${icon('salary')}${state.jobs.length ? 'バイト' : '収入'}</b><button class="hm-more" data-hm="salary">詳しく ›</button></div>
        ${!state.jobs.length ? '' : `<div class="hm-row first"><div class="hm-main">今週の労働時間 <b>${fh(hrs)}</b><small>週20時間の目安まで ${hrs >= 20 ? '<span class="hm-late">超えています</span>' : 'あと' + fh(20 - hrs)}</small></div></div>`}
        <div class="hm-row"><div class="hm-main">${now.getFullYear()}年の見込み収入 <b>${yen(yi.cash)}</b>${yi.o.rest ? `<small>うちバイト以外 ${yen(yi.o.rest)}</small>` : ''}<small>${siLimit() / 10000}万円（社会保険の扶養）まで ${left > 0 ? 'あと' + yen(left) : '<span class="hm-late">超えています</span>'}</small></div></div></div>`);
    }
    hk = 'record';
    (function () {
      const ym = tS.slice(0, 7),
        jobsOn = state.jobs.length && menuOn('salary');
      let items = [];
      let mh = 0,
        mw = 0,
        mWork = 0,
        mn = 0,
        mPast = 0;
      if (jobsOn)
        state.events.forEach((ev) => {
          if (!ev.jobId || !ev.startTime || !ev.endTime || ev.date.slice(0, 7) !== ym) return;
          const job = state.jobs.find((j) => j.id === ev.jobId);
          if (!job) return;
          const c = shiftPay(ev, job);
          mn++;
          mWork += c.total;
          if (ev.date <= tS) {
            mPast++;
            mh += c.workHours;
            mw += c.total;
          }
        });
      const goal = Number(state.settings.monthGoal || 0),
        fh = (x) => {
          const m = Math.round(x * 60);
          return Math.floor(m / 60) + '時間' + (m % 60 ? (m % 60) + '分' : '');
        };
      if (jobsOn) {
        const pct = goal ? Math.min(100, Math.round((mw / goal) * 100)) : 0;
        const msg = !goal
          ? ''
          : mw >= goal
            ? '🎉 目標達成！おつかれさま'
            : pct >= 70
              ? '🔥 あと少し！'
              : pct >= 30
                ? '👍 いいペース'
                : '';
        items.push(
          `<div class="hm-row first"><div class="hm-main">${now.getMonth() + 1}月に働いた分 <b>${yen(mw)}</b>（${fh(mh)}・${mPast}回）<small>月末までの予定を含めると ${yen(mWork)}（${mn}回）</small>${goal ? `<div class="progress-bg" style="margin-top:6px"><div class="progress-fill" style="width:${pct}%"></div></div><small>目標 ${yen(goal)} の ${pct}% ${msg}</small>` : ''}</div><button class="hm-more" data-hm="goal">${goal ? '目標変更' : '目標を決める'}</button></div>`
        );
      }
      // 連続出席
      const recs = [];
      Object.values(state.timetable || {}).forEach((c) => {
        if (c && c.attendance)
          Object.values(c.attendance).forEach((r) => {
            if (r && r.status && r.date) recs.push(r);
          });
      });
      recs.sort((a, b) => a.date.localeCompare(b.date));
      let streak = 0;
      for (let k = recs.length - 1; k >= 0; k--) {
        if (['present', 'late', 'other_p'].includes(recs[k].status)) streak++;
        else if (['absent', 'other_a'].includes(recs[k].status)) break;
      }
      const mr = recs.filter((r) => r.date.slice(0, 7) === ym),
        mp = mr.filter((r) => ['present', 'late', 'other_p'].includes(r.status)).length;
      if (recs.length && menuOn('timetable'))
        items.push(
          `<div class="hm-row ${items.length ? '' : 'first'}"><div class="hm-main">🎓 連続出席 <b>${streak}回</b>${streak >= 5 ? ' 🔥' : ''}<small>今月の出席率 ${mr.length ? Math.round((mp / mr.length) * 100) + '%（' + mp + '/' + mr.length + '回）' : 'まだ記録なし'}</small></div></div>`
        );
      const rs = typeof rtStreak === 'function' ? rtStreak() : 0;
      if (rs > 0 && menuOn('routine'))
        items.push(
          `<div class="hm-row ${items.length ? '' : 'first'}"><div class="hm-main">✅ 毎日やること <b>${rs}日連続</b>達成中 🔥</div></div>`
        );
      if (items.length)
        h.push(
          `<div class="card"><div class="hm-tt"><b class="hm-h">${icon('sprout')}今月のがんばり・記録</b></div>${items.join('')}</div>`
        );
    })();
    hk = 'end';
    // バックアップのお知らせ（設定した日数が過ぎたときだけ、いちばん下に表示）
    const bd = Number(state.settings.backupDays ?? 7);
    if (!state.settings.firstSeen) {
      state.settings.firstSeen = tS;
      saveState();
    }
    const baseD = state.settings.lastBackup
      ? new Date(state.settings.lastBackup)
      : new Date(state.settings.firstSeen + 'T00:00:00');
    const bAge = Math.floor((Date.now() - baseD.getTime()) / 86400000);
    if (bd > 0 && bAge >= bd && state.settings.backupSnooze !== tS)
      h.push(
        `<div class="hm-bk warn">📦 ${state.settings.lastBackup ? '最後のバックアップから' : '使い始めて'}${bAge}日たちました。機種変更やデータ削除に備えて、書き出しておきましょう。<br><button class="btn btn-primary btn-sm" data-hm="backup">ファイルに保存</button> <button class="btn btn-secondary btn-sm" data-hm="snooze">今日はあとで</button></div>`
      );
    el.innerHTML = ['top']
      .concat(
        homeOrder().filter((k) => !homeOff(k)),
        'end'
      )
      .map((k) =>
        parts
          .filter((p) => p[0] === k)
          .map((p) => p[1])
          .join('')
      )
      .join('');
    el.onclick = (e) => {
      if (cdClick(e)) return;
      const t = e.target.closest('button');
      if (!t) return;
      const d = t.dataset;
      if (d.rt || d.rtStarter || d.hm === 'rtpage') {
        rtClick(t, true);
        return;
      }
      if (d.hm === 'notify') {
        openNotify();
        return;
      }
      if (d.hm === 'edit') {
        openHomeEdit();
        return;
      }
      // 出勤・退勤：「今」の時刻で記録
      if (d.pin || d.pout) {
        const ev = state.events.find((x) => x.id === (d.pin || d.pout));
        if (!ev) return;
        ev.act = { ...(ev.act && !ev.act.absent ? ev.act : {}), [d.pin ? 'in' : 'out']: nowHM() };
        saveState();
        renderHome();
        toast(d.pin ? `${ev.act.in} に出勤を記録しました` : `${ev.act.out} に退勤を記録しました`);
        return;
      }
      if (d.pc) {
        openPunch(d.pc);
        return;
      }
      if (d.hm === 'dayc') {
        openDayClass(tS);
        return;
      }
      if (d.hm === 'demoEnd' && state.settings.demo) {
        if (!confirm('お試しデータを消して、最初から始めますか？\nお試し中に入れた内容も消えます。')) return;
        localStorage.removeItem(STORAGE_KEY);
        location.reload();
        return;
      }
      if (d.hm === 'demoKeep') {
        delete state.settings.demo;
        saveState();
        renderHome();
        toast('お試しデータをそのまま使います');
        return;
      }
      if (d.hm === 'setup') {
        openSetup(FIRST_RUN);
        return;
      }
      if (d.hm === 'setupx') {
        state.settings.userType = 'univ';
        saveState();
        renderHome();
        return;
      }
      if (d.hm === 'snooze') {
        state.settings.backupSnooze = tS;
        saveState();
        renderHome();
        return;
      }
      if (d.hm === 'backup') backupFile();
      else if (d.hm === 'add') {
        selectedDate = tS;
        openEventModal(null);
      } else if (d.hm === 'cal') {
        selectedDate = tS;
        calYear = now.getFullYear();
        calMonth = now.getMonth();
        navigateTo('calendar');
      } else if (d.hm === 'shift') openShift();
      else if (d.hm === 'tt') navigateTo('timetable');
      else if (d.hm === 'salary') navigateTo('salary');
      else if (d.hm === 'goal') {
        openModal(
          '今月の目標金額',
          `<div class="form-group"><label class="form-label">1か月に稼ぎたい金額（円）</label><input type="number" inputmode="numeric" id="goalIn" class="form-control" value="${state.settings.monthGoal || ''}" placeholder="例: 80000"></div><p class="text-muted" style="margin-bottom:10px">空欄で保存すると目標なしになります。</p><button class="btn btn-primary btn-block" id="goalSave">保存</button>`
        );
        gid('goalSave').addEventListener('click', () => {
          state.settings.monthGoal = Math.max(0, Number(gid('goalIn').value) || 0);
          saveState();
          closeModal();
          renderHome();
        });
      } else if (d.hm === 'commute' && cmPage()) navigateTo('custom', cmPage().id);
      else if (d.hEv) {
        const ev = state.events.find((x) => x.id === d.hEv);
        if (ev) {
          ev.done = !ev.done;
          saveState();
          renderHome();
        }
      } else if (d.hSh) {
        const it = state.shopping.find((x) => x.id === d.hSh);
        if (it) {
          it.done = true;
          saveState();
          renderHome();
        }
      }
    };
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && currentPage === 'home') renderHome();
  });

  let soonAll = false;
  function renderReminders() {
    const banner = gid('reminderBanner');
    const daysLimit = Number(state.settings.reminderDays ?? 3);
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const alerts = [];

    Object.values(state.timetable || {}).forEach((cls) => {
      if (!cls || !cls.name) return;
      const st = calcAttendanceStats(cls.attendance, cls.maxAbsences);
      if (st.level === 'danger') {
        alerts.push({
          title: cls.name,
          date: `欠${st.absentCount}/${st.limit}`,
          diff: -99,
          type: '🚨授業',
          isClassWarn: true,
          isDanger: true,
        });
      } else if (st.level === 'caution') {
        alerts.push({
          title: cls.name,
          date: `欠${st.absentCount}/${st.limit}`,
          diff: -98,
          type: '⚠️授業',
          isClassWarn: true,
          isDanger: false,
        });
      }
    });

    state.events.forEach((ev) => {
      if (ev.done || (ev.cd && isShown('count'))) return; // 大事な予定は上のカードに出す
      [
        { d: ev.date, type: '締切/予定' },
        ...(ev.targetDate && ev.targetDate !== ev.date ? [{ d: ev.targetDate, type: '🎯目標' }] : []),
      ].forEach((check) => {
        const dt = new Date(check.d + 'T00:00:00');
        const diff = Math.round((dt - now) / 86400000);
        if (diff > daysLimit || diff < -14) return;
        if (ev.jobId && diff < 0) return;
        const vq = vacOn(check.d);
        if (vq && ev.title.includes(vq.name)) return; // 長期休暇は専用のカードに出す
        alerts.push({
          id: ev.id,
          title: ev.title,
          date: check.d,
          diff,
          type: check.type.startsWith('🎯')
            ? '目標日'
            : ev.jobId
              ? 'バイト'
              : ev.category === 'その他'
                ? '予定'
                : ev.category || '予定',
          time: ev.startTime ? ev.startTime + (ev.endTime ? '〜' + ev.endTime : '') : '',
          isClassWarn: false,
          isDanger: diff < 0,
        });
      });
    });

    alerts.sort((a, b) => a.diff - b.diff || (a.time || '').localeCompare(b.time || ''));
    if (!alerts.length || !isShown('soon')) {
      banner.style.display = 'none';
      return;
    }
    banner.style.display = 'block';
    const L = soonAll ? alerts : alerts.slice(0, 5),
      rel = (n) => (n < 0 ? `${-n}日すぎ` : n === 0 ? '今日' : n === 1 ? '明日' : `あと${n}日`);
    banner.innerHTML =
      `<div class="so-t"><b>もうすぐの予定</b><small>${alerts.length}件</small></div>` +
      L.map((a) =>
        a.isClassWarn
          ? `<div class="so-r"><div class="so-d ${a.isDanger ? 'ng' : 'wr'}">⚠</div><div class="so-m"><b>${esc(a.title)}</b><small>${a.isDanger ? '欠席が上限です' : 'あと1回の欠席で上限'}</small></div><span class="so-p ${a.isDanger ? 'ng' : 'wr'}">${esc(a.date)}</span></div>`
          : `<div class="so-r" data-so="${a.id}"><div class="so-d ${a.isDanger ? 'ng' : ''}">${Number(a.date.slice(8))}<small>${DOWN[new Date(a.date + 'T00:00:00').getDay()]}</small></div><div class="so-m"><b>${esc(a.title)}</b><small>${esc(a.type)}${a.time ? '　' + a.time : ''}</small></div>${a.isDanger ? `<button type="button" class="so-ok" data-sd="${a.id}">完了</button>` : ''}<span class="so-p ${a.isDanger ? 'ng' : ''}">${rel(a.diff)}</span></div>`
      ).join('') +
      (alerts.length > 5
        ? `<button type="button" class="sm-link" data-sm>${soonAll ? '少なく表示' : `ほか${alerts.length - 5}件を見る`}</button>`
        : '');
    banner.onclick = (e) => {
      const q = e.target.closest('[data-sd]'),
        w = e.target.closest('[data-so]');
      if (e.target.closest('[data-sm]')) {
        soonAll = !soonAll;
        renderReminders();
      } else if (q) {
        const ev = state.events.find((x) => x.id === q.dataset.sd);
        if (ev) {
          ev.done = true;
          saveState();
          renderCalendarPage();
          toast('完了にしました');
        }
      } else if (w) openEventModal(w.dataset.so);
    };
  }

  function renderSelectedDateList() {
    const st = gid('selectedDateTitle'),
      hn = window.mykaleHoliday(selectedDate);
    st.textContent = `${mdw(selectedDate)}の予定・ToDo`;
    if (hn) {
      const chip = document.createElement('span');
      chip.className = 'hol-chip';
      chip.textContent = '🎌 ' + hn;
      st.appendChild(chip);
    }
    const list = gid('selectedDateList');
    const items = getEventsForDate(selectedDate);
    gid('selectedDateCount').textContent = `${items.length}件`;
    renderSelectedClasses();
    if (!items.length) {
      list.innerHTML = `<div class="empty-state">この日の予定はありません</div>`;
      return;
    }
    list.innerHTML = items
      .map((it) => {
        const ev = it.ev;
        const timeStr = ev.startTime
          ? ev.endTime
            ? `${ev.startTime}〜${ev.endTime}`
            : `${ev.startTime}`
          : '終日';
        const job = ev.jobId ? state.jobs.find((j) => j.id === ev.jobId) : null;
        let shiftInfo = '';
        if (job && ev.startTime && ev.endTime) {
          const calc = shiftPay(ev, job);
          const brk = calc.breakMins > 0 ? `(休憩${calc.breakMins}分引)` : '';
          shiftInfo = `・実働${calc.workHours.toFixed(2).replace(/\.00$/, '')}h${brk} / ${yen(calc.total)}`;
        }
        return `<div class="task-item">
        <button class="check-circle ${ev.done ? 'checked' : ''}" data-toggle-ev="${ev.id}">${ev.done ? '✓' : ''}</button>
        <div class="task-body" data-edit-ev="${ev.id}" style="cursor:pointer;">
          <div class="task-title ${ev.done ? 'done' : ''}">
            ${it.isTarget ? '🎯[目標] ' : ''}${esc(ev.title)}
          </div>
          <div class="task-meta">
            <span class="tag-pill" style="background:${ev.color};color:${inkOn(ev.color)}">${esc(ev.category || '予定')}</span>
            <span>${timeStr}</span>
            ${ev.targetDate && !it.isTarget ? `<span>🎯目標:${ev.targetDate.slice(5)}</span>` : ''}
            ${it.isTarget ? `<span>締切:${ev.date.slice(5)}</span>` : ''}
            ${shiftInfo ? `<span style="color:#ef4444;font-weight:700;">${shiftInfo}</span>` : ''}
          </div>
        </div>
        <button class="nav-del-btn" data-del-ev="${ev.id}">🗑</button>
      </div>`;
      })
      .join('');

    list.querySelectorAll('[data-toggle-ev]').forEach((b) => {
      b.addEventListener('click', () => {
        const ev = state.events.find((x) => x.id === b.dataset.toggleEv);
        if (ev) {
          ev.done = !ev.done;
          saveState();
          renderCalendarPage();
        }
      });
    });
    list
      .querySelectorAll('[data-edit-ev]')
      .forEach((b) => b.addEventListener('click', () => openEventModal(b.dataset.editEv)));
    list.querySelectorAll('[data-del-ev]').forEach((b) => {
      b.addEventListener('click', () => {
        if (!confirm('この予定を削除しますか？')) return;
        state.events = state.events.filter((x) => x.id !== b.dataset.delEv);
        saveState();
        renderCalendarPage();
      });
    });
  }

  gid('calPrevBtn').addEventListener('click', () => {
    calMonth--;
    if (calMonth < 0) {
      calMonth = 11;
      calYear--;
    }
    renderCalendarPage();
  });
  gid('calNextBtn').addEventListener('click', () => {
    calMonth++;
    if (calMonth > 11) {
      calMonth = 0;
      calYear++;
    }
    renderCalendarPage();
  });
  gid('calTodayBtn').addEventListener('click', () => {
    const n = new Date();
    calYear = n.getFullYear();
    calMonth = n.getMonth();
    selectedDate = todayStr();
    renderCalendarPage();
  });
  gid('openAddEventBtn').addEventListener('click', () => openEventModal(null));

  function initMultiPicker() {
    const box = gid('evMulti'),
      hid = gid('evExtraDates');
    if (!box || !hid) return;
    const baseEl = gid('evDate');
    const sel = new Set();
    const b0 = new Date((baseEl.value || selectedDate) + 'T00:00:00');
    let cy = b0.getFullYear(),
      cm = b0.getMonth();
    const draw = () => {
      const f = new Date(cy, cm, 1).getDay(),
        n = new Date(cy, cm + 1, 0).getDate(),
        bd = baseEl.value;
      let h =
        `<div class="mp-head"><button type="button" data-mp="-1">◀</button><b>${cy}年${cm + 1}月</b><button type="button" data-mp="1">▶</button></div><div class="mp-grid">` +
        DOWN.map((d) => `<div class="mp-w">${d}</div>`).join('') +
        '<div></div>'.repeat(f);
      for (let d = 1; d <= n; d++) {
        const k = fmtDate(new Date(cy, cm, d));
        h += `<div class="mp-d ${k === bd ? 'mp-base' : sel.has(k) ? 'mp-on' : ''} ${isHoliday(k) ? 'mp-hol' : ''}" data-k="${k}">${d}</div>`;
      }
      const list = [...sel]
        .sort()
        .map((k) => Number(k.slice(5, 7)) + '/' + Number(k.slice(8)))
        .join('、');
      h += `</div><div class="mp-info">${sel.size ? '追加する日：' + list : '追加したい日をタップ（もう一度タップで解除）。上の日付は自動で含まれます。'}</div>`;
      box.innerHTML = h;
      hid.value = [...sel].join(',');
    };
    box.addEventListener('click', (e) => {
      const mp = e.target.closest('[data-mp]');
      if (mp) {
        cm += Number(mp.dataset.mp);
        if (cm < 0) {
          cm = 11;
          cy--;
        }
        if (cm > 11) {
          cm = 0;
          cy++;
        }
        draw();
        return;
      }
      const dk = e.target.closest('[data-k]');
      if (dk && dk.dataset.k !== baseEl.value) {
        sel.has(dk.dataset.k) ? sel.delete(dk.dataset.k) : sel.add(dk.dataset.k);
        draw();
      }
    });
    baseEl.addEventListener('change', () => {
      sel.delete(baseEl.value);
      draw();
    });
    draw();
  }

  function openEventModal(editId, cdNew) {
    const ev = editId ? state.events.find((x) => x.id === editId) : null;
    const selColor = ev ? ev.color : '#3b82f6';
    const jobOptions =
      `<option value="">勤務先なし（通常予定）</option>` +
      state.jobs
        .map(
          (j) =>
            `<option value="${j.id}" ${ev && ev.jobId === j.id ? 'selected' : ''}>${esc(j.name)}${j.status === 'retired' ? '(退職済)' : ''}</option>`
        )
        .join('');

    const html = `
      ${!ev && activeJobs().length ? '<button type="button" class="btn btn-secondary btn-block" id="evToShift" style="margin-bottom:12px">💼 バイトのシフトはこちら（時間と日付を選ぶだけ）</button>' : ''}
      <div class="form-group">
        <label class="form-label">よく使う予定（タップで入力）</label>
        <div id="evTplList" class="tpl-list"></div>
      </div>
      <div class="form-group">
        <label class="form-label">タイトル</label>
        <input type="text" id="evTitle" class="form-control" value="${ev ? esc(ev.title) : ''}" placeholder="例：バイト、英語レポート提出">
      </div>
      ${cdField(ev ? ev.cd : cdNew)}
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">メイン日付（締切日・予定日）</label>
          <input type="date" id="evDate" class="form-control" value="${ev ? ev.date : selectedDate}">
        </div>
        <div class="form-group">
          <label class="form-label">完了目標日（🎯計画日・任意）</label>
          <input type="date" id="evTargetDate" class="form-control" value="${ev ? ev.targetDate || '' : ''}">
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">開始時間（任意）</label>
          <input type="time" id="evStart" class="form-control" value="${ev ? ev.startTime || '' : ''}">
        </div>
        <div class="form-group">
          <label class="form-label">終了時間（任意）</label>
          <input type="time" id="evEnd" class="form-control" value="${ev ? ev.endTime || '' : ''}">
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">カテゴリ</label>
          <select id="evCategory" class="form-control">
            ${['バイト', '部活', '提出期限', '勉強', '遊び', 'その他'].map((c) => `<option value="${c}" ${(ev ? ev.category === c : cdNew && c === 'その他') ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">バイト勤務先連携</label>
          <select id="evJobId" class="form-control">${jobOptions}</select>
        </div>
      </div>
      ${ev ? `<div class="form-group" id="evActW"><span class="form-label">実際の勤務（あとから記録）</span>${actHtml(ev.act)}</div>` : ''}
      ${
        !ev
          ? `
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">連続日数で一括登録</label>
          <input type="number" id="evRepeatDays" class="form-control" value="1" min="1" max="31">
        </div>
        <div class="form-group">
          <label class="form-label">毎週くり返す回数</label>
          <input type="number" id="evWeekly" class="form-control" value="1" min="1" max="52">
        </div>
      </div>
      <div style="font-size:12px;color:var(--text-sub);margin:-4px 0 10px">毎週：メイン日付と同じ曜日に、指定した回数ぶん登録します（1＝くり返さない、最大52回）。</div>
      <div class="form-group">
        <label class="form-label">複数日を選んで追加</label>
        <input type="hidden" id="evExtraDates">
        <div id="evMulti" class="mp"></div>
      </div>`
          : ''
      }
      <div class="form-group">
        <label class="form-label">カラー</label>
        ${colorGrid('evColorGrid', selColor, 'data-color')}
      </div>
      <button class="btn btn-primary btn-block" id="saveEvBtn">${ev ? '更新する' : '登録する'}</button>
      <button class="btn btn-secondary btn-block" id="saveTplBtn" style="margin-top:8px">⭐ この内容をテンプレートに保存</button>
    `;

    openModal(ev ? '予定を編集' : cdNew ? '大事な予定を追加' : '予定・ToDo・シフトを追加', html);
    // 実際の勤務の欄（既存のシフトだけ）。勤務先がないときはかくす
    let evAct = null;
    if (ev && gid('evActW')) {
      const tmpEv = () => ({
          ...ev,
          startTime: gid('evStart').value,
          endTime: gid('evEnd').value,
        }),
        jobNow = () => jobById(gid('evJobId').value);
      evAct = actBind(gid('evActW'), tmpEv, jobNow);
      const vis = () => (gid('evActW').style.display = jobNow() ? '' : 'none');
      vis();
      gid('evJobId').addEventListener('change', vis);
    }
    initMultiPicker();
    bindCd(ev);
    const toShift = gid('evToShift');
    if (toShift) toShift.addEventListener('click', () => openShiftOn(gid('evDate').value));

    let chosenColor = selColor;
    const catSel = gid('evCategory');
    catSel.addEventListener('change', () => {
      if (catSel.value === 'バイト') setEvColor('#ef4444');
      else if (catSel.value === '部活') setEvColor('#8b5cf6');
      else if (catSel.value === '提出期限') setEvColor('#f97316');
      else if (catSel.value === '勉強') setEvColor('#10b981');
      else if (catSel.value === '遊び') setEvColor('#3b82f6');
    });
    function setEvColor(hex) {
      chosenColor = hex;
      document
        .querySelectorAll('#evColorGrid .color-dot')
        .forEach((d) => d.classList.toggle('selected', d.dataset.color === hex));
    }
    document
      .querySelectorAll('#evColorGrid .color-dot')
      .forEach((d) => d.addEventListener('click', () => setEvColor(d.dataset.color)));

    state.eventTemplates = Array.isArray(state.eventTemplates) ? state.eventTemplates : [];
    const drawTpl = () => {
      const box = gid('evTplList');
      box.innerHTML = state.eventTemplates.length
        ? state.eventTemplates
            .map(
              (t) =>
                `<span class="tpl-chip"><button type="button" data-tpl="${t.id}">${esc(t.name)}</button><button type="button" data-tpl-del="${t.id}" aria-label="削除">×</button></span>`
            )
            .join('')
        : '<span style="font-size:12px;color:var(--text-sub)">まだありません。入力後、下の「テンプレートに保存」で登録できます。</span>';
    };
    drawTpl();
    gid('evTplList').addEventListener('click', (e) => {
      const use = e.target.closest('[data-tpl]'),
        del = e.target.closest('[data-tpl-del]');
      if (del) {
        state.eventTemplates = state.eventTemplates.filter((t) => t.id !== del.dataset.tplDel);
        saveState();
        drawTpl();
        return;
      }
      if (!use) return;
      const t = state.eventTemplates.find((x) => x.id === use.dataset.tpl);
      if (!t) return;
      gid('evTitle').value = t.title;
      gid('evStart').value = t.startTime || '';
      gid('evEnd').value = t.endTime || '';
      gid('evCategory').value = t.category;
      gid('evJobId').value = state.jobs.some((j) => j.id === t.jobId) ? t.jobId : '';
      setEvColor(t.color || chosenColor);
    });
    gid('saveTplBtn').addEventListener('click', () => {
      const title = gid('evTitle').value.trim();
      if (!title) {
        alert('タイトルを入力してから保存してください');
        return;
      }
      const st = gid('evStart').value,
        en = gid('evEnd').value;
      state.eventTemplates.push({
        id: uid(),
        name: title + (st ? ' ' + st + (en ? '〜' + en : '') : ''),
        title,
        startTime: st,
        endTime: en,
        category: gid('evCategory').value,
        jobId: gid('evJobId').value,
        color: chosenColor,
      });
      if (state.eventTemplates.length > 12) state.eventTemplates.shift();
      saveState();
      drawTpl();
    });

    gid('saveEvBtn').addEventListener('click', () => {
      const title = gid('evTitle').value.trim();
      const baseDate = gid('evDate').value;
      if (!title || !baseDate) {
        alert('タイトルと日付を入力してください');
        return;
      }
      const targetDate = gid('evTargetDate').value;
      const startTime = gid('evStart').value;
      const endTime = gid('evEnd').value;
      const category = gid('evCategory').value;
      const jobId = gid('evJobId').value;

      if (category === 'バイト' && !jobId) {
        if (!confirm('勤務先が未選択のため、給料計算には反映されません。このまま保存しますか？')) return;
      }

      const { cd, cdk } = readCd() || { cd: '', cdk: '' };
      if (ev && evAct) {
        const a = evAct();
        if (a) ev.act = a;
        else delete ev.act;
      }
      if (ev) {
        Object.assign(ev, {
          cd,
          cdk,
          title,
          date: baseDate,
          targetDate,
          startTime,
          endTime,
          category,
          jobId,
          color: chosenColor,
        });
      } else {
        const dates = new Set([baseDate]);
        const weekly = Math.max(1, Math.min(52, Number(gid('evWeekly').value || 1)));
        const weeklyList = [];
        for (let i = 1; i < weekly; i++) {
          const dn = new Date(baseDate + 'T00:00:00');
          dn.setDate(dn.getDate() + 7 * i);
          let tg = targetDate;
          if (targetDate) {
            const tn = new Date(targetDate + 'T00:00:00');
            tn.setDate(tn.getDate() + 7 * i);
            tg = fmtDate(tn);
          }
          weeklyList.push({ date: fmtDate(dn), target: tg });
        }
        const repeat = Math.max(1, Math.min(31, Number(gid('evRepeatDays').value || 1)));
        const d0 = new Date(baseDate + 'T00:00:00');
        for (let i = 1; i < repeat; i++) {
          const dn = new Date(d0);
          dn.setDate(d0.getDate() + i);
          dates.add(fmtDate(dn));
        }
        (gid('evExtraDates').value || '').split(',').forEach((s) => {
          const tr = s.trim();
          if (/^\d{4}-\d{2}-\d{2}$/.test(tr)) dates.add(tr);
        });
        dates.forEach((dt) => {
          state.events.push({
            id: uid(),
            title,
            date: dt,
            targetDate,
            startTime,
            endTime,
            category,
            jobId,
            color: chosenColor,
            done: false,
            cd,
            cdk,
          });
        });
        weeklyList.forEach((w) => {
          if (dates.has(w.date)) return;
          state.events.push({
            id: uid(),
            title,
            date: w.date,
            targetDate: w.target,
            startTime,
            endTime,
            category,
            jobId,
            color: chosenColor,
            done: false,
            cd,
            cdk,
          });
        });
      }
      saveState();
      closeModal();
      renderCalendarPage();
      if (currentPage !== 'calendar') renderCurrentPage();
    });
  }

  // .ics Export
  function escapeIcsText(s) {
    return String(s || '')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }
  function makeDtstamp() {
    const n = new Date();
    return (
      n.getUTCFullYear() +
      String(n.getUTCMonth() + 1).padStart(2, '0') +
      String(n.getUTCDate()).padStart(2, '0') +
      'T' +
      String(n.getUTCHours()).padStart(2, '0') +
      String(n.getUTCMinutes()).padStart(2, '0') +
      String(n.getUTCSeconds()).padStart(2, '0') +
      'Z'
    );
  }
  const ICS_LEADS = [
    ['eve', '前日の20時（すべての予定）'],
    ['none', '通知なし'],
    ['0', '開始時刻ちょうど'],
    ['10', '10分前'],
    ['30', '30分前'],
    ['60', '1時間前'],
    ['day', '前日の朝9時'],
  ];
  function icsAlarm(lead, minutesOfDay, allDay, title) {
    if (lead === 'none') return [];
    let trig;
    if (lead === 'eve')
      trig = '-PT' + (minutesOfDay + 4 * 60) + 'M'; // 前日20時＝当日0時の4時間前
    else if (allDay)
      trig = lead === 'day' ? '-PT15H' : 'PT9H'; // 終日: 前日21時でなく前日9時/当日9時
    else if (lead === 'day') trig = '-PT' + (minutesOfDay + 15 * 60) + 'M';
    else trig = Number(lead) === 0 ? 'PT0M' : '-PT' + Number(lead) + 'M';
    return [
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:' + escapeIcsText(title),
      'TRIGGER:' + trig,
      'END:VALARM',
    ];
  }
  function leadFor(ev, opt) {
    if (opt.lead === 'eve') return 'eve'; // 一律20時のときは、勤務先ごとの通知より優先する
    const jb = ev.jobId && state.jobs.find((x) => x.id === ev.jobId);
    return (jb && jb.notify) || opt.lead;
  }
  function buildIcs(opt) {
    const dtstamp = makeDtstamp(),
      tS = todayStr(),
      lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//MyCale//JP',
        'CALSCALE:GREGORIAN',
        'X-WR-CALNAME:マイカレ',
      ];
    let count = 0;
    const mm = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
    state.events.forEach((ev) => {
      if (ev.done || ev.date < tS) return;
      count++;
      const ds = ev.date.replace(/-/g, '');
      lines.push(
        'BEGIN:VEVENT',
        `UID:${ev.id}@mycale`,
        `DTSTAMP:${dtstamp}`,
        `SUMMARY:${escapeIcsText(ev.title)}`
      );
      if (ev.startTime) {
        const st = ev.startTime.replace(':', '') + '00';
        const et = (ev.endTime ? ev.endTime.replace(':', '') : ev.startTime.replace(':', '')) + '00';
        let endDs = ds;
        if (ev.endTime && ev.endTime <= ev.startTime) {
          const n = new Date(ev.date + 'T00:00:00');
          n.setDate(n.getDate() + 1);
          endDs = fmtDate(n).replace(/-/g, '');
        }
        lines.push(`DTSTART:${ds}T${st}`, `DTEND:${endDs}T${et}`);
        icsAlarm(leadFor(ev, opt), mm(ev.startTime), false, ev.title).forEach((x) => lines.push(x));
      } else {
        const n = new Date(ev.date + 'T00:00:00');
        n.setDate(n.getDate() + 1);
        lines.push(`DTSTART;VALUE=DATE:${ds}`, `DTEND;VALUE=DATE:${fmtDate(n).replace(/-/g, '')}`);
        icsAlarm(leadFor(ev, opt), 0, true, ev.title).forEach((x) => lines.push(x));
      }
      lines.push('END:VEVENT');
    });
    if (opt.train) {
      const cm = cmPage(),
        BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
      (cm ? normTrips(cm) : []).forEach((t) => {
        if (t.link && !t.date) {
          // 予定とつながる行き方は、予定がある日だけ1日ずつ入れる
          const q = new Date(tS + 'T00:00:00');
          for (let n = 0; n < 140; n++, q.setDate(q.getDate() + 1)) {
            const ds = fmtDate(q);
            tripsOn(ds)
              .filter((x) => x.src === t)
              .forEach((x) => {
                const c = calcTrip(x);
                [
                  ['wake', '⏰ 起床'],
                  ['leave', '🚪 家を出る'],
                ].forEach(([k, lb]) => {
                  if (c[k] == null) return;
                  const day = new Date(q.getFullYear(), q.getMonth(), q.getDate() + Math.floor(c[k] / 1440)), // 夜中の出発は次の日
                    at = `${fmtDate(day).replace(/-/g, '')}T${hm(c[k]).replace(':', '')}00`;
                  count++;
                  lines.push(
                    'BEGIN:VEVENT',
                    `UID:train-${t.id}-${x.ev.id}-${k}@mycale`,
                    `DTSTAMP:${dtstamp}`,
                    `SUMMARY:${escapeIcsText(lb + '（' + goalName(x) + '）')}`,
                    `DTSTART:${at}`,
                    `DTEND:${at}`
                  );
                  icsAlarm('0', 0, false, lb).forEach((y) => lines.push(y));
                  lines.push('END:VEVENT');
                });
              });
          }
          return;
        }
        if (t.date ? t.date < tS : !t.days.length) return;
        const c = calcTrip(t),
          cand = [],
          ex = [];
        if (!t.date) {
          const q = new Date(tS + 'T00:00:00');
          for (let n = 0; n < 140; n++) {
            if (t.days.includes(q.getDay())) {
              const ds = fmtDate(q);
              cand.push([ds, tripsOn(ds).includes(t)]);
            }
            q.setDate(q.getDate() + 1);
          }
          while (cand.length && !cand[0][1]) cand.shift();
          while (cand.length && !cand[cand.length - 1][1]) cand.pop();
          if (!cand.length) return;
          cand.forEach((x) => {
            if (!x[1]) ex.push(x[0].replace(/-/g, ''));
          });
        }
        [
          ['wake', '⏰ 起床'],
          ['leave', '🚪 家を出る'],
        ].forEach(([k, lb]) => {
          if (c[k] == null) return;
          const ds = (t.date || cand[0][0]).replace(/-/g, ''),
            et = hm(c[k]).replace(':', '') + '00';
          count++;
          lines.push(
            'BEGIN:VEVENT',
            `UID:train-${t.id}-${k}@mycale`,
            `DTSTAMP:${dtstamp}`,
            `SUMMARY:${escapeIcsText(lb + '（' + goalName(t) + '）')}`,
            `DTSTART:${ds}T${et}`,
            `DTEND:${ds}T${et}`
          );
          if (!t.date) {
            lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${t.days.map((x) => BY[x]).join(',')};COUNT=${cand.length}`);
            ex.forEach((x) => lines.push(`EXDATE:${x}T${et}`));
          }
          icsAlarm('0', 0, false, lb).forEach((x) => lines.push(x));
          lines.push('END:VEVENT');
        });
      });
    }
    lines.push('END:VCALENDAR');
    return { text: lines.join('\r\n'), count };
  }
  gid('exportIcsBtn').addEventListener('click', () => openNotify());
  gid('npOpen').addEventListener('click', () => openNotify());
  function openIcs() {
    const st = state.settings;
    const lead = (st.icsEve && st.icsLead) || 'eve', // はじめは前日20時。選び直したら、それを覚える
      train = st.icsTrain !== false;
    openModal(
      '🔔 iPhoneのカレンダーに送る',
      `
      <p class="text-muted" style="margin-bottom:10px">アプリを閉じている間は、このアプリ自体は通知を出せません。そこで、予定を<b>iPhone標準のカレンダー</b>に渡して、そちらの通知で知らせてもらいます。</p>
      <div class="form-group"><label class="form-label">通知のタイミング</label><select id="icsLead" class="form-control">${ICS_LEADS.map(([v, l]) => `<option value="${v}" ${v === lead ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <label style="display:flex;gap:8px;align-items:center;margin:10px 0;font-size:14px"><input type="checkbox" id="icsTrain" ${train ? 'checked' : ''}> 🚃 移動・通学の起床・出発時刻も毎週の予定として入れる（20週分）</label>
      <p class="text-muted" style="margin-bottom:10px">対象：今日以降の未完了の予定。もう一度送っても、同じ予定は重複せず上書きされます。予定を足したり変えたりしたら、もう一度送ってください。「前日の20時」は、勤務先ごとの通知の設定に関係なく、シフトも20時に知らせます。</p>
      <button class="btn btn-primary btn-block" id="icsGo">カレンダーに送る</button>
      <p class="text-muted" style="margin-top:10px">送ったあと、表示される画面で「カレンダーに追加」を押してください。</p>`
    );
    gid('icsGo').addEventListener('click', async () => {
      const opt = {
        lead: gid('icsLead').value,
        train: gid('icsTrain').checked,
      };
      st.icsLead = opt.lead;
      st.icsEve = true;
      st.icsTrain = opt.train;
      saveState();
      const r = buildIcs(opt);
      if (!r.count) {
        gid('icsGo').textContent = '送れる予定がありません（今日以降の未完了の予定なし）';
        return;
      }
      const file = new File([r.text], 'mycale_schedule.ics', { type: 'text/calendar' });
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: 'マイカレの予定' });
          closeModal();
          return;
        }
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
      const url = URL.createObjectURL(new Blob([r.text], { type: 'text/calendar;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mycale_schedule.ics';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      closeModal();
    });
  }

  // ===== 時間割 =====
  gid('toggleSatBtn').addEventListener('click', () => {
    state.settings.showSat = !state.settings.showSat;
    saveState();
    renderTimetable();
  });
  gid('toggle6thBtn').addEventListener('click', () => {
    state.settings.show6th = !state.settings.show6th;
    saveState();
    renderTimetable();
  });
  gid('editPeriodTimesBtn').addEventListener('click', () => {
    const pt = state.settings.periodTimes || DEFAULT_PERIOD_TIMES;
    const html =
      [1, 2, 3, 4, 5, 6]
        .map(
          (p) => `
      <div class="form-group">
        <label class="form-label">${p}限の開始時刻表示</label>
        <input type="text" id="pt_${p}" class="form-control" value="${esc(pt[p] || DEFAULT_PERIOD_TIMES[p])}">
      </div>
    `
        )
        .join('') + `<button class="btn btn-primary btn-block" id="savePtBtn">保存する</button>`;
    openModal('時限の時刻を編集', html);
    gid('savePtBtn').addEventListener('click', () => {
      state.settings.periodTimes = {};
      for (let p = 1; p <= 6; p++) {
        state.settings.periodTimes[p] = gid(`pt_${p}`).value.trim() || DEFAULT_PERIOD_TIMES[p];
      }
      saveState();
      closeModal();
      renderTimetable();
    });
  });

  function renderTimetable() {
    {
      const n = cat() ? teaMissing().length : 0;
      gid('ttTeaBtn').style.display = n ? '' : 'none';
      gid('ttTeaBtn').textContent = `👤 講師名を入れる（空欄 ${n}コマ）`;
    }
    gid('ttClassBtn').style.display =
      cat() && cat().courses.some((c) => c.g && c.g.startsWith(state.settings.ttYear + '年')) ? '' : 'none';
    const sel = gid('ttSelector'),
      ty = state.settings.ttYear,
      tt = state.settings.ttTerm;
    sel.innerHTML =
      (utype() === 'high' ? [1, 2, 3] : [1, 2, 3, 4])
        .map((n) => `<button data-ty="${n}" class="${n === ty ? 'on' : ''}">${n}年</button>`)
        .join('') +
      '<span style="flex:1"></span>' +
      [
        ['spring', '春学期'],
        ['autumn', '秋学期'],
      ]
        .map(([v, l]) => `<button data-tt="${v}" class="${v === tt ? 'on' : ''}">${l}</button>`)
        .join('');
    sel.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      state.ttSets[ttKey()] = state.timetable;
      if (b.dataset.ty) state.settings.ttYear = Number(b.dataset.ty);
      if (b.dataset.tt) state.settings.ttTerm = b.dataset.tt;
      state.timetable = state.ttSets[ttKey()] || (state.ttSets[ttKey()] = {});
      saveState();
      renderTimetable();
    };
    gid('toggleSatBtn').textContent = `土曜: ${state.settings.showSat ? '表示中' : '非表示'}`;
    gid('toggle6thBtn').textContent = `6限: ${state.settings.show6th ? '表示中' : '非表示'}`;
    const pt = state.settings.periodTimes || DEFAULT_PERIOD_TIMES;

    const days = state.settings.showSat ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5];
    const dayNames = { 1: '月', 2: '火', 3: '水', 4: '木', 5: '金', 6: '土' };
    const maxP = state.settings.show6th ? 6 : 5;

    let html = `<thead><tr><th></th>${days.map((d) => `<th ${d === new Date().getDay() ? 'class="now"' : ''}>${dayNames[d]}</th>`).join('')}</tr></thead><tbody>`;
    for (let p = 1; p <= maxP; p++) {
      html += `<tr><td class="tt-time-cell">${((t) => `<div class="tt-tm"><span>${esc(t[0] || '')}</span><b>${p}</b><span>${esc(t[1] || '')}</span></div>`)(String(pt[p] || '').split(/\s*[〜～~-]\s*/))}</td>`;
      days.forEach((d) => {
        const key = `${d}_${p}`;
        const cls = state.timetable[key];
        if (cls) {
          const stats = calcAttendanceStats(cls.attendance, cls.maxAbsences);
          let warnBadge =
            stats.denom > 0 ? `<div class="tt-warn-badge tt-att">出席${Math.round(stats.rate)}%</div>` : '';
          if (stats.level === 'danger') {
            warnBadge = `<div class="tt-warn-badge tt-warn-danger">🚨欠${stats.absentCount}</div>`;
          } else if (stats.level === 'caution') {
            warnBadge = `<div class="tt-warn-badge tt-warn-caution">⚠️欠${stats.absentCount}</div>`;
          }
          html += `<td data-tt-key="${key}">
            <div class="tt-class-card" style="${tint(cls.color)}">
              <div class="tt-class-name">${esc(cls.name)}</div>${cls.teacher && isShown('ttTeacher') ? `<div class="tt-tea">${esc(cls.teacher)}</div>` : ''}
              <div class="tt-pills">
                ${cls.room ? `<div class="tt-class-room">${esc(cls.room)}</div>` : ''}
                ${warnBadge}
              </div>
            </div>
          </td>`;
        } else {
          html += `<td data-tt-key="${key}"></td>`;
        }
      });
      html += `</tr>`;
    }
    html += `</tbody>`;
    const table = gid('ttTable');
    table.innerHTML = html;
    table.querySelectorAll('[data-tt-key]').forEach((td) => {
      td.addEventListener('click', () => {
        const key = td.dataset.ttKey;
        if (state.timetable[key]) openClassDetailModal(key);
        else openEditClassModal(key);
      });
    });
  }

  function openEditClassModal(key, pick) {
    const existing = state.timetable[key];
    const selColor = existing ? existing.color : '#3b82f6';
    const maxAbs = existing && existing.maxAbsences ? existing.maxAbsences : 5;
    const [d, p] = key.split('_');
    const dayNames = { 1: '月', 2: '火', 3: '水', 4: '木', 5: '金', 6: '土' };
    const html = `
      ${catBox(key)}<input type="hidden" id="clsCode" value="${esc((pick ? pick.c : existing && existing.code) || '')}">
      <div class="form-group">
        <label class="form-label">講義名</label>
        <input type="text" id="clsName" class="form-control" value="${esc(pick ? pick.n : existing ? existing.name : '')}" placeholder="例：情報リテラシー">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">担当教員</label>
          <input type="text" id="clsTeacher" class="form-control" value="${esc(pick ? pick.t : existing ? existing.teacher : '')}">
        </div>
        <div class="form-group">
          <label class="form-label">教室</label>
          <input type="text" id="clsRoom" class="form-control" value="${existing ? esc(existing.room) : ''}">
        </div>
      </div>
      ${roomBox()}
      <div class="form-group">
        <label class="form-label">欠席警告の基準（上限回数・初期値5回＝15回の1/3）</label>
        <input type="number" id="clsMaxAbs" class="form-control" min="1" max="15" value="${maxAbs}">
      </div>
      <div class="form-group">
        <label class="form-label">カードの色</label>
        ${colorGrid('clsColorGrid', selColor, 'data-color', { soft: true })}
      </div>
      <button class="btn btn-primary btn-block" id="saveClsBtn">${existing ? '更新する' : '登録する'}</button>
    `;
    openModal(`${dayNames[d]}曜 ${p}限 の授業`, html);
    bindCat(key);

    let chosen = selColor;
    document.querySelectorAll('#clsColorGrid .color-dot').forEach((b) => {
      b.addEventListener('click', () => {
        chosen = b.dataset.color;
        document
          .querySelectorAll('#clsColorGrid .color-dot')
          .forEach((x) => x.classList.toggle('selected', x.dataset.color === chosen));
      });
    });

    gid('saveClsBtn').addEventListener('click', () => {
      const name = gid('clsName').value.trim();
      if (!name) {
        alert('講義名を入力してください');
        return;
      }
      const teacher = gid('clsTeacher').value.trim();
      const room = gid('clsRoom').value.trim();
      const maxAbsences = Math.max(1, Math.min(15, Number(gid('clsMaxAbs').value || 5)));
      const code = gid('clsCode').value;
      if (existing) Object.assign(existing, { code, name, teacher, room, color: chosen, maxAbsences });
      else
        state.timetable[key] = {
          code,
          name,
          teacher,
          room,
          color: chosen,
          maxAbsences,
          attendance: {},
          todos: [],
          memos: [],
        };
      saveState();
      closeModal();
      renderTimetable();
    });
  }

  function calcAttendanceStats(attMap, maxAbsences = 5) {
    let presentCount = 0;
    let absentCount = 0;
    let denom = 0;
    const limit = Math.max(1, Number(maxAbsences || 5));

    Object.values(attMap || {}).forEach((rec) => {
      if (!rec || !rec.status) return;
      if (['present', 'late', 'other_p'].includes(rec.status)) {
        presentCount++;
        denom++;
      } else if (['absent', 'other_a'].includes(rec.status)) {
        absentCount++;
        denom++;
      }
    });
    const rate = denom > 0 ? Math.round((presentCount / denom) * 1000) / 10 : 0;
    let level = 'ok';
    if (absentCount >= limit) level = 'danger';
    else if (limit > 1 && absentCount === limit - 1) level = 'caution';

    return { presentCount, absentCount, denom, rate, limit, level };
  }

  function openClassDetailModal(key, activeTab = 'att') {
    const cls = state.timetable[key];
    if (!cls) return;
    if (!cls.attendance) cls.attendance = {};
    if (!cls.todos) cls.todos = [];
    if (!cls.memos) cls.memos = [];

    const [d, p] = key.split('_');
    const pt = state.settings.periodTimes || DEFAULT_PERIOD_TIMES;
    const dayNames = { 1: '月', 2: '火', 3: '水', 4: '木', 5: '金', 6: '土' };
    const stats = calcAttendanceStats(cls.attendance, cls.maxAbsences);

    let alertHtml = '';
    if (stats.level === 'danger') {
      alertHtml = `<div class="att-alert-box att-alert-danger">🚨 欠席が上限（${stats.limit}回）に達しています（現在 ${stats.absentCount}回）</div>`;
    } else if (stats.level === 'caution') {
      alertHtml = `<div class="att-alert-box att-alert-caution">⚠️ あと1回の欠席で上限（${stats.limit}回）に到達します（現在 ${stats.absentCount}回）</div>`;
    }

    let tabHtml = '';
    if (activeTab === 'att') {
      let boxes = '';
      for (let i = 1; i <= 15; i++) {
        const rec = cls.attendance[i];
        const info = rec && ATT_TYPES[rec.status] ? ATT_TYPES[rec.status] : null;
        boxes += `<div class="att-box ${info ? info.cls : ''}" data-att-num="${i}">
          <div class="att-num">第${i}回</div>
          <div class="att-mark">${info ? info.mark : '・'}</div>
          <div class="att-date">${rec && rec.date ? rec.date.slice(5) : '&nbsp;'}</div>
        </div>`;
      }
      tabHtml = `
        ${alertHtml}
        <div style="display:flex; justify-content:space-between; align-items:center; background:var(--soft,#f9fafb); padding:10px; border-radius:10px;">
          <div>
            <div class="text-muted">出席 / 対象（欠席 ${stats.absentCount} / 上限 ${stats.limit}）</div>
            <div style="font-size:16px; font-weight:800;">${stats.presentCount} / ${stats.denom} 回</div>
          </div>
          <div style="text-align:right;">
            <div class="text-muted">出席率</div>
            <div style="font-size:22px; font-weight:900; color:var(--primary);">${stats.rate}%</div>
          </div>
        </div>
        <div class="att-grid">${boxes}</div>
        <p class="text-muted" style="margin-top:8px;">※休講・その他(算出除外)・未記録は分母から除外されます</p>
      `;
    } else if (activeTab === 'todo') {
      tabHtml = `
        <div style="display:flex; gap:6px; margin-bottom:10px;">
          <input type="text" id="clsTodoInput" class="form-control" placeholder="課題やテキスト購入など">
          <button class="btn btn-primary btn-sm" id="addClsTodoBtn" style="white-space:nowrap;">追加</button>
        </div>
        ${
          cls.todos.length
            ? cls.todos
                .map(
                  (t) => `
          <div class="task-item">
            <button class="check-circle ${t.done ? 'checked' : ''}" data-t-toggle="${t.id}">${t.done ? '✓' : ''}</button>
            <div class="task-body"><div class="task-title ${t.done ? 'done' : ''}">${esc(t.text)}</div></div>
            <button class="nav-del-btn" data-t-del="${t.id}">🗑</button>
          </div>`
                )
                .join('')
            : '<div class="empty-state">授業TODOはありません</div>'
        }
      `;
    } else if (activeTab === 'memo') {
      tabHtml = `
        <div class="form-group">
          <textarea id="clsMemoInput" class="form-control" rows="2" placeholder="シラバス評価基準やテスト情報など"></textarea>
        </div>
        <button class="btn btn-primary btn-sm btn-block" id="addClsMemoBtn" style="margin-bottom:10px;">メモを保存</button>
        ${
          cls.memos.length
            ? cls.memos
                .map(
                  (m) => `
          <div style="background:var(--soft,#f9fafb); border:1px solid var(--border); border-radius:10px; padding:10px; margin-bottom:8px;">
            <div style="display:flex; justify-content:space-between; font-size:11px; color:var(--text-sub); margin-bottom:4px;">
              <span>${m.date}</span>
              <button class="nav-del-btn" data-m-del="${m.id}" style="padding:0;">削除</button>
            </div>
            <div style="font-size:13px; white-space:pre-wrap;">${esc(m.text)}</div>
          </div>`
                )
                .join('')
            : '<div class="empty-state">授業メモはありません</div>'
        }
      `;
    }

    const html = `
      <div class="tt-soft" style="${tint(cls.color)};border-radius:14px; padding:14px; margin-bottom:12px;">
        <div style="font-size:17px; font-weight:800;">${esc(cls.name)}</div>
        <div style="font-size:12px; opacity:0.95;">${dayNames[d]}曜 ${p}限（${esc(pt[p] || '')}）</div>
        <div style="font-size:12px; opacity:0.9; margin-top:4px;">担当：${esc(cls.teacher || '未設定')} ／ 教室：${esc(cls.room || '未設定')}${cls.code ? `<br>時間割コード：${esc(cls.code)}` : ''}</div>
      </div>
      <div class="sub-tabs">
        <button class="sub-tab ${activeTab === 'att' ? 'active' : ''}" data-tab="att">出欠(15回)</button>
        <button class="sub-tab ${activeTab === 'todo' ? 'active' : ''}" data-tab="todo">授業TODO</button>
        <button class="sub-tab ${activeTab === 'memo' ? 'active' : ''}" data-tab="memo">授業メモ</button>
        ${menuOn('credits') ? '<button class="sub-tab" id="clsCreditBtn">成績・単位</button>' : ''}
      </div>
      ${tabHtml}
      <div style="display:flex; gap:8px; margin-top:14px; border-top:1px solid var(--border); padding-top:12px;">
        <button class="btn btn-secondary btn-sm" id="editClsInfoBtn" style="flex:1;">授業情報を編集</button>
        <button class="btn btn-danger btn-sm" id="delClsBtn" style="flex:1;">この授業を削除</button>
      </div>
    `;

    openModal('授業詳細', html);

    modalBody
      .querySelectorAll('[data-tab]')
      .forEach((b) => b.addEventListener('click', () => openClassDetailModal(key, b.dataset.tab)));
    gid('editClsInfoBtn').addEventListener('click', () => openEditClassModal(key));
    const ccb = gid('clsCreditBtn');
    if (ccb)
      ccb.addEventListener('click', () =>
        openTake(
          crData().takes.find((t) => t.term === ttKey() && nmN(t.name) === nmN(cls.name)) ||
            newTake(cls.name, ttKey())
        )
      );
    gid('delClsBtn').addEventListener('click', () => {
      if (!confirm('この授業と出欠記録を削除しますか？')) return;
      delete state.timetable[key];
      saveState();
      closeModal();
      renderTimetable();
    });

    if (activeTab === 'att') {
      modalBody
        .querySelectorAll('[data-att-num]')
        .forEach((box) =>
          box.addEventListener('click', () => openAttPickerModal(key, Number(box.dataset.attNum)))
        );
    } else if (activeTab === 'todo') {
      gid('addClsTodoBtn').addEventListener('click', () => {
        const text = gid('clsTodoInput').value.trim();
        if (!text) return;
        cls.todos.unshift({ id: uid(), text, done: false });
        saveState();
        openClassDetailModal(key, 'todo');
      });
      modalBody.querySelectorAll('[data-t-toggle]').forEach((b) =>
        b.addEventListener('click', () => {
          const t = cls.todos.find((x) => x.id === b.dataset.tToggle);
          if (t) {
            t.done = !t.done;
            saveState();
            openClassDetailModal(key, 'todo');
          }
        })
      );
      modalBody.querySelectorAll('[data-t-del]').forEach((b) =>
        b.addEventListener('click', () => {
          cls.todos = cls.todos.filter((x) => x.id !== b.dataset.tDel);
          saveState();
          openClassDetailModal(key, 'todo');
        })
      );
    } else if (activeTab === 'memo') {
      gid('addClsMemoBtn').addEventListener('click', () => {
        const text = gid('clsMemoInput').value.trim();
        if (!text) return;
        cls.memos.unshift({ id: uid(), text, date: todayStr() });
        saveState();
        openClassDetailModal(key, 'memo');
      });
      modalBody.querySelectorAll('[data-m-del]').forEach((b) =>
        b.addEventListener('click', () => {
          cls.memos = cls.memos.filter((x) => x.id !== b.dataset.mDel);
          saveState();
          openClassDetailModal(key, 'memo');
        })
      );
    }
  }

  function openAttPickerModal(key, num) {
    const cls = state.timetable[key];
    const rec = cls.attendance[num] || { date: '', status: '' };
    // 日付の候補：前の回で日付が入っている一番近い回から、回の差×1週間後
    let prev = 0;
    for (let i = num - 1; i >= 1; i--) {
      const d = cls.attendance[i] && cls.attendance[i].date;
      if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
        prev = i;
        break;
      }
    }
    const guess = prev ? nDate(dNum(cls.attendance[prev].date) + 7 * (num - prev)) : '';
    const start = rec.date || guess || todayStr();
    const html = `
      <div class="form-group">
        <label class="form-label" for="attDateInput">授業日</label>
        <div class="att-dt">
          <button type="button" class="att-wk" data-wk="-7" aria-label="1週間前にする">◀ 1週</button>
          <input type="date" id="attDateInput" class="form-control" value="${start}">
          <button type="button" class="att-wk" data-wk="7" aria-label="1週間後にする">1週 ▶</button>
        </div>
        <div class="att-hint" id="attHint"></div>
      </div>
      <div style="display:flex; flex-direction:column; gap:8px;">
        ${Object.entries(ATT_TYPES)
          .map(
            ([st, info]) => `
          <button class="btn btn-secondary btn-block ${info.cls}" data-set-att="${st}" style="justify-content:flex-start;">
            ${info.label}
          </button>
        `
          )
          .join('')}
        <button class="btn btn-danger btn-block" data-set-att="clear">記録を消す（削除・リセット）</button>
      </div>
    `;
    openModal(`第${num}回 の出欠を記録`, html);
    const dIn = gid('attDateInput');
    const hint = () => {
      const v = dIn.value,
        hol = v && window.mykaleHoliday(v);
      const why =
        !rec.date && guess && v === guess
          ? `第${prev}回（${mdw(cls.attendance[prev].date)}）の${num - prev === 1 ? '1週間後' : `${num - prev}週間後`}を入れました。`
          : '';
      gid('attHint').textContent = (why + (hol ? ` この日は祝日（${hol}）です。` : '')).trim();
    };
    hint();
    dIn.addEventListener('change', hint);
    modalBody.querySelectorAll('[data-wk]').forEach((b) =>
      b.addEventListener('click', () => {
        dIn.value = nDate(dNum(dIn.value || todayStr()) + Number(b.dataset.wk));
        hint();
      })
    );
    modalBody.querySelectorAll('[data-set-att]').forEach((b) =>
      b.addEventListener('click', () => {
        const st = b.dataset.setAtt;
        const dt = dIn.value;
        if (st === 'clear') delete cls.attendance[num];
        else cls.attendance[num] = { status: st, date: dt };
        saveState();
        renderTimetable();
        openClassDetailModal(key, 'att');
      })
    );
  }

  // ===== 給料・年収の壁 =====
  function calcShiftPay(startStr, endStr, job, date) {
    const [sh, sm] = startStr.split(':').map(Number);
    const [eh, em] = endStr.split(':').map(Number);
    let sMin = sh * 60 + sm;
    let eMin = eh * 60 + em;
    if (eMin <= sMin) eMin += 1440;
    const totalMins = eMin - sMin;

    const rule = job.breakRule || 'legal';
    let breakMins = 0;
    if (rule === 'legal') {
      if (totalMins > 480) breakMins = 60;
      else if (totalMins > 360) breakMins = 45;
    } else if (rule === '6h60') {
      if (totalMins >= 360) breakMins = 60;
    }

    const workMins = Math.max(0, totalMins - breakMins);

    const inR = (mod, f, t) => {
      f *= 60;
      t *= 60;
      return f <= t ? mod >= f && mod < t : mod >= f || mod < t;
    };
    const baseRate = rateOn(job, date),
      prem = Number(job.holPrem || 0),
      pct = job.holPremType === 'pct';
    const up = [premOn(job, date), prem && date && eMin > 1440 ? premOn(job, nextDay(date)) : false]; // 日をまたいだら、翌日の曜日で判定
    const allowAmt = Number(job.allowAmt || 0),
      aF = Number(job.allowFrom ?? 17),
      aT = Number(job.allowTo ?? 22);
    const nF = Number(job.nightFrom ?? 22),
      nT = Number(job.nightTo ?? 5);
    const nightRate = Number(job.nightBonusRate ?? 25) / 100;
    const transport = Number(job.transport || 0);
    // 1分ごとに「総時給（基本＋時間帯手当）」を決め、深夜帯は総時給×割増率を上乗せ
    let pay = 0;
    for (let m = sMin; m < eMin; m++) {
      const mod = m % 1440;
      const rate =
        baseRate +
        (up[m >= 1440 ? 1 : 0] ? (pct ? (baseRate * prem) / 100 : prem) : 0) +
        (allowAmt && inR(mod, aF, aT) ? allowAmt : 0);
      pay += (rate / 60) * (inR(mod, nF, nT) ? 1 + nightRate : 1);
    }
    let wage = Math.round(totalMins > 0 ? pay * (workMins / totalMins) : 0);
    // 法律の残業：1日8時間をこえた分は、時給の25%を上乗せ（勤務先の設定で外せる）
    if (job.ot8 !== false && workMins > 480) wage += Math.round((((workMins - 480) * baseRate) / 60) * 0.25);
    return { totalMins, breakMins, workHours: workMins / 60, wage, transport, total: wage + transport };
  }

  // 実際の勤務を入れる部品（シフトの編集画面と「今日」で共通）
  function actHtml(a) {
    const st = !a ? 'none' : a.absent ? 'absent' : 'work';
    return `<div class="ac" data-st="${st}"><div class="ac-s">${[
      ['none', '記録しない'],
      ['work', '出勤した'],
      ['absent', '当欠'],
    ]
      .map(([v, l]) => `<button type="button" data-acs="${v}" class="${v === st ? 'on' : ''}">${l}</button>`)
      .join('')}</div>
      <div class="ac-t"><label>出勤<span class="ac-r"><input type="time" class="form-control" data-act="in" value="${a && a.in ? a.in : ''}"><button type="button" data-now="in">今</button></span></label><label>退勤<span class="ac-r"><input type="time" class="form-control" data-act="out" value="${a && a.out ? a.out : ''}"><button type="button" data-now="out">今</button></span></label></div>
      <div class="ac-i"></div></div>`;
  }
  // 部品に動きをつけ、入力を読む関数を返す（記録しないときは null）
  function actBind(box, getEv, getJob) {
    const el = box.querySelector('.ac'),
      val = (k) => el.querySelector(`[data-act="${k}"]`).value;
    const read = () => {
      const st = el.dataset.st;
      if (st === 'absent') return { absent: true };
      if (st === 'work' && (val('in') || val('out')))
        return { ...(val('in') ? { in: val('in') } : {}), ...(val('out') ? { out: val('out') } : {}) };
      return null;
    };
    const info = () => {
      const j = getJob(),
        e = getEv(),
        a = read();
      el.querySelector('.ac-i').innerHTML =
        !j || !a || !e.startTime || !e.endTime
          ? ''
          : (() => {
              const c = shiftPay({ ...e, act: a }, j),
                f = c.eff;
              return f && f.absent
                ? '当欠として記録します。この日の給料は0円になります。'
                : `${effText(f, true) ? `<b>${effText(f, true)}</b>　` : ''}この日の給料 <b>${yen(c.total)}</b>${!f || !f.out ? '<br>退勤の時刻を入れると、残業を計算します。' : ''}`;
            })();
    };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.acs) {
        el.dataset.st = b.dataset.acs;
        el.querySelectorAll('[data-acs]').forEach((x) => x.classList.toggle('on', x === b));
      } else if (b.dataset.now) {
        el.querySelector(`[data-act="${b.dataset.now}"]`).value = nowHM();
        el.dataset.st = 'work';
        el.querySelectorAll('[data-acs]').forEach((x) => x.classList.toggle('on', x.dataset.acs === 'work'));
      }
      info();
    });
    el.addEventListener('input', () => {
      if (el.dataset.st !== 'work') {
        el.dataset.st = 'work';
        el.querySelectorAll('[data-acs]').forEach((x) => x.classList.toggle('on', x.dataset.acs === 'work'));
      }
      info();
    });
    info();
    return read;
  }
  // 「今日」などから開く、出勤・退勤の記録画面
  function openPunch(id) {
    const ev = state.events.find((e) => e.id === id),
      j = ev && jobById(ev.jobId);
    if (!ev || !j) return;
    openModal(
      `${esc(j.name)}　${mdw(ev.date)}`,
      `<p class="te-p" style="margin:0 0 10px">予定 ${ev.startTime}〜${ev.endTime}</p><div id="pcW">${actHtml(ev.act)}</div><button type="button" class="btn btn-primary btn-block" id="pcSave" style="margin-top:12px">保存する</button>`
    );
    const read = actBind(
      gid('pcW'),
      () => ev,
      () => j
    );
    gid('pcSave').onclick = () => {
      const a = read();
      if (a) ev.act = a;
      else delete ev.act;
      saveState();
      closeModal();
      renderCurrentPage();
      toast('記録しました');
    };
  }

  // ===== 実際の出勤・退勤（ev.act = { in, out } または { absent: true }） =====
  const toMin = (t) => {
      const [h, m] = t.split(':').map(Number);
      return h * 60 + m;
    },
    toHM = (m) => {
      m = ((m % 1440) + 1440) % 1440;
      return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    },
    nowHM = () => toHM(new Date().getHours() * 60 + new Date().getMinutes());
  // 予定と実際から、給料を計算する時刻・残業・遅刻などを出す。記録がなければ null
  function shiftEff(ev, job) {
    const a = ev.act;
    if (!a || !ev.startTime || !ev.endTime) return null;
    if (a.absent) return { absent: true };
    if (!a.in && !a.out) return null;
    const S = toMin(ev.startTime);
    let E = toMin(ev.endTime);
    if (E <= S) E += 1440;
    // 日をまたいでも、予定にいちばん近い時刻として読む
    const near = (x, ref) =>
      [x - 1440, x, x + 1440].reduce((b, v) => (Math.abs(v - ref) < Math.abs(b - ref) ? v : b));
    const I = a.in ? near(toMin(a.in), S) : S,
      O0 = a.out ? near(toMin(a.out), E) : E,
      O = Math.max(I, O0),
      unit = Math.max(1, Number(job.otUnit || 1)),
      otRaw = Math.max(0, O - E),
      ot = Math.floor(otRaw / unit) * unit,
      ps = job.earlyPaid ? I : Math.max(I, S),
      pe = O > E ? E + ot : O;
    return {
      in: !!a.in,
      out: !!a.out,
      late: Math.max(0, I - S),
      early: a.out ? Math.max(0, E - O) : 0,
      before: Math.max(0, S - I),
      otRaw,
      ot,
      unit,
      s: toHM(ps),
      e: toHM(pe),
      zero: pe <= ps,
    };
  }
  // シフト1回分の給料。実際の時刻が入っていれば、そちらで計算する
  function shiftPay(ev, job) {
    const f = shiftEff(ev, job);
    if (f && (f.absent || f.zero))
      return { totalMins: 0, breakMins: 0, workHours: 0, wage: 0, transport: 0, total: 0, eff: f };
    const c = calcShiftPay(f ? f.s : ev.startTime, f ? f.e : ev.endTime, job, ev.date);
    c.eff = f;
    return c;
  }
  // 残業・遅刻などを短い言葉で
  function effText(f, full) {
    if (!f) return '';
    if (f.absent) return '当欠';
    const L = [];
    if (f.late) L.push(`遅刻${f.late}分`);
    if (f.early) L.push(`早退${f.early}分`);
    if (f.otRaw)
      L.push(f.ot === f.otRaw || !full ? `残業${f.ot}分` : `残業${f.otRaw}分（${f.unit}分単位で${f.ot}分）`);
    if (full && f.before) L.push(`${f.before}分早く出勤`);
    return L.join('・') || (f.in && f.out ? '予定どおり' : '');
  }

  // ===== 締め日・支給日。1回の支給ごとに「いつからいつまでの勤務が、いつ支給されるか」を決める =====
  const dNum = (ds) => Math.round(Date.UTC(+ds.slice(0, 4), +ds.slice(5, 7) - 1, +ds.slice(8, 10)) / 864e5),
    nDate = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
  const lastOf = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(),
    ymd = (y, m, d) => {
      const t = new Date(Date.UTC(y, m - 1, 1));
      y = t.getUTCFullYear();
      m = t.getUTCMonth() + 1;
      return `${y}-${String(m).padStart(2, '0')}-${String(Math.min(d, lastOf(y, m))).padStart(2, '0')}`;
    };
  const bankOff = (ds) => {
    const w = new Date(ds + 'T00:00:00Z').getUTCDay(),
      md = ds.slice(5);
    return (
      w === 0 || w === 6 || md === '12-31' || (md >= '01-01' && md <= '01-03') || !!window.mykaleHoliday(ds)
    );
  };
  function payAdj(ds, how) {
    if (how !== 'prev' && how !== 'next') return ds;
    let n = dNum(ds),
      i = 0;
    while (bankOff(nDate(n)) && i++ < 15) n += how === 'prev' ? -1 : 1;
    return nDate(n);
  }
  const cycOf = (j) => (j.cycClose && j.cycPay ? Number(j.payCycle || 0) : 0),
    PAY_LAG = { same: 0, next: 1, next2: 2 };
  function payEnd(j, p) {
    const mv = (state.payMoves || {})[`${j.id}|${p.to}`];
    p.plan = payAdj(p.nom, j.payAdj);
    p.pay = mv || p.plan;
    p.moved = !!mv && mv !== p.plan;
    return p;
  }
  // 締めた月から、その回の期間と支給日を出す（毎月払い）
  function monthPay(j, y, m) {
    const cl = j.closingType === 'custom' ? Number(j.closingDay || 15) : 31,
      to = ymd(y, m, cl),
      nom = ymd(y, m + (PAY_LAG[j.payTiming] || 0), Number(j.payDay) || 25);
    return payEnd(j, { from: nDate(dNum(ymd(y, m - 1, cl)) + 1), to, nom, nm: nom.slice(0, 7) });
  }
  function payOf(ds, j) {
    const n = cycOf(j);
    if (n) {
      const c = dNum(j.cycClose),
        to = c + Math.ceil((dNum(ds) - c) / n) * n;
      return payEnd(j, {
        from: nDate(to - n + 1),
        to: nDate(to),
        nom: nDate(to + dNum(j.cycPay) - c),
        nm: '',
      });
    }
    let y = +ds.slice(0, 4),
      m = +ds.slice(5, 7);
    if (j.closingType === 'custom' && +ds.slice(8, 10) > Number(j.closingDay || 15)) {
      m++;
      if (m > 12) {
        m = 1;
        y++;
      }
    }
    return monthPay(j, y, m);
  }
  const payRule = (j) => {
    const n = cycOf(j),
      a = { prev: '・土日祝は前の平日', next: '・土日祝は次の平日' }[j.payAdj] || '';
    return n
      ? `${{ 1: '日払い', 7: '週払い', 14: '2週ごと' }[n]}${a}`
      : `${j.closingType === 'custom' ? `${j.closingDay}日` : '末日'}締め・${{ same: '当月', next: '翌月', next2: '翌々月' }[j.payTiming] || '当月'}${(Number(j.payDay) || 25) >= 31 ? '末' : (j.payDay || 25) + '日'}払い${a}`;
  };

  let hrMode = 'w',
    hrOff = 0;
  function renderHoursCard(totalAll) {
    const el = gid('hoursCard');
    if (!el) return;
    const fmtH = (h) => {
      const m = Math.round(Math.abs(h) * 60);
      return Math.floor(m / 60) + '時間' + (m % 60 ? (m % 60) + '分' : '');
    };
    const now = new Date();
    let a, b, label, days;
    if (hrMode === 'w') {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + hrOff * 7),
        dow = (d.getDay() + 6) % 7;
      a = new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow);
      b = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 6);
      days = 7;
      label = `${a.getMonth() + 1}/${a.getDate()}〜${b.getMonth() + 1}/${b.getDate()}（月〜日）`;
    } else {
      a = new Date(now.getFullYear(), now.getMonth() + hrOff, 1);
      b = new Date(a.getFullYear(), a.getMonth() + 1, 0);
      days = b.getDate();
      label = `${a.getFullYear()}年${a.getMonth() + 1}月`;
    }
    const A = fmtDate(a),
      B = fmtDate(b);
    let tot = 0,
      n = 0,
      yH = 0,
      yW = 0;
    const byDay = {};
    state.events.forEach((ev) => {
      if (!ev.jobId || !ev.startTime || !ev.endTime) return;
      const job = state.jobs.find((j) => j.id === ev.jobId);
      if (!job) return;
      const p = shiftPay(ev, job);
      if (ev.date >= A && ev.date <= B) {
        tot += p.workHours;
        n++;
        byDay[ev.date] = (byDay[ev.date] || 0) + p.workHours;
      }
      if (ev.date.startsWith(String(salaryYear))) {
        yH += p.workHours;
        yW += p.wage + p.transport;
      }
    });
    const over = Object.values(byDay).filter((h) => h > 8).length;
    const lims = [
      ['社会保険の加入条件の目安（週20時間）', (20 * days) / 7],
      ['労基法の法定上限（週40時間）', (40 * days) / 7],
    ];
    const bars = lims
      .map(([t, v]) => {
        const r = (tot / v) * 100;
        return `<div class="hr-lim"><div class="row"><span>${t}</span><b class="${r >= 100 ? 'hr-over' : ''}">${r >= 100 ? '超過 ' + fmtH(tot - v) : 'あと ' + fmtH(v - tot)}</b></div><div class="sub" style="font-size:12px;color:var(--text-sub)">上限 ${fmtH(v)}</div><div class="hr-bar"><div class="${r >= 100 ? 'o' : r >= 80 ? 'w' : ''}" style="width:${Math.min(100, r)}%"></div></div></div>`;
      })
      .join('');
    const left = siLimit() - totalAll;
    const remain =
      yH > 0
        ? `<div class="income-breakdown">${salaryYear}年の${siLimit() / 10000}万円（社会保険の扶養）まで、平均時給（約${yen(yW / yH)}）で計算すると${left > 0 ? 'あと約' + fmtH(left / (yW / yH)) : '<b class="hr-over">すでに超えています</b>'}</div>`
        : '';
    el.innerHTML = `<div class="card-title"><span>労働時間</span><div class="hr-tabs"><button data-hm="w" class="${hrMode === 'w' ? 'on' : ''}">週</button><button data-hm="m" class="${hrMode === 'm' ? 'on' : ''}">月</button></div></div>
      <div class="hr-nav"><button data-ho="-1">◀</button><b>${label}</b><button data-ho="1">▶</button></div>
      <div class="big-income">${fmtH(tot)}</div>
      <div class="income-breakdown">${n}回のシフト${over ? `／1日8時間超の日が${over}日（8時間超は25%割増の対象）` : ''}</div>
      ${bars}${remain}
      <div class="income-breakdown">※休憩を引いた実働時間です。週20時間は、昼間学生は対象外になることが多い目安です。</div>`;
    el.onclick = (e) => {
      const m = e.target.closest('[data-hm]'),
        o = e.target.closest('[data-ho]');
      if (m) {
        hrMode = m.dataset.hm;
        hrOff = 0;
        renderHoursCard(totalAll);
      } else if (o) {
        hrOff += Number(o.dataset.ho);
        renderHoursCard(totalAll);
      }
    };
  }

  // バイト画面のタブ（給料／年収の壁／勤務先）
  let salTab = 'pay';
  function showSalTab(k) {
    salTab = k;
    document
      .querySelectorAll('#salTabs [data-st]')
      .forEach((b) => b.classList.toggle('on', b.dataset.st === k));
    document
      .querySelectorAll('#page-salary [data-sp]')
      .forEach((d) => (d.style.display = d.dataset.sp === k ? '' : 'none'));
  }
  gid('salTabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-st]');
    if (b) showSalTab(b.dataset.st);
  });
  let salOpened = false;
  function renderSalaryPage() {
    showSalTab(salTab);
    if (!salOpened) {
      // すでに入力がある人には、最初から開いて見せる
      salOpened = true;
      gid('otherWrap').open = (state.otherIncomes || []).length > 0;
      gid('manualWrap').open = state.manualIncomes.length > 0;
    }
    renderShiftQuick();
    renderActual();
    gid('wallTitle').textContent = `ほかの壁もまとめて見る（${salaryYear}年分）`;
    gid('wallRule').textContent = wallDefsForYear(salaryYear)
      ? `${WALL_DATA_CHECKED.slice(0, 4)}年${Number(WALL_DATA_CHECKED.slice(5, 7))}月時点の制度で計算しています${salaryYear > Number(WALL_DATA_CHECKED.slice(0, 4)) ? `（${salaryYear}年分も同じ制度として計算）` : ''}。制度は毎年変わることがあるので、年が変わったら確認してください。`
      : '';

    const yearSel = gid('salaryYearSelect');
    const curY = new Date().getFullYear();
    yearSel.innerHTML = Array.from({ length: 52 }, (_, i) => curY - 1 + i)
      .map((y) => `<option value="${y}" ${y === salaryYear ? 'selected' : ''}>${y}年</option>`)
      .join('');
    yearSel.onchange = () => {
      salaryYear = Number(yearSel.value);
      renderSalaryPage();
    };

    const wagesByM = Array(13).fill(0);
    const transByM = Array(13).fill(0);

    const actM = new Set();
    payLedger(salaryYear).forEach((r) => {
      wagesByM[r.month] += r.uw;
      transByM[r.month] += r.ut;
      if (r.act) actM.add(r.month);
    });
    state.manualIncomes.forEach((mi) => {
      if (Number(mi.year) === salaryYear) {
        wagesByM[Number(mi.month)] += Number(mi.amount || 0);
      }
    });

    const oth = otherSum(salaryYear),
      othByM = Array(13).fill(0);
    oth.L.forEach((x) => {
      const m = Number(x.date.slice(5, 7));
      if (x.tx === 'wage') wagesByM[m] += oiNet(x);
      else othByM[m] += oiNet(x);
    });
    const totalWage = wagesByM.slice(1).reduce((a, b) => a + b, 0);
    const totalTrans = transByM.slice(1).reduce((a, b) => a + b, 0);
    const totalAll = totalWage + totalTrans;

    gid('annualTotalIncome').textContent = yen(totalAll + oth.rest);
    gid('annualBreakdown').textContent =
      `給与(税判定) ${yen(totalWage)} ＋ 交通費 ${yen(totalTrans)}${oth.L.some((x) => x.tx !== 'wage') ? ` ＋ バイト以外 ${yen(oth.rest)}` : ''}`;

    const allGrid = gid('allMonthsGrid');
    allGrid.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
      .map((m) => {
        const sum = wagesByM[m] + transByM[m] + othByM[m];
        const hi = m >= 10 ? 'highlight-ym' : '';
        return `<button type="button" class="mini-stat ${hi}" data-inc="${m}">
        <div class="mini-stat-label">${m}月支給${actM.has(m) ? ' <span class="ap-m">実際</span>' : ''}</div>
        <div class="mini-stat-val">${yen(sum)}</div>
      </button>`;
      })
      .join('');
    allGrid.onclick = (e) => {
      const b = e.target.closest('[data-inc]');
      if (b) openIncome({ m: Number(b.dataset.inc) });
    };
    gid('incOpen').onclick = () => openIncome({});

    document.querySelectorAll('#wallPresets .chip').forEach((ch) => {
      ch.classList.toggle('active', ch.dataset.preset === state.settings.wallPreset);
      ch.onclick = () => {
        const p = ch.dataset.preset;
        state.settings.wallPreset = p;
        state.settings.selectedWalls = [...WALL_PRESETS[p]];
        saveState();
        renderSalaryPage();
      };
    });

    const cbArea = gid('wallCheckboxArea');
    cbArea.innerHTML = (wallDefsForYear(salaryYear) || [])
      .map(
        (w) => `
      <label style="display:flex; align-items:center; gap:6px; margin-bottom:4px; cursor:pointer;">
        <input type="checkbox" data-wall-cb="${w.id}" ${state.settings.selectedWalls.includes(w.id) ? 'checked' : ''}>
        <span><strong>${w.label}</strong>（${w.desc}）</span>
      </label>
    `
      )
      .join('');
    cbArea.querySelectorAll('[data-wall-cb]').forEach((cb) => {
      cb.onchange = () => {
        const id = cb.dataset.wallCb;
        const set = new Set(state.settings.selectedWalls);
        if (cb.checked) set.add(id);
        else set.delete(id);
        state.settings.selectedWalls = Array.from(set);
        saveState();
        renderWallsOnly(totalWage, totalAll);
        renderSalSum(totalWage, totalAll);
        renderHoursCard(totalAll + oth.misc);
      };
    });

    renderWallsOnly(totalWage, totalAll);
    renderWallFocus();
    renderHoursCard(totalAll + oth.misc);
    renderOther();
    renderJobsList();
    renderManualIncomeList();
    renderSalSum(totalWage, totalAll);
  }
  // バイト画面の一番上：今月・今年・次の壁まで
  function renderSalSum(totalWage, totalAll) {
    const el = gid('salSum');
    if (!el) return;
    const Y = salaryYear,
      td = todayStr(),
      m = Number(td.slice(5, 7)),
      oth = otherSum(Y);
    let mon = null;
    if (Y === Number(td.slice(0, 4)))
      mon =
        payLedger(Y)
          .filter((r) => r.month === m)
          .reduce((a, r) => a + r.uw + r.ut, 0) +
        oth.L.filter((x) => Number(x.date.slice(5, 7)) === m).reduce((a, x) => a + oiNet(x), 0) +
        state.manualIncomes
          .filter((x) => Number(x.year) === Y && Number(x.month) === m)
          .reduce((a, x) => a + Number(x.amount || 0), 0);
    const defs = wallDefsForYear(Y),
      sel = defs ? defs.filter((w) => state.settings.selectedWalls.includes(w.id)) : [],
      rows = sel.map((w) => ({ w, left: w.amount - wallVal(w, Y, totalWage, totalAll - totalWage, oth) })),
      next = rows.filter((r) => r.left >= 0).sort((a, b) => a.left - b.left)[0],
      over = rows.filter((r) => r.left < 0).length;
    el.innerHTML =
      `<div class="ss-g">${mon != null ? `<button type="button" class="ss-t" data-ss="m"><small>${m}月に入る見込み</small><b>${yen(mon)}</b></button>` : ''}` +
      `<button type="button" class="ss-t" data-ss="y"><small>${Y}年の見込み</small><b>${yen(calcYearIncome(Y).cash)}</b></button>` +
      (sel.length
        ? `<button type="button" class="ss-t ${next ? '' : 'over'}" data-ss="w"><small>${next ? `${esc(next.w.label.replace(/（.*）/, ''))}まで` : '年収の壁'}</small><b>${next ? `あと${yen(next.left)}` : 'すべて超過'}</b></button>`
        : '') +
      `</div>${over && next ? `<p class="ss-n">選んだ壁のうち${over}つを超えています。「年収の壁」で確認してください。</p>` : ''}`;
    el.onclick = (e) => {
      const b = e.target.closest('[data-ss]');
      if (!b) return;
      const k = b.dataset.ss;
      if (k === 'm') openIncome({ m });
      else if (k === 'y') openIncome({});
      else showSalTab('wall');
    };
  }
  function renderWallsOnly(totalWage, totalAll) {
    const list = gid('wallsDisplayList');
    const defs = wallDefsForYear(salaryYear);
    if (!defs) {
      list.innerHTML = '<div class="empty-state">この年の制度は未確認です。国税庁などでご確認ください</div>';
      return;
    }
    const selected = defs.filter((w) => state.settings.selectedWalls.includes(w.id));
    if (!selected.length) {
      list.innerHTML = `<div class="empty-state">表示する壁を選択してください</div>`;
      return;
    }
    const oth = otherSum(salaryYear);
    list.innerHTML =
      selected
        .map((w) => {
          const targetVal = wallVal(w, salaryYear, totalWage, totalAll - totalWage, oth),
            plus = oth.misc + (w.basis === 'si' ? 0 : oth.temp) > 0;
          const basisTag = (w.basis === 'si' ? '交通費込' : '給与のみ') + (plus ? '＋バイト以外' : '');
          const remain = w.amount - targetVal;
          const pct = Math.min(100, Math.round((targetVal / w.amount) * 100));
          const isOver = remain < 0;
          const color = isOver ? '#ef4444' : pct >= 85 ? '#f59e0b' : 'var(--primary)';
          return `<div class="wall-item">
        <div class="wall-top">
          <span>${w.label}<span class="wall-basis-tag">${basisTag}</span></span>
          <span class="${isOver ? 'over-danger' : ''}">${isOver ? `${yen(Math.abs(remain))} 超過` : `残り ${yen(remain)}`}</span>
        </div>
        <div class="progress-bg"><div class="progress-fill" style="width:${pct}%; background:${color};"></div></div>
        <div class="wall-sub"><span>${w.desc}</span><span>${pct}%</span></div>
      </div>`;
        })
        .join('') +
      (oth.misc + oth.temp > 100000 && selected.some((w) => w.id === 'work')
        ? '<p class="oi-w">バイト以外の利益が10万円を超えているので、勤労学生控除は使えない可能性があります。</p>'
        : '') +
      `<p class="text-muted" style="margin-top:8px;">※金額は${WALL_DATA_CHECKED}時点の目安です。最新情報は国税庁・お住まいの自治体・健康保険組合等でご確認ください。</p>`;
  }

  gid('toggleWallConfigBtn').addEventListener('click', () => {
    const a = gid('wallCheckboxArea');
    a.style.display = a.style.display === 'none' ? 'block' : 'none';
  });

  function renderJobsList() {
    const el = gid('jobsList');
    if (!state.jobs.length) {
      el.innerHTML = `<div class="empty-state">勤務先が未登録です</div>`;
      return;
    }
    el.innerHTML = state.jobs.map(jobCardHtml).join('');
    el.querySelectorAll('[data-jgo]').forEach((b) =>
      b.addEventListener('click', () => {
        const [v, id] = b.dataset.jgo.split(':');
        jobsGo(v, id);
      })
    );
    el.querySelectorAll('[data-edit-job]').forEach((b) =>
      b.addEventListener('click', () => openJobModal(b.dataset.editJob))
    );
    el.querySelectorAll('[data-del-job]').forEach((b) =>
      b.addEventListener('click', () => {
        if (!confirm('勤務先を削除しますか？（過去分の合算を残す場合は「退職済み」への変更がおすすめです）'))
          return;
        state.jobs = state.jobs.filter((x) => x.id !== b.dataset.delJob);
        state.shiftDrafts = (state.shiftDrafts || []).filter((x) => x.jobId !== b.dataset.delJob);
        saveState();
        renderSalaryPage();
      })
    );
  }

  gid('openAddJobBtn').addEventListener('click', () => openJobModal(null));
  function openJobModal(editId) {
    const j = editId ? state.jobs.find((x) => x.id === editId) : null;
    const jobCol = (j && j.color) || freeJobColor();
    const html = `
      <div class="form-group">
        <label class="form-label">勤務先名</label>
        <input type="text" id="jobName" class="form-control" value="${j ? esc(j.name) : ''}" placeholder="例：カフェ、塾講師">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">ステータス</label>
          <select id="jobStatus" class="form-control">
            <option value="active" ${!j || j.status === 'active' ? 'selected' : ''}>在籍中</option>
            <option value="retired" ${j && j.status === 'retired' ? 'selected' : ''}>退職済み</option>
          </select>
        </div>
      </div>
      <div class="form-group"><label class="form-label">基本時給</label><div id="jobRates"></div></div>
      <div class="form-group"><label class="form-label">土日・祝日の時給アップ（任意）</label>
        <div class="hp-d">${[
          ['sat', '土曜'],
          ['sun', '日曜'],
          ['hol', '祝日'],
        ]
          .map(
            ([k, l]) =>
              `<label><input type="checkbox" data-hp="${k}" ${j && (j.holDays || {})[k] ? 'checked' : ''}> ${l}</label>`
          )
          .join('')}</div>
        <div class="form-row"><input type="number" inputmode="numeric" id="jobHolPrem" class="form-control" placeholder="例：50" aria-label="上がる額" value="${j && j.holPrem ? j.holPrem : ''}"><select id="jobHolType" class="form-control" aria-label="単位"><option value="yen">円／時 上がる</option><option value="pct" ${j && j.holPremType === 'pct' ? 'selected' : ''}>％ 上がる</option></select></div>
        <div style="font-size:12px;color:var(--text-sub);margin-top:4px;line-height:1.5">上がる曜日にチェックを入れて、額を入れます。日をまたぐ勤務は、0時から翌日の曜日で計算します。</div></div>
      <div class="form-group">
        <label class="form-label">休憩時間の自動控除ルール</label>
        <select id="jobBreakRule" class="form-control">
          <option value="legal" ${!j || (j.breakRule || 'legal') === 'legal' ? 'selected' : ''}>法定基準（6時間超で45分・8時間超で60分）</option>
          <option value="6h60" ${j && j.breakRule === '6h60' ? 'selected' : ''}>6時間以上で一律60分</option>
          <option value="none" ${j && j.breakRule === 'none' ? 'selected' : ''}>休憩を自動で引かない</option>
        </select>
      </div>
      <div class="jv-h">実際の出勤・退勤の数え方</div>
      <div class="form-row">
        <div class="form-group"><label class="form-label" for="jobOtUnit">残業代がつく単位</label><select id="jobOtUnit" class="form-control">${[1, 5, 10, 15, 30].map((v) => `<option value="${v}" ${Number((j && j.otUnit) || 1) === v ? 'selected' : ''}>${v}分ごと</option>`).join('')}</select></div>
        <div class="form-group"><label class="form-label" for="jobEarly">予定より早く出勤した分</label><select id="jobEarly" class="form-control"><option value="">給料に入れない</option><option value="1" ${j && j.earlyPaid ? 'selected' : ''}>給料に入れる</option></select></div>
      </div>
      <label class="tp-flip"><input type="checkbox" id="jobOt8" ${!j || j.ot8 !== false ? 'checked' : ''}> 1日8時間をこえた分は25%増し（法律のきまり）</label>
      <p class="te-p" style="margin:4px 0 12px">残業は、単位に足りない分を切り捨てて計算します。遅刻・早退は実際の時刻で引きます。法律では1分単位で払うのが原則なので、職場のきまりと違うときは確認してください。</p>
      <div class="form-group">
        <label class="form-label">時間帯手当（任意）</label>
        <div class="form-row">
          <input type="number" id="jobAllowAmt" class="form-control" placeholder="円/時" value="${j ? j.allowAmt || 0 : 0}">
          <input type="number" id="jobAllowFrom" class="form-control" min="0" max="24" value="${j ? (j.allowFrom ?? 17) : 17}">
          <input type="number" id="jobAllowTo" class="form-control" min="0" max="24" value="${j ? (j.allowTo ?? 22) : 22}">
        </div>
        <div style="font-size:12px;color:var(--text-sub);margin-top:4px;line-height:1.5">左から「1時間あたりの手当（円）」「開始時」「終了時」。例：50円・17〜22時なら17時〜22時の勤務に時給+50円。なければ0。</div>
      </div>
      <div class="form-group">
        <label class="form-label">深夜手当</label>
        <div class="form-row">
          <input type="number" id="jobNight" class="form-control" placeholder="%" value="${j ? (j.nightBonusRate ?? 25) : 25}">
          <input type="number" id="jobNightFrom" class="form-control" min="0" max="24" value="${j ? (j.nightFrom ?? 22) : 22}">
          <input type="number" id="jobNightTo" class="form-control" min="0" max="24" value="${j ? (j.nightTo ?? 5) : 5}">
        </div>
        <div style="font-size:12px;color:var(--text-sub);margin-top:4px;line-height:1.5">左から「割増率（%）」「開始時」「終了時」。深夜の時間帯は、その時点の総時給（基本時給＋手当）に割増率を上乗せします。法律の最低は22〜5時で25%。</div>
      </div>
      <div class="form-group">
        <label class="form-label">1勤務あたりの支給交通費（円）</label>
        <input type="number" id="jobTrans" class="form-control" value="${j ? j.transport || 0 : 0}">
        <div style="font-size:12px;color:var(--text-sub);margin-top:4px;line-height:1.5">勤務先から<strong>支給される</strong>金額です。自分が払う実費ではありません。支給なしなら0。</div>
      </div>
      <div class="jv-h">締め日・支給日</div>
      <div class="form-group"><label class="form-label" for="jobCycle">給料が出る間隔</label><select id="jobCycle" class="form-control">${[
        ['0', '毎月1回'],
        ['14', '2週間ごと'],
        ['7', '毎週（週払い）'],
        ['1', '毎日（日払い）'],
      ]
        .map(
          ([v, l]) => `<option value="${v}" ${String(j ? cycOf(j) : 0) === v ? 'selected' : ''}>${l}</option>`
        )
        .join('')}</select></div>
      <div id="jobMonthly">
      <div class="form-row">
        <div class="form-group"><label class="form-label" for="jobCloseType">締め日</label><select id="jobCloseType" class="form-control"><option value="eom" ${!j || j.closingType !== 'custom' ? 'selected' : ''}>月末締め</option><option value="custom" ${j && j.closingType === 'custom' ? 'selected' : ''}>日にちを決める</option></select></div>
        <div class="form-group" id="jobCloseW"><label class="form-label" for="jobCloseDay">何日締めか</label><input type="number" id="jobCloseDay" class="form-control" min="1" max="30" value="${j ? j.closingDay || 15 : 15}"></div>
      </div>
      <div class="form-row" style="margin-top:10px">
        <div class="form-group"><label class="form-label" for="jobPayTiming">支給月（締めた月から見て）</label><select id="jobPayTiming" class="form-control">${[
          ['same', '当月'],
          ['next', '翌月'],
          ['next2', '翌々月'],
        ]
          .map(
            ([v, l]) =>
              `<option value="${v}" ${(j ? j.payTiming || 'same' : 'next') === v ? 'selected' : ''}>${l}</option>`
          )
          .join('')}</select></div>
        <div class="form-group"><label class="form-label" for="jobPayDay">支給日（31で月末）</label><input type="number" id="jobPayDay" class="form-control" min="1" max="31" value="${j ? j.payDay || 25 : 25}"></div>
      </div></div>
      <div id="jobCyc"><div class="form-row">
        <div class="form-group"><label class="form-label" for="jobCycClose">締め日（どれか1回分）</label><input type="date" id="jobCycClose" class="form-control" value="${(j && j.cycClose) || nDate(dNum(todayStr()) - new Date().getDay())}"></div>
        <div class="form-group"><label class="form-label" for="jobCycPay">その分の支給日</label><input type="date" id="jobCycPay" class="form-control" value="${(j && j.cycPay) || nDate(dNum(todayStr()) - new Date().getDay() + 5)}"></div>
      </div><div class="te-p" style="margin:4px 0 0">1回分の締め日と支給日を入れると、前後の回も同じ間隔で計算します。</div></div>
      <div class="form-group" style="margin-top:10px"><label class="form-label" for="jobPayAdj">支給日が土日・祝日のとき</label><select id="jobPayAdj" class="form-control">${[
        ['', 'そのままの日'],
        ['prev', '前の平日に早まる'],
        ['next', '次の平日に遅れる'],
      ]
        .map(
          ([v, l]) => `<option value="${v}" ${((j && j.payAdj) || '') === v ? 'selected' : ''}>${l}</option>`
        )
        .join('')}</select></div>
      <div id="jobHelp" style="background:var(--primary-light);border-radius:10px;padding:10px;margin:10px 0;font-size:13px;line-height:1.7"></div>
      <div class="form-row" style="margin-top:10px"><div class="form-group"><label class="form-label">カレンダーの色</label>${colorGrid('jobColors', jobCol, 'data-jc', { base: JOB_COLORS.map((h) => ({ hex: h, name: h })) })}<input type="hidden" id="jobColorVal" value="${jobCol}"></div></div>
      <div class="form-group"><label class="form-label">この勤務先の通知（カレンダーに送るとき）</label><select id="jobNotify" class="form-control">${NOTIFY_OPTS.map(([v, l]) => `<option value="${v}" ${((j && j.notify) || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <button class="btn btn-primary btn-block" id="saveJobBtn">保存する</button>
    `;
    openModal(j ? '勤務先を編集' : '勤務先を追加', html);
    bindRates(j);
    document.querySelectorAll('#jobColors [data-jc]').forEach((b) =>
      b.addEventListener('click', () => {
        gid('jobColorVal').value = b.dataset.jc;
        document
          .querySelectorAll('#jobColors [data-jc]')
          .forEach((x) => x.classList.toggle('selected', x === b));
      })
    );
    const payForm = () => {
      const g = (id) => gid(id).value,
        d = (v, a, b, z) => Math.max(a, Math.min(b, Math.round(Number(v)) || z));
      return {
        payCycle: Number(g('jobCycle')),
        cycClose: g('jobCycle') === '0' ? (j && j.cycClose) || '' : g('jobCycClose'),
        cycPay: g('jobCycle') === '0' ? (j && j.cycPay) || '' : g('jobCycPay'),
        payAdj: g('jobPayAdj'),
        closingType: g('jobCloseType'),
        closingDay: d(g('jobCloseDay'), 1, 30, 15),
        payTiming: g('jobPayTiming'),
        payDay: d(g('jobPayDay'), 1, 31, 25),
      };
    };
    const upd = () => {
      const g = (id) => gid(id),
        t = { id: j ? j.id : '-', ...payForm() },
        c = t.payCycle > 0;
      g('jobMonthly').style.display = c ? 'none' : '';
      g('jobCyc').style.display = c ? '' : 'none';
      g('jobCloseW').style.visibility = t.closingType === 'custom' ? '' : 'hidden';
      if (c && !cycOf(t)) {
        g('jobHelp').textContent = '締め日と支給日を選んでください。';
        return;
      }
      let p = payOf(todayStr(), t);
      const L = [p];
      while (L.length < 3) L.push((p = payOf(nDate(dNum(p.to) + 1), t)));
      g('jobHelp').innerHTML =
        `<b>${payRule(t)}</b>${L.map((x) => `<br>${mdS(x.from)}${x.from === x.to ? '' : `〜${mdS(x.to)}`}の勤務 → <b>${mdw(x.pay)}</b>に支給`).join('')}`;
    };
    [
      'jobCycle',
      'jobCycClose',
      'jobCycPay',
      'jobPayAdj',
      'jobCloseType',
      'jobCloseDay',
      'jobPayTiming',
      'jobPayDay',
    ].forEach((id) => {
      const e = gid(id);
      e.addEventListener('input', upd);
      e.addEventListener('change', upd);
    });
    upd();
    gid('saveJobBtn').addEventListener('click', () => {
      const name = gid('jobName').value.trim();
      if (!name) {
        alert('勤務先名を入力してください');
        return;
      }
      const pf = payForm();
      if (pf.payCycle && !cycOf(pf)) {
        alert('締め日と支給日を選んでください');
        return;
      }
      if (pf.payCycle && pf.cycPay < pf.cycClose) {
        alert('支給日は、締め日と同じ日か、それより後の日にしてください');
        return;
      }
      const data = {
        name,
        status: gid('jobStatus').value,
        rates: readRates(),
        hourlyRate: rateOn({ rates: readRates() }, todayStr()),
        holPrem: Number(gid('jobHolPrem').value || 0),
        holPremType: gid('jobHolType').value,
        holDays: Object.fromEntries(
          [...document.querySelectorAll('[data-hp]')].map((x) => [x.dataset.hp, x.checked])
        ),
        breakRule: gid('jobBreakRule').value,
        otUnit: Number(gid('jobOtUnit').value) || 1,
        earlyPaid: gid('jobEarly').value === '1',
        ot8: gid('jobOt8').checked,
        nightBonusRate: Number(gid('jobNight').value || 25),
        nightFrom: Number(gid('jobNightFrom').value || 22),
        nightTo: Number(gid('jobNightTo').value || 5),
        allowAmt: Number(gid('jobAllowAmt').value || 0),
        allowFrom: Number(gid('jobAllowFrom').value || 17),
        allowTo: Number(gid('jobAllowTo').value || 22),
        transport: Number(gid('jobTrans').value || 0),
        ...pf,
        color: gid('jobColorVal').value,
        notify: gid('jobNotify').value,
      };
      if (j && j.color && j.color !== data.color) {
        // 勤務先の色を変えたら、同じ色だった登録済み・下書きシフトもそろえる
        const old = j.color;
        state.events.forEach((e) => {
          if (e.jobId === j.id && e.color === old) e.color = data.color;
        });
        (state.shiftDrafts || []).forEach((x) => {
          if (x.jobId === j.id && x.color === old) x.color = data.color;
        });
      }
      if (j) Object.assign(j, data);
      else state.jobs.push({ id: uid(), ...data });
      saveState();
      closeModal();
      renderSalaryPage();
    });
  }

  // ===== 収入の明細（支給日ごと） =====
  const mdS = (ds) => `${Number(ds.slice(5, 7))}/${Number(ds.slice(8, 10))}`;
  function openIncome(o) {
    let m = o.m || 0,
      f = o.f || '',
      yr = o.y || salaryYear;
    const open = new Set(o.open || []);
    openModal('収入の明細', '<div id="incRoot"></div>');
    const R = gid('incRoot');
    const draw = () => {
      const Y = yr,
        td = todayStr(),
        led = payLedger(Y),
        oth = otherSum(Y).L,
        man = state.manualIncomes.filter((x) => Number(x.year) === Y),
        H = (h) => `${Math.round(h * 10) / 10}時間`;
      const it = [
        ...led.map((x) => ({
          k: x.jobId,
          m: x.month,
          d: x.pay,
          v: x.uw + x.ut,
          x,
          done: !!x.act || x.pay <= td,
        })),
        ...oth.map((x) => ({
          k: '_o',
          m: Number(x.date.slice(5, 7)),
          d: x.date,
          v: oiNet(x),
          o: x,
          done: x.date <= td,
        })),
        ...man.map((x) => ({
          k: '_m',
          m: Number(x.month),
          d: `${Y}-${String(x.month).padStart(2, '0')}-99`,
          v: Number(x.amount || 0),
          a: x,
          done: true,
        })),
      ];
      const src = [
        ...state.jobs.map((j) => [j.id, j.name, j.color]),
        ['_m', '過去の給料（手入力）', '#64748b'],
        ['_o', 'バイト以外', '#0d9488'],
      ].filter((q) => it.some((i) => i.k === q[0]));
      if (f && !src.some((q) => q[0] === f)) f = '';
      const inM = it.filter((i) => !m || i.m === m),
        sum = (L) => L.reduce((a, i) => a + i.v, 0),
        L = inM.filter((i) => !f || i.k === f).sort((a, b) => a.d.localeCompare(b.d));
      const by = {};
      L.forEach((i) => (by[i.m] || (by[i.m] = [])).push(i));
      const nx =
        m || f
          ? []
          : payLedger(Y + 1)
              .map((x) => ({
                x,
                v: x.act
                  ? 0
                  : x.shifts
                      .filter((q) => q.e.date.slice(0, 4) === String(Y))
                      .reduce((a, q) => a + q.c.total, 0),
              }))
              .filter((q) => q.v);
      const one = (i) => {
        if (i.o)
          return `<div class="inc-p"><button type="button" class="inc-r" data-ino="${i.o.id}"><span><b>${oiKind(i.o.kind)[1]} ${esc(i.o.title || oiKind(i.o.kind)[2])}</b><small>${mdw(i.d)}・数え方：${OI_TX[i.o.tx][0]}</small></span><span><b>${yen(i.v)}</b><small>${i.done ? '入金済み' : '予定'}</small></span></button></div>`;
        if (i.a)
          return `<div class="inc-p"><div class="inc-r"><span><b>過去の給料（手入力）</b><small>${esc(i.a.memo || '給料として計算')}</small></span><span><b>${yen(i.v)}</b></span></div></div>`;
        const x = i.x,
          j = jobById(x.jobId),
          on = open.has(x.key);
        return `<div class="inc-p"><button type="button" class="inc-r" data-inp="${x.key}" aria-expanded="${on}"><i style="background:${j.color}"></i><span><b>${esc(j.name)}</b><small>${mdw(x.pay)}支給${x.moved ? '（変更済み）' : ''}${x.from ? `<br>${mdS(x.from)}〜${mdS(x.to)}の勤務・${x.n}回・${H(x.h)}` : ''}</small></span><span><b>${yen(i.v)}</b><small class="${x.act ? 'ok' : ''}">${x.act ? '実際の額' : i.done ? '支給済み（見込み）' : '予定'}</small></span><em>${on ? '▲' : '▼'}</em></button>${
          !on
            ? ''
            : `<div class="inc-d">
          ${
            x.shifts
              .map((q) => {
                const rt = rateOn(j, q.e.date),
                  ex = q.c.wage - Math.round(rt * q.c.workHours);
                const f = q.c.eff;
                if (f && f.absent)
                  return `<div class="inc-s"><span><b>${mdw(q.e.date)}　${q.e.startTime}〜${q.e.endTime}</b><small class="ac-bad">当欠</small></span><b>${yen(0)}</b></div>`;
                return `<div class="inc-s"><span><b>${mdw(q.e.date)}　${f && f.in && f.out ? `${q.e.act.in}〜${q.e.act.out}` : `${q.e.startTime}〜${q.e.endTime}`}</b>${f ? `<small>予定 ${q.e.startTime}〜${q.e.endTime}${effText(f) ? `・<span class="${f.late || f.early ? 'ac-bad' : 'ac-ok'}">${effText(f)}</span>` : ''}</small>` : ''}<small>時給${yen(rt)}×${Math.round(q.c.workHours * 100) / 100}時間${q.c.breakMins ? `（休憩${q.c.breakMins}分）` : ''}${ex > 1 ? `・手当など${yen(ex)}` : ''}${q.c.transport ? `・交通費${yen(q.c.transport)}` : ''}</small></span><b>${yen(q.c.total)}</b></div>`;
              })
              .join('') ||
            '<div class="te-p" style="margin:6px 0">この期間のシフトは登録されていません。</div>'
          }
          <div class="inc-f"><span>シフトからの見込み</span><b>${yen(x.w + x.t)}</b></div><div class="inc-f sub"><span>給与 ${yen(x.w)}・交通費 ${yen(x.t)}</span></div>
          ${x.act ? `<div class="inc-f"><span>実際の総支給額</span><b>${yen(x.act.total)}</b></div>${x.act.net ? `<div class="inc-f sub"><span>手取り ${yen(x.act.net)}</span></div>` : ''}` : ''}
          <div class="inc-b">${x.merged ? '' : `<label>支給日を変更<input type="date" class="form-control" data-inm="${x.key}" value="${x.pay}"></label>${x.moved ? `<button type="button" class="sm-link" data-inx="${x.key}">元の支給日（${mdS(x.plan)}）にもどす</button>` : ''}`}<button type="button" class="btn btn-secondary btn-block" data-ina="${x.jobId}|${x.nm || x.to}">${x.act ? '実際の額を直す' : '給料明細の額を入れる'}</button></div></div>`
        }</div>`;
      };
      R.innerHTML = `<div class="wf-nav"><button data-iny="-1" aria-label="前の${m ? '月' : '年'}">◀</button><b>${Y}年${m ? `${m}月` : ''}</b><button data-iny="1" aria-label="次の${m ? '月' : '年'}">▶</button></div>
        <div class="big-income" style="text-align:center">${yen(sum(L))}</div><div class="income-breakdown" style="text-align:center">支給済み ${yen(sum(L.filter((i) => i.done)))} ＋ 予定 ${yen(sum(L.filter((i) => !i.done)))}</div>${m ? '<button type="button" class="hm-more inc-all" data-iny="0">1年分を見る ›</button>' : ''}
        ${
          src.length
            ? `<div class="jv-h">どこからの収入か</div>${src
                .map((q) => {
                  const v = sum(inM.filter((i) => i.k === q[0])),
                    t = sum(inM);
                  return `<button type="button" class="inc-w ${f === q[0] ? 'on' : ''}" data-inf="${q[0]}"><span><i style="background:${q[2]}"></i>${esc(q[1])}</span><b>${yen(v)}</b><div class="progress-bg"><div class="progress-fill" style="width:${t > 0 ? Math.max(0, Math.min(100, (v / t) * 100)) : 0}%;background:${q[2]}"></div></div></button>`;
                })
                .join(
                  ''
                )}<p class="te-p" style="margin:4px 0 0">${f ? '下はこの勤務先などの分だけです。もう一度押すと全部にもどります。' : '押すと、その分だけにしぼれます。'}</p>`
            : ''
        }
        <div class="jv-h">支給日ごとの明細</div>${
          Object.keys(by)
            .map(Number)
            .sort((a, b) => a - b)
            .map(
              (k) =>
                `<div class="inc-m"><b>${k}月</b><b>${yen(sum(by[k]))}</b></div>${by[k].map(one).join('')}`
            )
            .join('') || '<div class="empty-state">この期間に入る収入はありません</div>'
        }
        ${nx.length ? `<div class="inc-n"><b>${Y}年に働いて、${Y + 1}年に支給される分：${yen(nx.reduce((a, q) => a + q.v, 0))}</b><br>${nx.map((q) => `${esc(jobById(q.x.jobId).name)} ${yen(q.v)}（${mdw(q.x.pay)}支給）`).join('、')}<br>年収は支給日で数えるので、${Y}年の合計には入りません。</div>` : ''}
        <p class="te-p" style="margin:10px 0 0">勤務先の締め日と支給日に合わせて分けています。ルールは、バイト画面の「勤務先と時給」の ✎ で変えられます。</p>`;
    };
    draw();
    const chg = () => {
      saveState();
      renderSalaryPage();
      draw();
    };
    R.onchange = (e) => {
      const k = e.target.dataset.inm;
      if (!k || !e.target.value) return;
      state.payMoves = { ...(state.payMoves || {}), [k]: e.target.value };
      const y = Number(e.target.value.slice(0, 4)),
        mo = Number(e.target.value.slice(5, 7));
      if (y !== yr || (m && mo !== m)) {
        yr = y;
        if (m) m = mo;
      }
      chg();
      toast(`支給日を${mdw(e.target.value)}に変えました`);
    };
    R.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.iny) {
        const v = Number(d.iny);
        if (!v) m = 0;
        else if (m) {
          m += v;
          if (m < 1) {
            m = 12;
            yr--;
          } else if (m > 12) {
            m = 1;
            yr++;
          }
        } else yr += v;
        draw();
      } else if (d.inf) {
        f = f === d.inf ? '' : d.inf;
        draw();
      } else if (d.inp) {
        if (open.has(d.inp)) open.delete(d.inp);
        else open.add(d.inp);
        draw();
      } else if (d.inx) {
        const v = { ...state.payMoves };
        delete v[d.inx];
        state.payMoves = v;
        const k = d.inx.split('|'),
          p = payOf(k[1], jobById(k[0]));
        yr = Number(p.pay.slice(0, 4));
        if (m) m = Number(p.pay.slice(5, 7));
        chg();
      } else if (d.ina) {
        const [a, v] = d.ina.split('|');
        openActual(a, v, { y: yr, m, f, open: [...open] });
      } else if (d.ino) openOther(d.ino);
    };
  }

  // ===== バイト以外の収入 =====
  let oiAll = false;
  function renderOther() {
    const el = gid('otherCard');
    if (!el) return;
    const o = otherSum(salaryYear),
      L = o.L.slice().sort((a, b) => b.date.localeCompare(a.date)),
      t = todayStr();
    el.innerHTML = `<div class="card-title"><span>バイト以外の収入</span><button class="btn btn-primary btn-sm" data-oi="new">＋ 追加</button></div>
      ${
        L.length
          ? `<div class="oi-s"><b>${yen(L.reduce((a, x) => a + oiNet(x), 0))}</b><small>${salaryYear}年・${L.length}件</small></div>
      <div class="oi-c"><div><small>壁に入る分</small><b>${yen(o.wage + o.misc + o.temp)}</b></div><div><small>壁に入らない分</small><b>${yen(L.reduce((a, x) => a + oiNet(x), 0) - o.wage - o.misc - o.temp)}</b></div></div>
      ${o.tempAll > 0 ? `<p class="te-p" style="margin:0 0 8px">一時所得は1年で${yen(o.tempAll)}。50万円${o.temp ? `を超えたので、超えた分の半分（${yen(o.temp)}）を税金の壁に入れています。` : '以下なので、壁には入りません。'}</p>` : ''}
      ${o.gift > 1100000 ? '<p class="oi-w">人からもらったお金が1年で110万円を超えています。贈与税の申告が必要なことがあるので、家族や税務署に確認してください（生活費や、常識的な額のお年玉・お祝いは対象外です）。</p>' : ''}
      ${(oiAll ? L : L.slice(0, 5))
        .map((x) => {
          const k = oiKind(x.kind);
          return `<button type="button" class="oi-r" data-oi="${x.id}"><i>${k[1]}</i><span><b>${esc(x.title || k[2])}</b><small>${mdw(x.date)}${x.date > t ? '・予定' : ''}・${OI_TX[x.tx][0]}</small></span><b>${yen(oiNet(x))}</b></button>`;
        })
        .join(
          ''
        )}${L.length > 5 ? `<button class="hm-more" data-oi="more">${oiAll ? '少なく表示' : `ほか${L.length - 5}件を見る`}</button>` : ''}`
          : '<p class="te-p" style="margin:0 0 6px">お年玉、お小遣い、ボーナス、売買、ギャンブルなど、シフト以外で入ったお金を記録できます。年収の壁に入るかどうかも、種類に合わせて計算します。</p>'
      }
      <details class="oi-h"><summary>年収の壁での数え方</summary><p style="margin:8px 0">「年収の壁」は、こえると税金や社会保険料がかかったり、親の扶養から外れたりする金額の目安です。入ったお金の種類によって、壁に入る額が変わります。</p>${[
        [
          'none',
          '人からもらった・税金がかからない',
          'お年玉、お小遣い、不用品を売ったお金、宝くじ、給付の奨学金',
        ],
        ['wage', '働いた先からもらった', 'ボーナス、寸志'],
        ['misc', '自分で売った・仕事を受けた', '転売、副業、投資'],
        ['temp', 'たまたま当たった', 'ギャンブル、懸賞、賞金'],
      ]
        .map(
          ([k, q, l]) =>
            `<div class="oi-e"><b>${OI_TX[k][0]}</b><span>${q}</span><p>${OI_EX[k][1]}</p><p>${OI_EX[k][2]}</p><small>${l}</small></div>`
        )
        .join(
          ''
        )}<p>目安の計算です。社会保険の扶養は、健康保険組合によって数え方が違います。もうけや一時所得が出たら、確定申告や住民税の申告が必要かも、税務署や自治体で確認してください。</p></details>`;
    el.onclick = (e) => {
      const b = e.target.closest('[data-oi]');
      if (!b) return;
      if (b.dataset.oi === 'more') {
        oiAll = !oiAll;
        renderOther();
      } else openOther(b.dataset.oi === 'new' ? null : b.dataset.oi);
    };
  }
  function openOther(id) {
    const x = id && state.otherIncomes.find((v) => v.id === id);
    let kind = x ? x.kind : 'otoshi',
      tx = x ? x.tx : oiKind(kind)[3];
    const td = todayStr(),
      d0 = x ? x.date : String(salaryYear) === td.slice(0, 4) ? td : `${salaryYear}-01-01`;
    openModal(
      x ? 'バイト以外の収入を編集' : 'バイト以外の収入を追加',
      `<div class="form-group"><span class="form-label">種類</span><div class="jv-chips oi-k" id="oiK"></div><p class="te-p" id="oiN" style="margin:8px 0 0"></p></div>
      <div class="form-row"><div class="form-group"><label class="form-label" for="oiD">入った日</label><input type="date" id="oiD" class="form-control" value="${d0}"></div><div class="form-group"><label class="form-label" for="oiA" id="oiAL"></label><input type="number" inputmode="numeric" min="0" id="oiA" class="form-control" value="${x ? x.amount : ''}" placeholder="例：10000"></div></div>
      <div class="form-group" id="oiCW"><label class="form-label" for="oiC" id="oiCL"></label><input type="number" inputmode="numeric" min="0" id="oiC" class="form-control" value="${x && x.cost ? x.cost : ''}" placeholder="なければ空のまま"></div>
      <div class="form-group"><label class="form-label" for="oiT">名前・メモ（任意）</label><input type="text" id="oiT" class="form-control" value="${x ? esc(x.title || '') : ''}" placeholder="例：おばあちゃんから"></div>
      <div class="form-group"><label class="form-label" for="oiX">年収の壁での数え方</label><select id="oiX" class="form-control">${Object.entries(
        OI_TX
      )
        .map(([k, v]) => `<option value="${k}">${v[0]}</option>`)
        .join('')}</select><div class="oi-n" id="oiXn"></div></div>
      ${x ? '' : '<div class="form-group"><label class="form-label" for="oiR">毎月もらう場合：何か月分入れるか</label><input type="number" inputmode="numeric" min="1" max="12" id="oiR" class="form-control" value="1"></div>'}
      <button class="btn btn-primary btn-block" id="oiS">保存する</button>${x ? '<button class="btn btn-block" id="oiDel" style="margin-top:8px;background:#fee2e2;color:#b91c1c">削除</button>' : ''}`
    );
    const draw = () => {
      const c = tx === 'misc' || tx === 'temp';
      gid('oiK').innerHTML = OI_KINDS.map(
        (k) =>
          `<button type="button" data-k="${k[0]}" class="${k[0] === kind ? 'on' : ''}">${k[1]} ${k[2]}</button>`
      ).join('');
      gid('oiN').textContent = oiKind(kind)[4];
      gid('oiX').value = tx;
      gid('oiXn').innerHTML = `${OI_EX[tx][0]}<br>${OI_EX[tx][1]}<br><b>${OI_EX[tx][2]}</b>`;
      gid('oiCW').style.display = c ? '' : 'none';
      gid('oiAL').textContent = kind === 'gamble' ? '払い戻された額（円）' : '入った金額（円）';
      gid('oiCL').textContent =
        kind === 'gamble' ? '当たった分にかけたお金（円）' : 'かかったお金（仕入れ・送料・手数料など、円）';
    };
    draw();
    gid('oiK').onclick = (e) => {
      const b = e.target.closest('[data-k]');
      if (!b) return;
      kind = b.dataset.k;
      tx = oiKind(kind)[3];
      draw();
    };
    gid('oiX').onchange = (e) => {
      tx = e.target.value;
      draw();
    };
    if (x)
      gid('oiDel').onclick = () => {
        if (!confirm('この収入を削除しますか？')) return;
        state.otherIncomes = state.otherIncomes.filter((v) => v !== x);
        saveState();
        closeModal();
        renderSalaryPage();
      };
    gid('oiS').onclick = () => {
      const amount = Math.round(Number(gid('oiA').value)),
        cost = tx === 'misc' || tx === 'temp' ? Math.round(Number(gid('oiC').value || 0)) : 0,
        date = gid('oiD').value,
        title = gid('oiT').value.trim();
      if (!(amount > 0)) {
        alert('金額を入力してください');
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        alert('入った日を選んでください');
        return;
      }
      if (!(cost >= 0)) {
        alert('かかったお金は0以上で入力してください');
        return;
      }
      const v = { kind, tx, date, amount, cost, title };
      if (x) Object.assign(x, v);
      else {
        const n = Math.max(1, Math.min(12, Math.round(Number(gid('oiR').value)) || 1)),
          [Y, M, D] = date.split('-').map(Number);
        for (let i = 0; i < n; i++) {
          const last = new Date(Y, M + i, 0).getDate();
          state.otherIncomes.push({
            id: uid(),
            ...v,
            date: fmtDate(new Date(Y, M - 1 + i, Math.min(D, last))),
          });
        }
      }
      salaryYear = Number(date.slice(0, 4));
      saveState();
      closeModal();
      renderSalaryPage();
      toast('保存しました');
    };
  }

  function renderManualIncomeList() {
    const el = gid('manualIncomeList');
    const items = state.manualIncomes.filter((mi) => Number(mi.year) === salaryYear);
    if (!items.length) {
      el.innerHTML = `<div class="empty-state">手入力データはありません</div>`;
      return;
    }
    el.innerHTML = items
      .map(
        (mi) => `
      <div class="task-item">
        <div class="task-body">
          <div class="task-title">${mi.month}月分：${yen(mi.amount)}</div>
          <div class="task-meta">${esc(mi.memo || '手入力（給与として加算）')}</div>
        </div>
        <button class="nav-del-btn" data-del-mi="${mi.id}">🗑</button>
      </div>
    `
      )
      .join('');
    el.querySelectorAll('[data-del-mi]').forEach((b) =>
      b.addEventListener('click', () => {
        state.manualIncomes = state.manualIncomes.filter((x) => x.id !== b.dataset.delMi);
        saveState();
        renderSalaryPage();
      })
    );
  }

  gid('openAddManualIncomeBtn').addEventListener('click', () => {
    const html = `
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">年</label>
          <input type="number" id="miYear" class="form-control" value="${salaryYear}">
        </div>
        <div class="form-group">
          <label class="form-label">月</label>
          <input type="number" id="miMonth" class="form-control" min="1" max="12" value="${new Date().getMonth() + 1}">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">支給金額（円）</label>
        <input type="number" id="miAmount" class="form-control" placeholder="例：65000">
      </div>
      <div class="form-group">
        <label class="form-label">メモ（任意）</label>
        <input type="text" id="miMemo" class="form-control" placeholder="例：前のバイトの分">
      </div>
      <button class="btn btn-primary btn-block" id="saveMiBtn">追加する</button>
    `;
    openModal('過去月給料を手入力', html);
    gid('saveMiBtn').addEventListener('click', () => {
      const amount = Number(gid('miAmount').value || 0);
      if (!amount) {
        alert('金額を入力してください');
        return;
      }
      state.manualIncomes.push({
        id: uid(),
        year: Number(gid('miYear').value),
        month: Number(gid('miMonth').value),
        amount,
        memo: gid('miMemo').value.trim(),
      });
      saveState();
      closeModal();
      renderSalaryPage();
    });
  });

  // ===== 準備・買い物メモ =====
  const SHOP_CATS = [
    ['buy', '🛒', '買い物'],
    ['bag', '🎒', '持ち物'],
    ['doc', '📄', '手続き'],
    ['etc', '📌', 'その他'],
  ];
  let shopFilter = 'all';
  const shopCat = (it) => SHOP_CATS.find((c) => c[0] === it.cat) || SHOP_CATS[3];
  gid('shopCatInput').innerHTML = SHOP_CATS.map(
    (c) => `<option value="${c[0]}">${c[1]} ${c[2]}</option>`
  ).join('');
  gid('addShopBtn').addEventListener('click', () => {
    const title = gid('shopTitleInput').value.trim();
    if (!title) return;
    const date = gid('shopDateInput').value;
    state.shopping.unshift({
      id: uid(),
      title,
      date,
      cat: gid('shopCatInput').value,
      done: false,
    });
    gid('shopTitleInput').value = '';
    saveState();
    renderShopping();
  });
  gid('shClearBtn').addEventListener('click', () => {
    const n = state.shopping.filter((x) => x.done).length;
    if (!n) return;
    if (!confirm('完了済みの' + n + '件を削除しますか？')) return;
    state.shopping = state.shopping.filter((x) => !x.done);
    saveState();
    renderShopping();
  });

  function renderShopping() {
    const todayS = fmtDate(new Date()),
      lim = fmtDate(new Date(Date.now() + 3 * 86400000));
    const open = state.shopping.filter((x) => !x.done);
    gid('shStats').innerHTML =
      `<div class="sh-stat">未完了<b>${open.length}</b></div><div class="sh-stat w">期限3日以内<b>${open.filter((x) => x.date && x.date <= lim).length}</b></div><div class="sh-stat g">完了済み<b>${state.shopping.length - open.length}</b></div>`;
    const chips = gid('shChips');
    chips.innerHTML = [['all', 'すべて']]
      .concat(SHOP_CATS.map((c) => [c[0], c[2]]))
      .map(([k, l]) => `<button class="sh-chip ${shopFilter === k ? 'on' : ''}" data-f="${k}">${l}</button>`)
      .join('');
    chips.onclick = (e) => {
      const b = e.target.closest('[data-f]');
      if (b) {
        shopFilter = b.dataset.f;
        renderShopping();
      }
    };
    const el = gid('shopList');
    const list = state.shopping
      .filter((x) => shopFilter === 'all' || shopCat(x)[0] === shopFilter)
      .sort(
        (a, b) =>
          a.done - b.done ||
          ((a.date || '9999') < (b.date || '9999') ? -1 : (a.date || '9999') > (b.date || '9999') ? 1 : 0)
      );
    if (!list.length) {
      el.innerHTML = `<div class="empty-state">メモはありません</div>`;
      return;
    }
    el.innerHTML = list
      .map((it) => {
        const c = shopCat(it),
          late = !it.done && it.date && it.date < todayS;
        return `
      <div class="sh-it">
        <button class="check-circle ${it.done ? 'checked' : ''}" data-s-toggle="${it.id}">${it.done ? '✓' : ''}</button>
        <div class="sh-b">
          <div class="sh-tt ${it.done ? 'done' : ''}">${esc(it.title)}</div>
          <div class="sh-m"><span class="sh-tag ${c[0]}">${c[1]} ${c[2]}</span>${it.date ? `<span class="${late ? 'sh-late' : ''}">期限：${esc(it.date)}${late ? '（期限切れ）' : ''}</span>` : ''}</div>
        </div>
        <button class="nav-del-btn" data-s-del="${it.id}">🗑</button>
      </div>`;
      })
      .join('');
    el.querySelectorAll('[data-s-toggle]').forEach((b) =>
      b.addEventListener('click', () => {
        const it = state.shopping.find((x) => x.id === b.dataset.sToggle);
        if (it) {
          it.done = !it.done;
          saveState();
          renderShopping();
        }
      })
    );
    el.querySelectorAll('[data-s-del]').forEach((b) =>
      b.addEventListener('click', () => {
        state.shopping = state.shopping.filter((x) => x.id !== b.dataset.sDel);
        saveState();
        renderShopping();
      })
    );
  }

  // ===== リンク集 =====
  function renderLinks() {
    const grid = gid('linksGrid'),
      guide = gid('linkGuide');
    if (!state.links.length) guide.open = true; // まだ1件もない人には、使い方を開いて見せる
    grid.innerHTML = state.links
      .map((l) => {
        const safeHref = isValidUrl(l.url) ? esc(l.url) : '#';
        return `<div class="link-card">
        <a href="${safeHref}" target="_blank" rel="noopener" style="text-decoration:none; color:inherit; flex:1;">
          <div class="link-card-title">${esc(l.title)}</div>
          <div class="link-card-url">${esc(l.url)}</div>
        </a>
        <div class="link-card-actions">
          <button class="btn btn-secondary btn-sm" style="padding:3px 8px;font-size:11px;" data-edit-link="${l.id}">編集</button>
          <button class="btn btn-danger btn-sm" style="padding:3px 8px;font-size:11px;" data-del-link="${l.id}">削除</button>
        </div>
      </div>`;
      })
      .join('');
    grid
      .querySelectorAll('[data-edit-link]')
      .forEach((b) => b.addEventListener('click', () => openLinkModal(b.dataset.editLink)));
    grid.querySelectorAll('[data-del-link]').forEach((b) =>
      b.addEventListener('click', () => {
        if (!confirm('リンクを削除しますか？')) return;
        state.links = state.links.filter((x) => x.id !== b.dataset.delLink);
        saveState();
        renderLinks();
      })
    );
  }
  gid('openAddLinkBtn').addEventListener('click', () => openLinkModal(null));
  function openLinkModal(editId) {
    const l = editId ? state.links.find((x) => x.id === editId) : null;
    const html = `
      <div class="form-group">
        <label class="form-label" for="lnkTitle">名前</label>
        <input type="text" id="lnkTitle" class="form-control" value="${l ? esc(l.title) : ''}" placeholder="例：学校のポータルサイト">
      </div>
      <div class="form-group">
        <label class="form-label" for="lnkUrl">サイトのURL</label>
        <input type="url" id="lnkUrl" class="form-control" value="${l ? esc(l.url) : ''}" placeholder="例：https://example.com" autocapitalize="off" autocorrect="off">
        <p class="te-p" style="margin:6px 0 0">サイトを開いてURLをコピーし、ここを長押しして「ペースト」を選びます。</p>
      </div>
      <button class="btn btn-primary btn-block" id="saveLnkBtn">保存する</button>
    `;
    openModal(l ? 'リンクを編集' : 'リンクを追加', html);
    gid('saveLnkBtn').addEventListener('click', () => {
      const title = gid('lnkTitle').value.trim();
      let url = gid('lnkUrl').value.trim();
      if (url && !/^[a-z][a-z0-9+.-]*:/i.test(url)) url = 'https://' + url; // 「example.com」だけでも保存できるように
      if (!title) {
        alert('名前を入力してください');
        return;
      }
      if (!isValidUrl(url) || !/^https?:\/\/[^\s\/]+\.[^\s]+/i.test(url)) {
        alert('URLが正しくないようです。サイトのURLをコピーして、貼り付けてください');
        return;
      }
      if (l) {
        l.title = title;
        l.url = url;
      } else state.links.push({ id: uid(), title, url });
      if (!l && state.links.length === 1) gid('linkGuide').open = false;
      saveState();
      closeModal();
      renderLinks();
    });
  }

  // ===== 目次ページのレイアウト =====
  const t2m = (x) => {
    const m = /^(\d{1,2}):(\d{2})/.exec(x || '');
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const m2t = (m) => {
    m = ((m % 1440) + 1440) % 1440;
    return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  };
  const fld = (l, id, v, t = 'text', ph = '') =>
    `<div class="form-group"><label class="form-label">${l}</label><input type="${t}" id="${id}" class="form-control" value="${esc(String(v ?? ''))}" placeholder="${esc(ph)}"></div>`;
  function cpModal(title, html, onSave, onDel) {
    openModal(
      title,
      html +
        `<button class="btn btn-primary btn-block" id="cmSave">保存</button>${onDel ? '<button class="btn btn-block" id="cmDel" style="margin-top:8px;background:#fee2e2;color:#b91c1c">削除</button>' : ''}`
    );
    gid('cmSave').onclick = () => {
      if (onSave() !== false) {
        saveState();
        closeModal();
        renderCustomPage();
      }
    };
    if (onDel)
      gid('cmDel').onclick = () => {
        onDel();
        saveState();
        closeModal();
        renderCustomPage();
      };
  }
  function pageMenu(cp) {
    openModal(
      'ページの管理',
      fld('ページ名', 'pmName', cp.name) +
        '<button class="btn btn-primary btn-block" id="pmSave">名前を保存</button>' +
        (cp.fixed
          ? '<div style="font-size:12px;color:var(--text-sub);margin-top:8px">このページはメニューの固定ページなので削除できません。</div>'
          : '<button class="btn btn-block" id="pmDel" style="margin-top:8px;background:#fee2e2;color:#b91c1c">このページを削除</button>')
    );
    gid('pmSave').onclick = () => {
      const n = gid('pmName').value.trim();
      if (!n) return;
      cp.name = n;
      saveState();
      closeModal();
      gid('currentPageBadge').textContent = n;
      renderDrawer();
      renderCustomPage();
    };
    if (gid('pmDel')) gid('pmDel').onclick = () => confirmDeletePage(cp.id);
  }
  function renderLayout(cp, lay, area) {
    if (!['check', 'cards', 'memo', 'progress', 'kanban', 'commute'].includes(lay)) lay = 'check';
    if (lay === 'commute') {
      renderCommute(cp, area);
      return;
    }
    cp.items = cp.items || [];
    const it = (id) => cp.items.find((x) => x.id === id);
    const re = () => {
      saveState();
      renderCustomPage();
    };
    const today = new Date().getMonth() + 1 + '/' + new Date().getDate();
    const empty = (t) => `<div class="empty-state">${t}</div>`;
    const addBtn = (t) =>
      `<button class="btn btn-primary btn-block" data-act="add" style="margin-top:10px">＋ ${t}</button>`;
    let body = '',
      act = () => {};
    if (lay === 'check') {
      body =
        (cp.items
          .map(
            (x) =>
              `<div class="task-item"><button class="check-circle ${x.done ? 'checked' : ''}" data-act="tog" data-id="${x.id}">${x.done ? '✓' : ''}</button><div class="task-body"><div class="task-title ${x.done ? 'done' : ''}">${esc(x.title)}</div>${x.date ? `<div class="task-meta">期限：${esc(x.date)}</div>` : ''}</div><button class="nav-del-btn" data-act="del" data-id="${x.id}">🗑</button></div>`
          )
          .join('') || empty('項目がありません')) + addBtn('項目を追加');
      act = (a, id) => {
        if (a === 'tog') {
          const x = it(id);
          if (x) {
            x.done = !x.done;
            re();
          }
        } else if (a === 'del') {
          cp.items = cp.items.filter((x) => x.id !== id);
          re();
        } else if (a === 'add')
          cpModal('項目を追加', fld('内容', 'f1', '') + fld('期限（任意）', 'f2', '', 'date'), () => {
            const t = gid('f1').value.trim();
            if (!t) return false;
            cp.items.unshift({ id: uid(), title: t, date: gid('f2').value, done: false });
          });
      };
    } else if (lay === 'cards') {
      body =
        (cp.items.length
          ? `<div class="cp-grid2">${cp.items.map((x) => `<div class="cp-card" data-act="edit" data-id="${x.id}"><b>${esc(x.title)}</b>${x.tag ? `<span class="cp-tag">${esc(x.tag)}</span>` : ''}<div class="cp-note">${esc(x.note || '')}</div></div>`).join('')}</div>`
          : empty('カードがありません')) + addBtn('カードを追加');
      const open = (x) =>
        cpModal(
          x ? 'カードを編集' : 'カードを追加',
          fld('タイトル', 'f1', x && x.title) +
            fld('タグ（任意）', 'f2', x && x.tag, 'text', '例：お店') +
            fld('ひとこと', 'f3', x && x.note),
          () => {
            const t = gid('f1').value.trim();
            if (!t) return false;
            const d = { title: t, tag: gid('f2').value.trim(), note: gid('f3').value.trim() };
            if (x) Object.assign(x, d);
            else cp.items.push({ id: uid(), ...d });
          },
          x &&
            (() => {
              cp.items = cp.items.filter((y) => y !== x);
            })
        );
      act = (a, id) => {
        if (a === 'add') open(null);
        else if (a === 'edit') open(it(id));
      };
    } else if (lay === 'memo') {
      if (cp.memo && !cp.items.length) {
        cp.items.push({ id: uid(), title: 'メモ', body: cp.memo, date: today });
        cp.memo = '';
        saveState();
      }
      body =
        (cp.items
          .map(
            (x) =>
              `<details class="cp-det"><summary><b>${esc(x.title)}</b> <small>${esc(x.date || '')}</small></summary><div class="cp-body">${esc(x.body || '')}</div><button class="btn btn-secondary btn-sm" data-act="edit" data-id="${x.id}">編集</button></details>`
          )
          .join('') || empty('メモがありません')) + addBtn('メモを追加');
      const open = (x) =>
        cpModal(
          x ? 'メモを編集' : 'メモを追加',
          fld('タイトル', 'f1', x ? x.title : today + ' メモ') +
            `<div class="form-group"><label class="form-label">内容</label><textarea id="f2" class="form-control" rows="8">${esc(x ? x.body || '' : '')}</textarea></div>`,
          () => {
            const t = gid('f1').value.trim();
            if (!t) return false;
            const d = { title: t, body: gid('f2').value };
            if (x) Object.assign(x, d);
            else cp.items.unshift({ id: uid(), date: today, ...d });
          },
          x &&
            (() => {
              cp.items = cp.items.filter((y) => y !== x);
            })
        );
      act = (a, id) => {
        if (a === 'add') open(null);
        else if (a === 'edit') open(it(id));
      };
    } else if (lay === 'progress') {
      const pct = (x) =>
        Number(x.goal) > 0 ? Math.min(100, Math.round((Number(x.cur) / Number(x.goal)) * 100)) : 0;
      body =
        (cp.items
          .map(
            (x) =>
              `<div class="cp-pg"><div class="row"><b data-act="edit" data-id="${x.id}">${esc(x.name)}</b><span><button class="cp-mini" data-act="step" data-id="${x.id}" data-i="-1">−</button><button class="cp-mini" data-act="step" data-id="${x.id}" data-i="1">＋</button></span></div><div style="font-size:13px;color:var(--text-sub)">${pct(x)}% 完了 (${esc(String(x.cur))}/${esc(String(x.goal))}${esc(x.unit || '')})</div><div class="hr-bar"><div style="width:${pct(x)}%"></div></div></div>`
          )
          .join('') || empty('項目がありません')) + addBtn('項目を追加');
      const open = (x) =>
        cpModal(
          x ? '項目を編集' : '項目を追加',
          fld('名前', 'f1', x && x.name, 'text', '例：読書、貯金') +
            '<div class="cp-2">' +
            fld('現在の値', 'f2', x ? x.cur : 0, 'number') +
            fld('目標の値', 'f3', x ? x.goal : 100, 'number') +
            '</div><div class="cp-2">' +
            fld('単位（任意）', 'f4', x && x.unit, 'text', 'ページ、円') +
            fld('1回の増減', 'f5', x ? x.step || 1 : 1, 'number') +
            '</div>',
          () => {
            const n = gid('f1').value.trim();
            if (!n) return false;
            const d = {
              name: n,
              cur: Number(gid('f2').value) || 0,
              goal: Number(gid('f3').value) || 0,
              unit: gid('f4').value.trim(),
              step: Number(gid('f5').value) || 1,
            };
            if (x) Object.assign(x, d);
            else cp.items.push({ id: uid(), ...d });
          },
          x &&
            (() => {
              cp.items = cp.items.filter((y) => y !== x);
            })
        );
      act = (a, id, i) => {
        if (a === 'add') open(null);
        else if (a === 'edit') open(it(id));
        else if (a === 'step') {
          const x = it(id);
          if (x) {
            x.cur = Math.max(0, Number(x.cur) + Number(i) * (Number(x.step) || 1));
            re();
          }
        }
      };
    } else if (lay === 'kanban') {
      const COLS = [
        ['todo', '未着手', '#64748b'],
        ['doing', '進行中', '#3b82f6'],
        ['done', '完了', '#22c55e'],
      ];
      body =
        `<div class="cp-kb">${COLS.map(([k, l, c]) => {
          const xs = cp.items.filter((x) => (x.status || 'todo') === k);
          return `<div class="cp-col" style="border-top:3px solid ${c}"><b>${l}</b> <small>${xs.length}</small>${xs.map((x) => `<div class="cp-card" style="margin-top:6px"><div data-act="edit" data-id="${x.id}">${esc(x.title)}</div>${x.date ? `<small>📅 ${esc(x.date)}</small>` : ''}<div class="row"><button class="cp-mini" data-act="mv" data-id="${x.id}" data-i="-1">◀</button><button class="cp-mini" data-act="mv" data-id="${x.id}" data-i="1">▶</button></div></div>`).join('')}</div>`;
        }).join('')}</div>` + addBtn('カードを追加');
      const open = (x) =>
        cpModal(
          x ? 'カードを編集' : 'カードを追加',
          fld('内容', 'f1', x && x.title) +
            fld('期限（任意）', 'f2', x && x.date, 'date') +
            `<div class="form-group"><label class="form-label">状態</label><select id="f3" class="form-control">${COLS.map((c) => `<option value="${c[0]}" ${(x ? x.status || 'todo' : 'todo') === c[0] ? 'selected' : ''}>${c[1]}</option>`).join('')}</select></div>`,
          () => {
            const t = gid('f1').value.trim();
            if (!t) return false;
            const d = { title: t, date: gid('f2').value, status: gid('f3').value };
            if (x) Object.assign(x, d);
            else cp.items.push({ id: uid(), ...d });
          },
          x &&
            (() => {
              cp.items = cp.items.filter((y) => y !== x);
            })
        );
      act = (a, id, i) => {
        if (a === 'add') open(null);
        else if (a === 'edit') open(it(id));
        else if (a === 'mv') {
          const x = it(id),
            ks = COLS.map((c) => c[0]);
          if (x) {
            x.status = ks[Math.max(0, Math.min(2, ks.indexOf(x.status || 'todo') + Number(i)))];
            re();
          }
        }
      };
    }
    area.innerHTML = `<div class="card"><div class="row" style="margin-bottom:10px"><b style="font-size:17px">${esc(cp.name)}</b><button class="btn btn-secondary btn-sm" data-act="menu">⋯ 管理</button></div>${body}</div>`;
    area.onclick = (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'menu') {
        pageMenu(cp);
        return;
      }
      act(b.dataset.act, b.dataset.id, b.dataset.i);
    };
  }

  function renderCustomPage() {
    const cp = state.customPages.find((x) => x.id === currentCustomPageId);
    if (!cp) {
      navigateTo('calendar');
      return;
    }
    const area = gid('customLayoutArea'),
      lay = cp.layout || 'check';
    area.onclick = area.oninput = area.onchange = null;
    renderLayout(cp, lay, area);
  }

  // ===== 設定 =====
  function updateSettingsTabUI() {
    document.querySelectorAll('#settingsTiles .bento-tile').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.settingTab === currentSettingTab);
    });
    document.querySelectorAll('#page-settings .bento-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `panel-${currentSettingTab}`);
    });
  }

  gid('settingsTiles').addEventListener('click', (e) => {
    const tile = e.target.closest('.bento-tile');
    if (!tile) return;
    currentSettingTab = tile.dataset.settingTab;
    updateSettingsTabUI();
  });

  function renderSettings() {
    const curHex = state.settings.themeColor || '#3b82f6';
    const curColorObj = COLORS.concat(MORE_COLORS).find((c) => c.hex.toLowerCase() === curHex.toLowerCase());
    const colorName = curColorObj ? curColorObj.short : 'カスタム';
    const days = Number(state.settings.reminderDays ?? 3);
    const hasLock = Boolean(state.settings.passcodeHash);

    gid('settingsSummarySub').textContent =
      `${colorName} / 通知${days}日前 / ロック${hasLock ? 'ON' : 'OFF'}`;
    gid('tileColorVal').textContent = colorName;
    gid('tileNotifyVal').textContent = `${days}日前から`;
    gid('tileLockVal').textContent = hasLock ? '設定済み' : '未設定';
    gid('passcodeStatusText').textContent = hasLock ? '現在：設定済み（4桁ロック有効）' : '現在：未設定';

    drawViewOpts(gid('viewOptBox'));
    drawMenuPanel();
    applyMenu();
    const grid = gid('themeColorGrid');
    const cg = colorDots(curHex, 'data-theme', { deep: true });
    grid.innerHTML = cg.html;
    grid.classList.toggle('more', cg.open);
    if (grid.nextElementSibling && grid.nextElementSibling.dataset.morec) grid.nextElementSibling.remove();
    grid.insertAdjacentHTML('afterend', moreBtn(cg));
    grid.querySelectorAll('[data-theme]').forEach((b) =>
      b.addEventListener('click', () => {
        state.settings.themeColor = b.dataset.theme;
        state.settings.accentOn = true;
        saveState();
        applyTheme();
        renderSettings();
      })
    );

    const rSel = gid('reminderDaysSelect');
    rSel.innerHTML = Array.from({ length: 14 }, (_, i) => i + 1)
      .map(
        (n) => `
      <option value="${n}" ${days === n ? 'selected' : ''}>${n}日前から通知バナーを表示</option>
    `
      )
      .join('');
    rSel.onchange = () => {
      state.settings.reminderDays = Number(rSel.value);
      saveState();
      renderSettings();
    };

    updateSettingsTabUI();
  }

  gid('setPasscodeBtn').addEventListener('click', async () => {
    const pin = prompt('新しい4桁の数字パスコードを入力してください');
    if (pin === null) return;
    if (!/^\d{4}$/.test(pin)) {
      alert('4桁の数字を入力してください');
      return;
    }
    state.settings.passcodeHash = await hashPasscode(pin, false);
    saveState();
    renderSettings();
    alert('パスコードを設定しました');
  });
  gid('clearPasscodeBtn').addEventListener('click', () => {
    if (!state.settings.passcodeHash) return;
    if (!confirm('パスコードロックを解除しますか？')) return;
    state.settings.passcodeHash = '';
    saveState();
    renderSettings();
  });

  function buildBackupJson() {
    const copy = clone(state);
    if (copy.settings) {
      copy.settings.passcodeHash = '';
      delete copy.settings.passcode;
    }
    return JSON.stringify(copy);
  }

  function updateBackupInfo() {
    const el = gid('backupInfo');
    if (!el) return;
    const a = backupAgeDays();
    el.innerHTML =
      (a === null
        ? '⚠️ まだ書き出していません'
        : a >= 7
          ? `⚠️ 最後に書き出した日：${a}日前`
          : `✅ 最後に書き出した日：${a === 0 ? '今日' : a + '日前'}`) +
      (localStorage.getItem('mycale_prerestore')
        ? '<br><button type="button" class="btn btn-secondary btn-sm" id="undoRestoreBtn" style="margin-top:6px">直前の復元を取り消す</button>'
        : '') +
      (localStorage.getItem(BROKEN_KEY)
        ? '<br><button type="button" class="btn btn-secondary btn-sm" id="brokenBtn" style="margin-top:6px">読みこめなかったデータを書き出す</button>'
        : '');
    const br = gid('brokenBtn');
    if (br)
      br.onclick = () => {
        const a = document.createElement('a'),
          url = URL.createObjectURL(new Blob([localStorage.getItem(BROKEN_KEY)], { type: 'text/plain' }));
        a.href = url;
        a.download = `マイカレ_読みこめなかったデータ_${todayStr()}.txt`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      };
    const u = gid('undoRestoreBtn');
    if (u)
      u.onclick = () => {
        if (!confirm('復元する前のデータに戻しますか？（今のデータは上書きされます）')) return;
        try {
          const prev = JSON.parse(localStorage.getItem('mycale_prerestore'));
          localStorage.setItem(STORAGE_KEY, JSON.stringify(prev));
          localStorage.removeItem('mycale_prerestore');
          location.reload();
        } catch {
          alert('取り消せませんでした。');
        }
      };
  }
  // バックアップの文字列からデータをもどす。成功したら true
  function restoreFrom(raw) {
    try {
      const parsed = JSON.parse(raw);
      if (!isObj(parsed) || !('settings' in parsed || 'events' in parsed)) throw new Error();
      const arrs = [
        'events',
        'jobs',
        'manualIncomes',
        'otherIncomes',
        'shopping',
        'links',
        'customPages',
        'shiftDrafts',
        'actualPays',
      ];
      if (arrs.some((k) => parsed[k] !== undefined && !Array.isArray(parsed[k]))) throw new Error();
      if (
        parsed.settings &&
        parsed.settings.selectedWalls !== undefined &&
        !Array.isArray(parsed.settings.selectedWalls)
      ) {
        throw new Error();
      }
      if (
        parsed.timetable !== undefined &&
        (typeof parsed.timetable !== 'object' || parsed.timetable === null || Array.isArray(parsed.timetable))
      ) {
        throw new Error();
      }

      try {
        localStorage.setItem('mycale_prerestore', JSON.stringify(state));
      } catch {}
      const pass = state.settings.passcodeHash,
        next = normalizeState(parsed);
      next.settings.passcodeHash = next.settings.passcodeHash || pass || '';
      state = next;
      bdSel.value = String(state.settings.backupDays ?? 7);
      saveState();
      applyTheme();
      updateBackupInfo();
      applyMenu();
      navigateTo('home');
      return true;
    } catch {
      alert('バックアップの形式が正しくありません。');
      return false;
    }
  }
  // Init
  const bdSel = gid('backupDaysSel');
  bdSel.value = String(state.settings.backupDays ?? 7);
  bdSel.addEventListener('change', () => {
    state.settings.backupDays = Number(bdSel.value);
    saveState();
  });
  updateBackupInfo();

  // ===== 勤務先・シフト（希望／シフト枠／シフト表） =====
  const JOB_COLORS = [
    ...new Set(
      ['#f59e0b', '#3b82f6', '#10b981', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#64748b'].concat(
        COLORS.map((c) => c.hex.toLowerCase())
      )
    ),
  ];
  // 新しい勤務先には、まだ使っていない色を自動で割り当てる
  const freeJobColor = () =>
    JOB_COLORS.find((c) => !state.jobs.some((x) => (x.color || '').toLowerCase() === c)) || JOB_COLORS[0];
  const NOTIFY_OPTS = [
    ['', '共通設定'],
    ['none', '通知なし'],
    ['0', '開始時刻ちょうど'],
    ['10', '10分前'],
    ['30', '30分前'],
    ['60', '1時間前'],
    ['day', '前日の朝9時'],
  ];
  let jv = { view: 'wish', jobId: null, tab: 'wish', wk: null, ym: '', msg: '' };
  const hhmm2m = (t) => Number(String(t).slice(0, 2)) * 60 + Number(String(t).slice(3, 5));
  function jobDefaults(j) {
    if (!j.color) j.color = freeJobColor();
    if (!j.shiftMode) j.shiftMode = 'free';
    if (!Array.isArray(j.koma)) j.koma = [];
    if (j.notify === undefined) j.notify = '';
    if (!j.hours) {
      j.hours = {};
      for (let d = 0; d < 7; d++) j.hours[d] = { on: true, from: '09:00', to: '22:00', breaks: [] };
    }
    if (!j.wish) {
      j.wish = { days: {}, perWeek: 3, gap: 30, period: 'next', from: '', to: '' };
      for (let d = 0; d < 7; d++) j.wish.days[d] = { on: true, from: '10:00', to: '18:00', koma: '' };
    }
    return j;
  }
  const jobById = (id) => state.jobs.find((x) => x.id === id);
  const notifyLabel = (v) => (NOTIFY_OPTS.find((o) => o[0] === (v || '')) || NOTIFY_OPTS[0])[1];
  function jobCardHtml(j) {
    jobDefaults(j);
    const cell = (k, v) => `<div><small>${k}</small><b>${v}</b></div>`;
    return `<div class="jb-card ${j.status === 'active' ? '' : 'ret'}">
      <div class="jb-top"><span class="jb-dot" style="background:${j.color}"></span><b class="jb-name">${esc(j.name)}</b>${j.status === 'active' ? '' : '<span class="badge-status badge-retired">退職済み</span>'}<span class="jb-sp"></span>
        <button class="jb-ic" data-edit-job="${j.id}" aria-label="編集">✎</button><button class="jb-ic" data-del-job="${j.id}" aria-label="削除">🗑</button></div>
      <div class="jb-rate"><span class="jb-yen">${yen(rateOn(j))}<small>/時</small></span><span class="jb-pill">深夜 +${j.nightBonusRate ?? 25}%</span></div>
      <div class="jb-grid"><div style="grid-column:1/-1"><small>締め日・支給日</small><b>${payRule(j)}</b></div>${cell('シフト方式', j.shiftMode === 'koma' ? 'コマ制' : '自由シフト')}${cell('交通費', j.transport ? yen(j.transport) + '/勤務' : 'なし')}${cell('通知', notifyLabel(j.notify))}</div>
      ${ratesOf(j)
        .filter((x) => x.from > todayStr())
        .map((x) => `<div class="jb-note">${x.from.replace(/-/g, '/')}から ${yen(x.rate)}/時</div>`)
        .join(
          ''
        )}${j.holPrem && Object.values(j.holDays || {}).some(Boolean) ? `<div class="jb-note">土日祝の時給 ${premText(j)}</div>` : ''}
      ${j.allowAmt ? `<div class="jb-note">時間帯手当 +${j.allowAmt}円（${j.allowFrom ?? 17}〜${j.allowTo ?? 22}時）</div>` : ''}
      ${
        // 働いている勤務先は「給料」の上のシフト欄から開けるので、ここでは出さない
        j.status === 'active' && isShown('salaryQuick')
          ? ''
          : `<button class="jb-row" data-jgo="shifts:${j.id}">📅 <span>登録シフトを見る</span><i>›</i></button><button class="jb-row ai" data-jgo="sheet:${j.id}">📝 <span>シフト希望表を作る（提出用）</span><i>›</i></button>`
      }
      <button class="jb-row" data-jgo="wish:${j.id}">⚙️ <span>希望条件・シフト枠を設定</span><i>›</i></button></div>`;
  }
  function jobsGo(view, id) {
    const j = jobById(id);
    if (!j) return;
    jobDefaults(j);
    jv = {
      view,
      jobId: id,
      tab: 'wish',
      wk: JSON.parse(JSON.stringify({ hours: j.hours, wish: j.wish, shiftMode: j.shiftMode, koma: j.koma })),
      ym: todayStr().slice(0, 7),
      msg: '',
      mode: (jv && jv.mode) || 'cal',
      sel: '',
      sheetYm: periodRange(j.wish)[0].slice(0, 7),
    };
    navigateTo('jobs');
  }
  function wkSlot(wk, d) {
    const w = wk.wish.days[d],
      h = wk.hours[d];
    if (!w.on || !h.on) return null;
    let f, t;
    if (wk.shiftMode === 'koma') {
      const k = wk.koma.find((x) => x.id === w.koma);
      if (!k) return null;
      f = k.start;
      t = k.end;
    } else {
      f = w.from > h.from ? w.from : h.from;
      t = w.to < h.to ? w.to : h.to;
    }
    if (!f || !t || (wk.shiftMode !== 'koma' && f >= t)) return null;
    return [f, t];
  }
  function wishEstimate(j, wk) {
    let n = 0,
      sum = 0,
      hrs = 0;
    for (let d = 0; d < 7; d++) {
      const s = wkSlot(wk, d);
      if (!s) continue;
      const c = calcShiftPay(
        s[0],
        s[1],
        j,
        ((x) => {
          while (x.getDay() !== d) x.setDate(x.getDate() + 1);
          return fmtDate(x);
        })(new Date())
      );
      n++;
      sum += c.total;
      hrs += c.workHours;
    }
    if (!n) return { days: 0, avgH: 0, income: 0 };
    const days = Math.round((wk.wish.perWeek * 52) / 12);
    return { days, avgH: hrs / n, income: Math.round((sum / n) * days) };
  }
  function periodRange(w) {
    if (w.period === 'custom' && w.from && w.to) return [w.from, w.to];
    const n = new Date();
    return [
      fmtDate(new Date(n.getFullYear(), n.getMonth() + 1, 1)),
      fmtDate(new Date(n.getFullYear(), n.getMonth() + 2, 0)),
    ];
  }
  function timeConflict(date, f, t, gap) {
    const s = hhmm2m(f);
    let e = hhmm2m(t);
    if (e <= s) e += 1440;
    return state.events.some((ev) => {
      if (ev.date !== date || !ev.startTime) return false;
      const a = hhmm2m(ev.startTime);
      let b = ev.endTime ? hhmm2m(ev.endTime) : a + 60;
      if (b <= a) b += 1440;
      return s < b + gap && a < e + gap;
    });
  }
  function makeDrafts(j, wk) {
    const [A, B] = periodRange(wk.wish),
      gap = Number(wk.wish.gap || 0),
      per = Math.max(1, Math.min(7, Number(wk.wish.perWeek || 3)));
    state.shiftDrafts = (state.shiftDrafts || []).filter(
      (x) => !(x.jobId === j.id && x.date >= A && x.date <= B)
    );
    const weeks = {};
    for (let d = new Date(A + 'T00:00:00'); fmtDate(d) <= B; d.setDate(d.getDate() + 1)) {
      const ds = fmtDate(d);
      if (ds < todayStr()) continue;
      const s = wkSlot(wk, d.getDay());
      if (!s || timeConflict(ds, s[0], s[1], gap)) continue;
      const mon = new Date(d);
      mon.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      (weeks[fmtDate(mon)] = weeks[fmtDate(mon)] || []).push({ date: ds, s });
    }
    let n = 0;
    Object.values(weeks).forEach((c) => {
      let pick = c;
      if (c.length > per) {
        const idx = new Set();
        for (let i = 0; i < per; i++)
          idx.add(per === 1 ? Math.floor((c.length - 1) / 2) : Math.round((i * (c.length - 1)) / (per - 1)));
        pick = [...idx].map((i) => c[i]);
      }
      pick.forEach((p) => {
        state.shiftDrafts.push({ id: uid(), jobId: j.id, date: p.date, start: p.s[0], end: p.s[1] });
        n++;
      });
    });
    return { n, A };
  }
  const tin = (p, v, cls = '') =>
    `<input type="time" class="form-control jv-t ${cls}" data-p="${p}" value="${v || ''}">`;
  function stepper(p, v, min, max, step) {
    return `<div class="jv-step"><button data-a="step" data-p="${p}" data-d="${-step}" data-min="${min}" data-max="${max}">−</button><b>${v}</b><button data-a="step" data-p="${p}" data-d="${step}" data-min="${min}" data-max="${max}">＋</button></div>`;
  }
  function wishTabHtml(j, wk) {
    const e = wishEstimate(j, wk),
      koma = wk.shiftMode === 'koma';
    const rows = [1, 2, 3, 4, 5, 6, 0]
      .map((d) => {
        const w = wk.wish.days[d],
          h = wk.hours[d];
        const sub = h.on ? `営業 ${h.from}–${h.to}` : '定休日（営業時間でオフ）';
        const mid = koma
          ? `<select class="form-control jv-t" data-p="wish.days.${d}.koma" style="flex:1"><option value="">コマを選ぶ</option>${wk.koma.map((k) => `<option value="${k.id}" ${w.koma === k.id ? 'selected' : ''}>${esc(k.name)} ${k.start}〜${k.end}</option>`).join('')}</select>`
          : `${tin(`wish.days.${d}.from`, w.from)}<span>–</span>${tin(`wish.days.${d}.to`, w.to)}`;
        return `<div class="jv-day"><div class="jv-dr"><input type="checkbox" class="jv-cb" data-p="wish.days.${d}.on" ${w.on ? 'checked' : ''}><b class="jv-dow">${DOWN[d]}</b>${mid}<button class="jv-apply" data-a="applyWish" data-d="${d}">⇄ 全曜日に適用</button></div><small class="jv-sub">${sub}</small></div>`;
      })
      .join('');
    const [A, B] = periodRange(wk.wish),
      nm = new Date();
    nm.setMonth(nm.getMonth() + 1);
    return `<p class="text-muted">おおまかな希望を入力してシフトを自動作成してください。作成後に、希望に応じてシフトを編集できます。</p>
      <div class="jv-est"><small>この設定での月収目安（概算）</small><div class="jv-estv" id="jvEst">${yen(e.income)}</div><small id="jvEstS">月${e.days}日・1日約${Math.round(e.avgH * 10) / 10}h・深夜／手当込みで計算。実際は予定・空き枠により変わります。</small></div>
      <div class="jv-h">希望時間帯</div>${rows}
      <button class="jv-link" data-a="tabFrame">✎ 営業時間・シフト方式を編集</button><hr class="jv-hr">
      <div class="jv-two"><div><div class="jv-h">週の目安（日）</div>${stepper('wish.perWeek', wk.wish.perWeek, 1, 7, 1)}</div><div><div class="jv-h">予定と空ける間隔（分）</div>${stepper('wish.gap', wk.wish.gap, 0, 180, 15)}</div></div><hr class="jv-hr">
      <div class="jv-h">対象期間</div>
      <div class="jv-two"><button class="jv-seg ${wk.wish.period !== 'custom' ? 'on' : ''}" data-a="period" data-v="next">翌月（${nm.getMonth() + 1}月）</button><button class="jv-seg ${wk.wish.period === 'custom' ? 'on' : ''}" data-a="period" data-v="custom">期間を指定</button></div>
      ${wk.wish.period === 'custom' ? `<div class="jv-dr" style="margin-top:8px"><input type="date" class="form-control jv-t" data-p="wish.from" value="${wk.wish.from || ''}"><span>–</span><input type="date" class="form-control jv-t" data-p="wish.to" value="${wk.wish.to || ''}"></div>` : `<small class="jv-sub">${A} 〜 ${B}</small>`}`;
  }
  function frameTabHtml(j, wk) {
    const koma = wk.shiftMode === 'koma';
    const rows = [1, 2, 3, 4, 5, 6, 0]
      .map((d) => {
        const h = wk.hours[d];
        return `<div class="jv-day"><div class="jv-dr"><b class="jv-dow">${DOWN[d]}</b><label class="jv-sw"><input type="checkbox" data-p="hours.${d}.on" ${h.on ? 'checked' : ''}><span></span></label>${h.on ? `${tin(`hours.${d}.from`, h.from)}<span>–</span>${tin(`hours.${d}.to`, h.to)}` : '<small class="jv-sub" style="flex:1">定休日</small>'}</div>
        ${h.on ? `${h.breaks.map((b, i) => `<div class="jv-dr jv-br"><small>休憩</small>${tin(`hours.${d}.breaks.${i}.from`, b.from)}<span>–</span>${tin(`hours.${d}.breaks.${i}.to`, b.to)}<button class="jv-x" data-a="delBreak" data-d="${d}" data-i="${i}">×</button></div>`).join('')}<button class="jv-link" data-a="addBreak" data-d="${d}">＋ 休憩を追加</button><button class="jv-apply" data-a="applyHours" data-d="${d}">⇄ 全曜日に適用</button>` : ''}</div>`;
      })
      .join('');
    return `<p class="text-muted">ここで設定するシフト方式・コマ・営業時間は、シフト希望の作成に使われます。</p>
      <div class="jv-h">シフト方式</div><div class="jv-segs"><button class="${!koma ? 'on' : ''}" data-a="mode" data-v="free">自由シフト</button><button class="${koma ? 'on' : ''}" data-a="mode" data-v="koma">コマ制</button></div>
      <p class="text-muted">自由シフト＝店の営業時間内なら好きな時間帯に希望を出せる。コマ制＝1回の勤務時間が決まっているタイプで、塾の講義（1限・2限…）のように決まったコマ（早番・遅番など）から選ぶ。</p>
      ${koma ? `<div class="jv-h">コマ（勤務枠）</div>${wk.koma.map((k, i) => `<div class="jv-dr jv-br"><input class="form-control jv-t" style="flex:1.2" data-p="koma.${i}.name" value="${esc(k.name)}" placeholder="名前">${tin(`koma.${i}.start`, k.start)}<span>–</span>${tin(`koma.${i}.end`, k.end)}<button class="jv-x" data-a="delKoma" data-i="${i}">×</button></div>`).join('')}<button class="jv-link" data-a="addKoma">＋ コマを追加</button>` : ''}
      <div class="jv-h" style="margin-top:14px">営業時間（曜日ごと）</div><p class="text-muted">中休みなどは「休憩」で複数追加できます。定休日の曜日は設定をオフにしてください。</p>${rows}`;
  }
  function renderJobsPage() {
    const el = gid('jobsArea');
    if (!el) return;
    const j = jobById(jv.jobId);
    if (!j) {
      navigateTo('salary');
      return;
    }
    jobDefaults(j);
    const head = (t, right = '') =>
      `<div class="jv-head"><button class="jv-back" data-a="back" aria-label="戻る">←</button><div class="jv-title"><span class="jb-dot" style="background:${j.color}"></span>${esc(j.name)}<small>${t}</small></div>${right}</div>`;
    if (jv.view === 'wish') {
      const wk = jv.wk;
      el.innerHTML =
        head('シフト希望') +
        `<div class="jv-tabs"><button class="${jv.tab === 'wish' ? 'on' : ''}" data-a="tabWish">希望</button><button class="${jv.tab === 'frame' ? 'on' : ''}" data-a="tabFrame">シフト枠</button></div>
        <div class="jv-body">${jv.tab === 'wish' ? wishTabHtml(j, wk) : frameTabHtml(j, wk)}</div>
        <div class="jv-bar"><button class="btn btn-secondary" data-a="save">保存</button>${jv.tab === 'wish' ? '<button class="btn btn-primary" data-a="make">✨ この条件でシフトを自動作成</button>' : ''}</div>`;
      return;
    }
    if (jv.view === 'sheet') {
      el.innerHTML = head('シフト希望表') + sheetHtml(j);
      return;
    }
    // shifts view
    const ym = jv.ym,
      [Y, M] = ym.split('-').map(Number);
    const drafts = (state.shiftDrafts || [])
      .filter((x) => x.jobId === j.id && x.date.slice(0, 7) === ym)
      .map((x) => ({ ...x, kind: 'd' }));
    const regs = state.events
      .filter((e) => e.jobId === j.id && e.startTime && e.date.slice(0, 7) === ym)
      .map((e) => ({
        id: e.id,
        date: e.date,
        start: e.startTime,
        end: e.endTime || e.startTime,
        color: e.color,
        kind: 'r',
        done: e.done,
      }));
    const all = drafts.concat(regs).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    let hrs = 0,
      pay = 0;
    all.forEach((s) => {
      const c = calcShiftPay(s.start, s.end, j, s.date);
      hrs += c.workHours;
      pay += c.total;
    });
    const ruleTxt = {
      legal: '法定休憩（6時間超で45分・8時間超で60分）',
      '6h60': '6時間以上で60分',
      none: '休憩なし',
    }[j.breakRule || 'legal'];
    const mode = jv.mode || 'cal';
    const rowHtml = (s) => {
      const c = calcShiftPay(s.start, s.end, j, s.date),
        d = new Date(s.date + 'T00:00:00'),
        wk = d.getDay();
      const sub = c.breakMins
        ? `実働${Math.round(c.workHours * 100) / 100}h・拘束${Math.round(c.totalMins / 6) / 10}h`
        : `${Math.round(c.workHours * 100) / 100}h`;
      return `<div class="jv-sh ${s.kind}" style="border-left:5px ${s.kind === 'd' ? 'dashed' : 'solid'} ${draftColor({ ...s, jobId: j.id })}"><div class="jv-sd"><b>${d.getMonth() + 1}/${d.getDate()}</b><small class="${wk === 0 ? 'sun' : wk === 6 ? 'sat' : ''}">${DOWN[wk]}</small></div><div class="jv-sm"><b>${s.start}〜${s.end}</b><small>${s.kind === 'd' ? '<span class="jv-tag d">下書き</span>' : '<span class="jv-tag r">登録済み</span>'}</small></div><div class="jv-pay"><b>${yen(c.total)}</b><small>${sub}</small></div><button class="jv-x" data-a="${s.kind === 'd' ? 'editDraft' : 'editReg'}" data-id="${s.id}">✎</button><button class="jv-x del" data-a="${s.kind === 'd' ? 'delDraft' : 'delReg'}" data-id="${s.id}">🗑</button></div>`;
    };
    let body;
    if (mode === 'list')
      body = all.length
        ? all.map(rowHtml).join('')
        : '<div class="empty-state">この月のシフトはまだありません。<br>右下の＋か「✨自動作成」で作れます。</div>';
    else {
      const first = new Date(Y, M - 1, 1),
        lead = (first.getDay() + 6) % 7,
        dim = new Date(Y, M, 0).getDate(),
        by = {},
        oth = {},
        plan = {};
      state.events.forEach((e) => {
        if (!e.jobId && e.date.slice(0, 7) === ym) plan[e.date] = 1;
      });
      all.forEach((x) => (by[x.date] = by[x.date] || []).push(x));
      state.events.forEach((e) => {
        if (e.jobId && e.jobId !== j.id && e.startTime && e.date.slice(0, 7) === ym) oth[e.date] = 1;
      });
      let cells =
        '<div class="jc-w">月</div><div class="jc-w">火</div><div class="jc-w">水</div><div class="jc-w">木</div><div class="jc-w">金</div><div class="jc-w sat">土</div><div class="jc-w sun">日</div>' +
        '<i></i>'.repeat(lead);
      for (let d = 1; d <= dim; d++) {
        const ds = `${ym}-${String(d).padStart(2, '0')}`,
          it = by[ds] || [],
          wk = new Date(Y, M - 1, d).getDay();
        cells += `<button class="jc-d ${it.length ? 'on' : ''} ${jv.sel === ds ? 'sel' : ''} ${ds === todayStr() ? 'today' : ''} ${wk === 0 || isHoliday(ds) ? 'sun' : wk === 6 ? 'sat' : ''}" data-a="selDay" data-date="${ds}"><b>${d}</b><span class="jc-dots">${it
          .slice(0, 3)
          .map(
            (x) =>
              `<u class="${x.kind}" style="${x.kind === 'd' ? 'border-color' : 'background'}:${draftColor({ ...x, jobId: j.id })}"></u>`
          )
          .join(
            ''
          )}${oth[ds] ? '<u class="o"></u>' : ''}${plan[ds] ? '<u class="e"></u>' : ''}</span></button>`;
      }
      const selItems = jv.sel && jv.sel.slice(0, 7) === ym ? by[jv.sel] || [] : null;
      body = `<div class="jc-legend"><span><u class="d"></u>下書き</span><span><u class="r"></u>登録済み</span><span><u class="o"></u>他のバイト</span><span><u class="e"></u>予定</span></div><div class="jc-grid">${cells}</div>
        ${selItems ? `<div class="jv-h">${Number(jv.sel.slice(5, 7))}月${Number(jv.sel.slice(8))}日のシフト</div>${selItems.length ? selItems.map(rowHtml).join('') : '<div class="text-muted">この日のシフトはありません</div>'}<button class="btn btn-secondary btn-block" style="margin-top:6px" data-a="addShift" data-date="${jv.sel}">＋ この日にシフトを追加</button><div class="sm-day" style="margin-bottom:12px"><div class="sm-dt">${dayLabel(jv.sel)}のほかの予定・授業</div>${dayAgendaHtml(jv.sel, '', j.id)}</div>` : '<p class="text-muted" style="text-align:center">日付をタップすると、その日のシフトを確認・追加できます</p>'}`;
    }
    el.innerHTML =
      head('シフト表') +
      `<div class="jv-body">
      <div class="jv-dark"><div class="jv-dn">${esc(j.name)}</div><div class="jv-dy">${yen(pay)}<small>すべて通った場合の目安</small></div>
        <div class="jv-dstat"><div>全${new Set(all.map((x) => x.date)).size}日</div><div>合計${Math.round(hrs * 100) / 100}時間</div></div>
        <div class="jv-dm"><button data-a="mprev">◀</button><span>${Y}年${M}月 ・ ${all.length}回</span><button data-a="mnext">▶</button></div></div>
      <div class="jv-info">ⓘ <span>※実働は拘束時間から休憩（${ruleTxt}）を引いた時間です。金額もこの実働で計算しています。</span></div>
      ${jv.msg ? `<div class="hm-bk ok" style="font-size:13px">${esc(jv.msg)}</div>` : ''}
      <div class="jv-segs" style="margin-bottom:10px"><button class="${mode === 'cal' ? 'on' : ''}" data-a="vmode" data-v="cal">📅 カレンダー</button><button class="${mode === 'list' ? 'on' : ''}" data-a="vmode" data-v="list">☰ リスト</button></div>
      <div class="jv-chips"><button data-a="auto">✨ 自動作成</button><button data-a="toCal">🗓 予定カレンダー</button><button data-a="toSheet">📝 希望表</button><button data-a="toWish">⚙ 希望条件</button><button data-a="clearDrafts" ${drafts.length ? '' : 'disabled'}>🗑 下書き削除</button></div>
      ${body}</div>
      ${drafts.length ? `<div class="jv-bar"><button class="btn btn-primary btn-block" data-a="regAll">📅 下書き${drafts.length}件をカレンダーに登録</button></div>` : ''}
      <button class="jv-fab" data-a="addShift" aria-label="シフトを追加">＋</button>`;
  }
  // ===== シフト希望表（提出用） =====
  function sheetData(j) {
    j.wishSheet = j.wishSheet || {};
    return (j.wishSheet[jv.sheetYm] = j.wishSheet[jv.sheetYm] || {});
  }
  function sheetDefault(j, date) {
    const d = new Date(date + 'T00:00:00').getDay(),
      h = j.hours[d],
      w = j.wish.days[d];
    return { from: (w && w.from) || (h && h.from) || '10:00', to: (w && w.to) || (h && h.to) || '18:00' };
  }
  function sheetText(j) {
    const ws = sheetData(j),
      [Y, M] = jv.sheetYm.split('-').map(Number),
      keys = Object.keys(ws).sort();
    let ok = 0,
      ng = 0;
    const lines = keys.map((k) => {
      const d = new Date(k + 'T00:00:00'),
        lb = `${d.getMonth() + 1}/${d.getDate()}（${DOWN[d.getDay()]}）`,
        x = ws[k];
      if (x.s === 'ng') {
        ng++;
        return `${lb} ×`;
      }
      ok++;
      return x.s === 'ok' ? `${lb} ○ 終日OK` : `${lb} ${x.from}〜${x.to}`;
    });
    return (
      `【${j.name} ${Y}年${M}月 シフト希望】\n` +
      (lines.length ? lines.join('\n') : '（まだ入力がありません）') +
      `\n\n出勤可 ${ok}日 / 不可 ${ng}日\nよろしくお願いします。`
    );
  }
  function sheetHtml(j) {
    const ym = jv.sheetYm,
      [Y, M] = ym.split('-').map(Number),
      ws = sheetData(j),
      dim = new Date(Y, M, 0).getDate();
    const tps = shiftTplsOf(j);
    const cnt = { ok: 0, time: 0, ng: 0 };
    Object.values(ws).forEach((x) => cnt[x.s]++);
    let rows = '';
    for (let d = 1; d <= dim; d++) {
      const ds = `${ym}-${String(d).padStart(2, '0')}`,
        wk = new Date(Y, M - 1, d).getDay(),
        x = ws[ds],
        past = ds < todayStr();
      const evs = state.events
        .filter((e) => e.date === ds && e.startTime)
        .map((e) => `${e.startTime}${esc(e.title)}`)
        .slice(0, 2)
        .join(' / ');
      rows += `<div class="sh-row ${past ? 'past' : ''}"><div class="sh-d ${wk === 0 || isHoliday(ds) ? 'sun' : wk === 6 ? 'sat' : ''}"><b>${d}</b><small>${DOWN[wk]}${isHoliday(ds) ? '・祝' : ''}</small></div>
        <div class="sh-c"><div class="sh-opt"><button class="${x && x.s === 'ok' ? 'on ok' : ''}" data-a="shset" data-date="${ds}" data-v="ok">○</button><button class="${x && x.s === 'time' ? 'on tm' : ''}" data-a="shset" data-date="${ds}" data-v="time">時間</button><button class="${x && x.s === 'ng' ? 'on ng' : ''}" data-a="shset" data-date="${ds}" data-v="ng">×</button></div>
        ${x && x.s === 'time' ? `<div class="jv-dr" style="margin-top:6px"><input type="time" class="form-control jv-t" data-ws="${ds}.from" value="${x.from}"><span>–</span><input type="time" class="form-control jv-t" data-ws="${ds}.to" value="${x.to}"></div><div class="jv-chips ws-t">${tps.map((p) => `<button class="${p.start === x.from && p.end === x.to ? 'on' : ''}" data-a="wsTpl" data-date="${ds}" data-f="${p.start}" data-t="${p.end}">${p.start}〜${p.end}</button>`).join('')}</div>` : ''}
        ${evs ? `<small class="jv-sub" style="margin:4px 0 0">📌 ${evs}</small>` : ''}</div></div>`;
    }
    return `<div class="jv-body"><div class="jv-month"><button data-a="smprev">◀</button><b>${Y}年${M}月</b><button data-a="smnext">▶</button></div>
      <p class="text-muted">日ごとに「○（終日OK）」「時間（時間帯を指定）」「×（出られない）」を選んで、下のテキストをコピーして勤務先に送れます。</p>
      <div class="jv-stats"><div><small>○ 終日</small><b>${cnt.ok}日</b></div><div><small>時間指定</small><b>${cnt.time}日</b></div><div><small>× 不可</small><b>${cnt.ng}日</b></div></div>
      <div class="jv-chips"><button data-a="sheetFill">⚡ 希望条件から自動入力</button><button data-a="sheetClear">全てクリア</button></div>
      ${rows}
      <div class="jv-h">送信用テキスト</div><textarea class="form-control" id="sheetOut" rows="8" readonly style="font-size:13px">${esc(sheetText(j))}</textarea></div>
      <div class="jv-bar"><button class="btn btn-secondary" data-a="sheetShare">共有</button><button class="btn btn-primary" data-a="sheetCopy">📋 コピー</button></div>`;
  }
  // ===== 表示の切り替え =====
  const VIEW_OPTS = [
    ['clock', '画面上の時計'],
    ['hints', '画面上の「？」（使い方の説明）'],
    ['soon', 'カレンダーの下の「もうすぐの予定」'],
    ['vac', '長期休暇の表示（残り日数とカレンダーの帯）'],
    ['count', '大事な予定の「あと何日」'],
    ['calShift', 'カレンダーの「シフトを登録・シフト表」ボタン'],
    ['calJobs', 'カレンダーに出るバイトのシフト'],
    ['ttTeacher', '時間割のマス目の講師名'],
    ['addFab', '「今日」とカレンダーの右下の＋ボタン'],
    ['homeShift', '「今日」の「シフト登録」ボタン'],
    ['salaryQuick', 'バイト画面のシフト欄'],
    ['salaryFab', 'バイト画面の右下の＋ボタン'],
  ];
  function drawViewOpts(box) {
    box.innerHTML = VIEW_OPTS.map(
      ([k, l]) =>
        `<label class="vo"><span>${l}</span><span class="jv-sw"><input type="checkbox" data-vo="${k}" ${isShown(k) ? 'checked' : ''}><span></span></span></label>`
    ).join('');
    box.onchange = (e) => {
      const k = e.target.dataset.vo;
      if (!k) return;
      state.settings.hidden = { ...(state.settings.hidden || {}), [k]: !e.target.checked };
      if (k === 'hints' && e.target.checked) state.settings.hintOff = {};
      saveState();
      applyClock();
      drawHint();
      if (currentPage !== 'settings') renderCurrentPage();
    };
  }
  gid('calViewBtn').addEventListener('click', () => {
    openModal(
      '表示の切り替え',
      '<p class="text-muted">オフにしても、登録したデータは消えません。設定の「表示」からも変えられます。</p><div id="voBox"></div>'
    );
    drawViewOpts(gid('voBox'));
  });

  // ===== シフト登録（時間テンプレート＋予定を見ながら日付を選ぶ） =====
  let sm = null;
  const activeJobs = () => state.jobs.filter((j) => j.status !== 'retired');
  function toast(msg) {
    const d = document.createElement('div');
    d.className = 'sm-toast';
    d.setAttribute('role', 'status');
    d.textContent = msg;
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 2600);
  }
  // 保存したテンプレート → コマ → 過去によく入った時間 の順に候補を出す
  function shiftTplsOf(j) {
    const out = [],
      seen = new Set();
    const add = (name, s, e, id, kind, color) => {
      if (!s || !e || (kind !== 'own' && seen.has(s + e))) return;
      seen.add(s + e);
      out.push({ name, start: s, end: e, id, kind, color });
    };
    (j.shiftTpls || []).forEach((t) => add(t.name, t.start, t.end, t.id, 'own', t.color));
    if (j.shiftMode === 'koma') (j.koma || []).forEach((k) => add(k.name, k.start, k.end, '', 'koma'));
    const cnt = {};
    state.events.forEach((e) => {
      if (e.jobId === j.id && e.startTime && e.endTime) {
        const k = e.startTime + '|' + e.endTime;
        cnt[k] = (cnt[k] || 0) + 1;
      }
    });
    Object.keys(cnt)
      .sort((a, b) => cnt[b] - cnt[a])
      .slice(0, 3)
      .forEach((k) => {
        const p = k.split('|');
        add('よく使う', p[0], p[1], '', 'hist');
      });
    if (!out.length) {
      add('例：午前', '09:00', '13:00', '', 'ex');
      add('例：夜', '17:00', '22:00', '', 'ex');
      add('例：1日', '10:00', '18:00', '', 'ex');
    }
    return out;
  }
  function dayClassHits(ds, s, e) {
    const a = hhmm2m(s);
    let b = hhmm2m(e);
    if (b <= a) b += 1440;
    return classesOn(ds).filter((x) => {
      const m = String(x.time).match(/(\d{1,2}):(\d{2})(?:\D+(\d{1,2}):(\d{2}))?/);
      if (!m) return false;
      const cs = m[1] * 60 + Number(m[2]),
        ce = m[3] ? m[3] * 60 + Number(m[4]) : cs + 1;
      return cs < b && ce > a;
    });
  }
  function dayEventHits(ds, s, e, skipId) {
    const a = hhmm2m(s);
    let b = hhmm2m(e);
    if (b <= a) b += 1440;
    return state.events.filter((ev) => {
      if (ev.date !== ds || !ev.startTime || ev.id === skipId) return false;
      const c = hhmm2m(ev.startTime);
      let d = ev.endTime ? hhmm2m(ev.endTime) : c + 60;
      if (d <= c) d += 1440;
      return a < d && c < b;
    });
  }
  // その日の予定・授業・下書きの一覧（シフト登録画面とシフト表の両方で使う）
  function dayAgendaHtml(ds, skipId, noJobId) {
    const evs = getEventsForDate(ds).filter(
        (x) => x.ev.id !== skipId && !(noJobId && x.ev.jobId === noJobId)
      ),
      cs = classesOn(ds);
    const dr = noJobId ? [] : (state.shiftDrafts || []).filter((x) => x.date === ds && x.id !== skipId);
    const row = (c, t, n) =>
      `<div class="sm-ag"><i style="background:${c}"></i><span>${esc(t)}</span><b>${n}</b></div>`;
    const h = evs
      .map((x) =>
        row(
          x.ev.color,
          x.isTarget
            ? '目標日'
            : x.ev.startTime
              ? x.ev.startTime + (x.ev.endTime ? '〜' + x.ev.endTime : '')
              : '終日',
          esc(x.ev.title)
        )
      )
      .concat(
        dr.map((x) =>
          row(
            draftColor(x),
            x.start + '〜' + x.end,
            esc((jobById(x.jobId) || {}).name || 'シフト') + '（下書き）'
          )
        )
      )
      .concat(cs.map((x) => row('#94a3b8', x.p + '限 ' + x.time, '🎓 ' + esc(x.c.name))));
    return h.length ? h.join('') : '<div class="text-muted">予定も授業もありません</div>';
  }
  const draftColor = (x) => x.color || (jobById(x.jobId) || {}).color || '#f59e0b';
  const dayLabel = (ds) => {
    const d = new Date(ds + 'T00:00:00'),
      hn = window.mykaleHoliday ? window.mykaleHoliday(ds) : '';
    return `${d.getMonth() + 1}/${d.getDate()}（${DOWN[d.getDay()]}）${hn ? ' ' + hn : ''}`;
  };

  function openShift(opt) {
    opt = opt || {};
    const js = activeJobs(),
      ed = opt.edit || null;
    const j =
      jobById(ed ? ed.jobId : opt.jobId) || js.find((x) => x.id === state.settings.lastShiftJob) || js[0];
    if (!j) {
      toast('先に勤務先を登録してください');
      openJobModal(null);
      return;
    }
    sm = {
      edit: ed,
      jobId: j.id,
      dates: new Set(ed ? [ed.date] : opt.date ? [opt.date] : []),
      color: (ed && ed.color) || j.color || JOB_COLORS[0],
      pal: false,
      base: false,
      focus: ed ? ed.date : opt.date || '',
      ym: (ed ? ed.date : opt.date || opt.ym || todayStr()).slice(0, 7),
      start: '',
      end: '',
      del: false,
    };
    if (ed) {
      sm.start = ed.start;
      sm.end = ed.end;
    } else smInitTime();
    openModal(
      ed ? 'シフトを編集' : 'シフトを登録',
      `<div id="smRoot"><div id="smTop"></div>
      <div class="sm-time"><input type="time" id="smS" class="form-control" aria-label="開始時刻" value="${sm.start}"><span>〜</span><input type="time" id="smE" class="form-control" aria-label="終了時刻" value="${sm.end}"></div>
      <div id="smSave"></div><div id="smCol"></div><div id="smCal"></div><div id="smDay"></div><div id="smBar" class="sm-bar"></div></div>`
    );
    modalBody.scrollTop = 0;
    const root = gid('smRoot');
    root.addEventListener('click', (e) => {
      const t = e.target.closest('[data-s]');
      if (t) smAction(t);
    });
    ['smS', 'smE'].forEach((id) =>
      gid(id).addEventListener('input', (e) => {
        sm[id === 'smS' ? 'start' : 'end'] = e.target.value;
        smDraw();
      })
    );
    smDraw();
    smSaveRow(false);
  }
  // カレンダーで選んだ日を引き継ぐ（今日のままなら未選択で開き、押しまちがいを防ぐ）
  const openShiftOn = (ds) => openShift(ds && ds !== todayStr() ? { date: ds } : {});
  function smInitTime() {
    const j = jobById(sm.jobId),
      t = j.lastTime && j.lastTime.start ? j.lastTime : shiftTplsOf(j)[0];
    sm.start = t.start;
    sm.end = t.end;
    if (!sm.edit) sm.color = t.color || j.color || JOB_COLORS[0];
  }
  function smSaveRow(open) {
    gid('smSave').innerHTML = open
      ? `<div class="sm-save"><input type="text" id="smName" class="form-control" maxlength="12" placeholder="名前（例：早番）"><button type="button" class="btn btn-primary" data-s="tplSave">保存</button></div>`
      : `<button type="button" class="sm-link" data-s="tplOpen">⭐ この時間をテンプレートに保存</button>`;
  }
  function smDraw() {
    const j = jobById(sm.jobId),
      js = activeJobs(),
      tp = shiftTplsOf(j),
      ok = sm.start && sm.end,
      own = tp.some((t) => t.kind === 'own');
    gid('smTop').innerHTML =
      (js.length > 1 && !sm.edit
        ? `<div class="jv-chips sm-jobs">${js.map((x) => `<button type="button" class="${x.id === j.id ? 'on' : ''}" data-s="job" data-id="${x.id}"><i class="jb-dot" style="background:${x.color || '#3b82f6'}"></i> ${esc(x.name)}</button>`).join('')}</div>`
        : `<div class="sm-one"><i class="jb-dot" style="background:${j.color || '#3b82f6'}"></i> <b>${esc(j.name)}</b></div>`) +
      `<div class="sm-h"><span>① 時間（タップで入力）</span>${own ? `<button type="button" class="sm-link" data-s="tplDel">${sm.del ? '完了' : '編集'}</button>` : ''}</div>
      <div class="sm-tpls">${tp.map((t, i) => (sm.del && t.kind === 'own' ? `<button type="button" class="del" data-s="tplRm" data-id="${t.id}" aria-label="${esc(t.name)}を削除"><small>${esc(t.name)}</small><b>× 削除</b></button>` : `<button type="button" class="${t.start === sm.start && t.end === sm.end ? 'on' : ''}" data-s="tpl" data-i="${i}"><small>${t.color ? `<i class="sm-c" style="background:${t.color}"></i>` : ''}${esc(t.name)}</small><b>${t.start}〜${t.end}</b></button>`)).join('')}</div>`;
    gid('smCol').innerHTML =
      `<button type="button" class="sm-colb" data-s="pal" aria-expanded="${sm.pal}"><i style="background:${sm.color}"></i><span>シフトの色</span><b>${sm.pal ? '閉じる' : '変更 ›'}</b></button>` +
      (sm.pal
        ? `<div style="margin-bottom:10px">${colorGrid('smPal', sm.color, 'data-c', { base: JOB_COLORS.map((h) => ({ hex: h, name: h })) }).replace(/data-c=/g, 'data-s="col" data-c=')}</div>
      <button type="button" class="sm-base ${sm.base ? 'on' : ''}" data-s="base" aria-pressed="${sm.base}"><i>${sm.base ? '✓' : ''}</i><span>「${esc(j.name)}」のシフトを全部この色にする<small>登録済み・下書き・これから登録するぶんも変わります</small></span></button>`
        : '');
    // カレンダー（予定・授業つき）
    const [Y, M] = sm.ym.split('-').map(Number),
      lead = new Date(Y, M - 1, 1).getDay(),
      dim = new Date(Y, M, 0).getDate(),
      td = todayStr(),
      skip = sm.edit && sm.edit.id;
    let c =
      DOWN.map(
        (w, i) =>
          `<button type="button" class="sm-w ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}" ${sm.edit ? 'disabled' : `data-s="dow" data-d="${i}" aria-label="${w}曜日をまとめて選ぶ"`}>${w}</button>`
      ).join('') + '<i></i>'.repeat(lead);
    for (let d = 1; d <= dim; d++) {
      const ds = `${sm.ym}-${String(d).padStart(2, '0')}`,
        wk = new Date(Y, M - 1, d).getDay(),
        sel = sm.dates.has(ds);
      const its = getEventsForDate(ds)
        .filter((x) => x.ev.id !== skip)
        .map((x) => ({ t: x.ev.title, c: x.ev.color }))
        .concat(
          (state.shiftDrafts || [])
            .filter((x) => x.date === ds && x.id !== skip)
            .map((x) => ({ t: '下書き', c: draftColor(x), d: 1 }))
        );
      const cl = classesOn(ds).length,
        warn = sel && ok && dayEventHits(ds, sm.start, sm.end, skip).length;
      c += `<button type="button" class="sm-d ${sel ? 'on' : ''} ${ds === td ? 'today' : ''} ${ds < td ? 'past' : ''} ${wk === 0 || isHoliday(ds) ? 'sun' : wk === 6 ? 'sat' : ''}" data-s="day" data-date="${ds}" aria-pressed="${sel}"><b>${d}${warn ? '⚠️' : ''}</b>${its
        .slice(0, 2)
        .map(
          (x) =>
            `<em ${x.d ? `class="dr" style="border-color:${x.c}"` : `style="background:${x.c};color:${inkOn(x.c)}"`}>${esc(x.t)}</em>`
        )
        .join(
          ''
        )}${its.length > 2 ? `<small>+${its.length - 2}</small>` : cl && its.length < 2 ? `<small>授業${cl}</small>` : ''}</button>`;
    }
    gid('smCal').innerHTML =
      `<div class="sm-h"><span>② 日付${sm.edit ? '' : '（何日でも選べます）'}</span></div>
      <div class="sm-nav"><button type="button" data-s="mv" data-d="-1" aria-label="前の月">◀</button><b>${Y}年${M}月</b><button type="button" data-s="mv" data-d="1" aria-label="次の月">▶</button></div><div class="sm-grid">${c}</div>${sm.edit ? '' : '<p class="text-muted sm-tip">曜日をタップすると、その曜日をまとめて選べます</p>'}`;
    // その日の予定・重なり
    const warnDays = ok
      ? [...sm.dates]
          .sort()
          .filter(
            (ds) =>
              dayEventHits(ds, sm.start, sm.end, skip).length || dayClassHits(ds, sm.start, sm.end).length
          )
      : [];
    gid('smDay').innerHTML =
      (sm.focus
        ? `<div class="sm-day"><div class="sm-dt">${dayLabel(sm.focus)}の予定</div>${dayAgendaHtml(sm.focus, skip)}</div>`
        : '') +
      (warnDays.length
        ? `<div class="sm-warn">⚠️ 時間が重なっています<br>${warnDays
            .slice(0, 5)
            .map(
              (ds) =>
                `${dayLabel(ds)}：${dayEventHits(ds, sm.start, sm.end, skip)
                  .map((x) => esc(x.title))
                  .concat(dayClassHits(ds, sm.start, sm.end).map((x) => '授業「' + esc(x.c.name) + '」'))
                  .join('、')}`
            )
            .join('<br>')}${warnDays.length > 5 ? `<br>ほか${warnDays.length - 5}日` : ''}</div>`
        : '');
    const n = sm.dates.size,
      p = ok ? calcShiftPay(sm.start, sm.end, j, [...sm.dates].sort()[0]) : null,
      sum = ok ? [...sm.dates].reduce((q, x) => q + calcShiftPay(sm.start, sm.end, j, x).total, 0) : 0,
      can = n && ok && sm.start !== sm.end;
    gid('smBar').innerHTML =
      `<div class="sm-sum">${p ? `<b>${n}日</b>・1日${Math.round(p.workHours * 100) / 100}h・見込み<b>${yen(sum)}</b>` : '時間を入力してください'}</div>
      <div class="sm-btns">${sm.edit ? '' : `<button type="button" class="btn btn-secondary" data-s="draft" ${can ? '' : 'disabled'}>下書き</button>`}<button type="button" class="btn btn-primary" data-s="reg" ${can ? '' : 'disabled'}>${sm.edit ? '保存する' : n ? `${n}日ぶんを登録` : '日付を選んでください'}</button></div>`;
  }
  function smAction(t) {
    const a = t.dataset.s,
      j = jobById(sm.jobId);
    const setT = () => {
      gid('smS').value = sm.start;
      gid('smE').value = sm.end;
    };
    if (a === 'job') {
      sm.jobId = t.dataset.id;
      sm.del = false;
      smInitTime();
      setT();
      smDraw();
    } else if (a === 'tpl') {
      const x = shiftTplsOf(j)[Number(t.dataset.i)];
      sm.start = x.start;
      sm.end = x.end;
      if (x.color) sm.color = x.color;
      setT();
      smDraw();
    } else if (a === 'pal') {
      sm.pal = !sm.pal;
      smDraw();
    } else if (a === 'col') {
      sm.color = t.dataset.c;
      smDraw();
    } else if (a === 'base') {
      sm.base = !sm.base;
      smDraw();
    } else if (a === 'tplOpen') {
      smSaveRow(true);
      gid('smName').focus();
    } else if (a === 'tplSave') {
      if (!sm.start || !sm.end) {
        toast('時間を入力してください');
        return;
      }
      const name = gid('smName').value.trim() || 'シフト';
      j.shiftTpls = (j.shiftTpls || []).filter(
        (x) => !(x.name === name && x.start === sm.start && x.end === sm.end)
      );
      j.shiftTpls.push({ id: uid(), name, start: sm.start, end: sm.end, color: sm.color });
      saveState();
      smSaveRow(false);
      smDraw();
      toast(`「${name}」を保存しました`);
    } else if (a === 'tplDel') {
      sm.del = !sm.del;
      smDraw();
    } else if (a === 'tplRm') {
      j.shiftTpls = (j.shiftTpls || []).filter((x) => x.id !== t.dataset.id);
      if (!j.shiftTpls.length) sm.del = false;
      saveState();
      smDraw();
    } else if (a === 'mv') {
      const [Y, M] = sm.ym.split('-').map(Number);
      sm.ym = fmtDate(new Date(Y, M - 1 + Number(t.dataset.d), 1)).slice(0, 7);
      smDraw();
    } else if (a === 'day') {
      const ds = t.dataset.date;
      sm.focus = ds;
      if (sm.edit) sm.dates = new Set([ds]);
      else if (sm.dates.has(ds)) sm.dates.delete(ds);
      else sm.dates.add(ds);
      smDraw();
    } else if (a === 'dow') {
      const [Y, M] = sm.ym.split('-').map(Number),
        td = todayStr(),
        l = [];
      for (let d = 1; d <= new Date(Y, M, 0).getDate(); d++) {
        const x = new Date(Y, M - 1, d),
          ds = fmtDate(x);
        if (x.getDay() === Number(t.dataset.d) && (ds >= td || sm.ym < td.slice(0, 7))) l.push(ds);
      }
      const all = l.length && l.every((x) => sm.dates.has(x));
      l.forEach((x) => (all ? sm.dates.delete(x) : sm.dates.add(x)));
      smDraw();
    } else if (a === 'reg' || a === 'draft') {
      const ds = [...sm.dates].sort();
      if (!ds.length || !sm.start || !sm.end) return;
      let n = 0,
        dup = 0;
      state.shiftDrafts = state.shiftDrafts || [];
      if (sm.edit) {
        if (sm.edit.kind === 'd') {
          const x = state.shiftDrafts.find((y) => y.id === sm.edit.id);
          if (x) Object.assign(x, { date: ds[0], start: sm.start, end: sm.end, color: sm.color });
        } else {
          const x = state.events.find((y) => y.id === sm.edit.id);
          if (x) Object.assign(x, { date: ds[0], startTime: sm.start, endTime: sm.end, color: sm.color });
        }
      } else
        ds.forEach((d) => {
          if (
            state.events.some(
              (e) => e.jobId === j.id && e.date === d && e.startTime === sm.start && e.endTime === sm.end
            ) ||
            (a === 'draft' &&
              state.shiftDrafts.some(
                (x) => x.jobId === j.id && x.date === d && x.start === sm.start && x.end === sm.end
              ))
          ) {
            dup++;
            return;
          }
          if (a === 'draft')
            state.shiftDrafts.push({
              id: uid(),
              jobId: j.id,
              date: d,
              start: sm.start,
              end: sm.end,
              color: sm.color,
            });
          else {
            state.shiftDrafts = state.shiftDrafts.filter(
              (x) => !(x.jobId === j.id && x.date === d && x.start === sm.start && x.end === sm.end)
            );
            state.events.push({
              id: uid(),
              title: j.name,
              date: d,
              targetDate: '',
              startTime: sm.start,
              endTime: sm.end,
              category: 'バイト',
              jobId: j.id,
              color: sm.color,
              done: false,
            });
          }
          n++;
        });
      if (sm.base) {
        j.color = sm.color;
        state.events.forEach((e) => {
          if (e.jobId === j.id) e.color = sm.color;
        });
        state.shiftDrafts.forEach((x) => {
          if (x.jobId === j.id) x.color = sm.color;
        });
        (j.shiftTpls || []).forEach((x) => {
          x.color = sm.color;
        });
      }
      j.lastTime = { start: sm.start, end: sm.end, color: sm.color === j.color ? '' : sm.color };
      state.settings.lastShiftJob = j.id;
      saveState();
      const ed = sm.edit;
      if (currentPage === 'jobs') {
        jv.ym = ds[0].slice(0, 7);
        jv.sel = ds[0];
      }
      closeModal();
      const y = window.scrollY;
      renderCurrentPage();
      window.scrollTo(0, y);
      toast(
        ed
          ? '変更を保存しました'
          : `${n}日ぶんを${a === 'draft' ? '下書きに保存' : 'カレンダーに登録'}しました${dup ? `（${dup}日は登録済み）` : ''}`
      );
    }
  }
  function goCalendar(ds) {
    selectedDate = ds;
    calYear = Number(ds.slice(0, 4));
    calMonth = Number(ds.slice(5, 7)) - 1;
    navigateTo('calendar');
    window.scrollTo(0, 0);
  }
  function goShiftTable(ds) {
    const e = state.events.find((x) => x.date === ds && x.jobId && jobById(x.jobId)),
      j = e ? jobById(e.jobId) : jobById(state.settings.lastShiftJob) || activeJobs()[0];
    if (!j) return;
    jobsGo('shifts', j.id);
    jv.ym = ds.slice(0, 7);
    jv.sel = ds;
    jv.mode = 'cal';
    renderJobsPage();
    window.scrollTo(0, 0);
  }
  // バイト画面のいちばん上に出す「シフト」カード
  function renderShiftQuick() {
    const el = gid('shiftQuick'),
      fab = gid('salaryFab');
    if (!el) return;
    const js = activeJobs(),
      ym = todayStr().slice(0, 7);
    fab.style.display = js.length && isShown('salaryFab') ? '' : 'none';
    el.style.display = isShown('salaryQuick') ? '' : 'none';
    el.innerHTML =
      `<div class="card-title"><span>💼 シフト</span><button class="btn btn-primary btn-sm" data-q="add">${js.length ? '＋ シフトを登録' : '＋ 勤務先を登録'}</button></div>` +
      (js.length
        ? js
            .map((j) => {
              const evs = state.events.filter((e) => e.jobId === j.id && e.startTime && e.endTime),
                m = evs.filter((e) => e.date.slice(0, 7) === ym);
              const next = evs
                  .filter((e) => e.date >= todayStr() && !e.done)
                  .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))[0],
                dr = (state.shiftDrafts || []).filter((x) => x.jobId === j.id).length;
              return `<div class="sq-job"><div class="sq-n"><i class="jb-dot" style="background:${j.color || '#3b82f6'}"></i><b>${esc(j.name)}</b><small>今月${m.length}回・${yen(m.reduce((s, e) => s + shiftPay(e, j).total, 0))}</small></div>
        <div class="text-muted">次のシフト：${next ? `${dayLabel(next.date)} ${next.startTime}〜${next.endTime}` : 'なし'}${dr ? `　下書き${dr}件` : ''}</div>
        <div class="sq-b"><button data-q="add" data-id="${j.id}">＋ 登録</button><button data-q="tbl" data-id="${j.id}">📅 シフト表</button><button data-q="sheet" data-id="${j.id}">📝 希望表</button></div></div>`;
            })
            .join('')
        : '<div class="text-muted">勤務先を登録すると、ここからすぐにシフトを入れられます。</div>');
  }
  gid('shiftQuick').addEventListener('click', (e) => {
    const t = e.target.closest('[data-q]');
    if (!t) return;
    const q = t.dataset.q,
      id = t.dataset.id;
    if (q === 'add') openShift({ jobId: id });
    else {
      jobsGo(q === 'tbl' ? 'shifts' : 'sheet', id);
      window.scrollTo(0, 0);
    }
  });
  gid('salaryFab').addEventListener('click', () => openShift());
  gid('calShiftBtn').addEventListener('click', () => openShiftOn(selectedDate));
  gid('calTableBtn').addEventListener('click', () => goShiftTable(selectedDate));
  function setPath(o, path, val) {
    const k = path.split('.');
    let c = o;
    for (let i = 0; i < k.length - 1; i++) c = c[k[i]];
    c[k[k.length - 1]] = val;
  }
  function jobsAction(t) {
    const j = jobById(jv.jobId),
      wk = jv.wk,
      a = t.dataset.a,
      d = Number(t.dataset.d),
      i = Number(t.dataset.i),
      sy = window.scrollY;
    const re = () => {
      renderJobsPage();
      window.scrollTo(0, sy);
    };
    if (a === 'back') navigateTo('salary');
    else if (a === 'tabWish') {
      jv.tab = 'wish';
      re();
    } else if (a === 'tabFrame') {
      jv.tab = 'frame';
      window.scrollTo(0, 0);
      renderJobsPage();
    } else if (a === 'step') {
      const cur = Number(wkGet(wk, t.dataset.p));
      setPath(wk, t.dataset.p, Math.max(Number(t.dataset.min), Math.min(Number(t.dataset.max), cur + d)));
      re();
    } else if (a === 'period') {
      wk.wish.period = t.dataset.v;
      re();
    } else if (a === 'mode') {
      wk.shiftMode = t.dataset.v;
      if (wk.shiftMode === 'koma' && !wk.koma.length)
        wk.koma = [
          { id: uid(), name: '早番', start: '10:00', end: '15:00' },
          { id: uid(), name: '遅番', start: '17:00', end: '22:00' },
        ];
      re();
    } else if (a === 'addKoma') {
      wk.koma.push({ id: uid(), name: 'コマ' + (wk.koma.length + 1), start: '17:00', end: '22:00' });
      re();
    } else if (a === 'delKoma') {
      const k = wk.koma.splice(i, 1)[0];
      Object.values(wk.wish.days).forEach((w) => {
        if (k && w.koma === k.id) w.koma = '';
      });
      re();
    } else if (a === 'addBreak') {
      wk.hours[d].breaks.push({ from: '14:00', to: '17:00' });
      re();
    } else if (a === 'delBreak') {
      wk.hours[d].breaks.splice(i, 1);
      re();
    } else if (a === 'applyWish') {
      const src = wk.wish.days[d];
      for (let x = 0; x < 7; x++) wk.wish.days[x] = { ...src };
      re();
    } else if (a === 'applyHours') {
      const src = wk.hours[d];
      for (let x = 0; x < 7; x++) wk.hours[x] = clone(src);
      re();
    } else if (a === 'save' || a === 'make') {
      Object.assign(
        j,
        JSON.parse(JSON.stringify({ hours: wk.hours, wish: wk.wish, shiftMode: wk.shiftMode, koma: wk.koma }))
      );
      saveState();
      if (a === 'save') {
        t.textContent = '✓ 保存しました';
        setTimeout(() => {
          if (t.isConnected) t.textContent = '保存';
        }, 1400);
        return;
      }
      const r = makeDrafts(j, wk);
      saveState();
      jv.view = 'shifts';
      jv.ym = r.A.slice(0, 7);
      jv.msg = r.n
        ? `${r.n}件のシフトを下書きで作成しました。内容を確認して「カレンダーに登録」を押してください。`
        : '作成できるシフトがありませんでした（希望の曜日・予定との間隔・期間を確認してください）。';
      window.scrollTo(0, 0);
      renderJobsPage();
    } else if (a === 'toWish') {
      jobsGo('wish', j.id);
    } else if (a === 'mprev' || a === 'mnext') {
      const [Y, M] = jv.ym.split('-').map(Number),
        n = new Date(Y, M - 1 + (a === 'mnext' ? 1 : -1), 1);
      jv.ym = fmtDate(n).slice(0, 7);
      jv.msg = '';
      re();
    } else if (a === 'addShift') openShift({ jobId: j.id, date: t.dataset.date || '', ym: jv.ym });
    else if (a === 'toCal')
      goCalendar(
        jv.sel && jv.sel.slice(0, 7) === jv.ym
          ? jv.sel
          : jv.ym === todayStr().slice(0, 7)
            ? todayStr()
            : jv.ym + '-01'
      );
    else if (a === 'wsTpl') {
      const x = sheetData(j)[t.dataset.date];
      if (x) {
        x.from = t.dataset.f;
        x.to = t.dataset.t;
        saveState();
        re();
      }
    } else if (a === 'selDay') {
      jv.sel = jv.sel === t.dataset.date ? '' : t.dataset.date;
      re();
    } else if (a === 'vmode') {
      jv.mode = t.dataset.v;
      re();
    } else if (a === 'toSheet') {
      jobsGo('sheet', j.id);
    } else if (a === 'smprev' || a === 'smnext') {
      const [Y, M] = jv.sheetYm.split('-').map(Number);
      jv.sheetYm = fmtDate(new Date(Y, M - 1 + (a === 'smnext' ? 1 : -1), 1)).slice(0, 7);
      window.scrollTo(0, 0);
      renderJobsPage();
    } else if (a === 'shset') {
      const ws = sheetData(j),
        k = t.dataset.date,
        v = t.dataset.v;
      if (ws[k] && ws[k].s === v) delete ws[k];
      else ws[k] = { s: v, ...sheetDefault(j, k) };
      saveState();
      re();
    } else if (a === 'sheetClear') {
      if (!confirm('この月の希望表をすべてクリアしますか？')) return;
      j.wishSheet[jv.sheetYm] = {};
      saveState();
      re();
    } else if (a === 'sheetFill') {
      const ws = sheetData(j),
        [Y, M] = jv.sheetYm.split('-').map(Number),
        gap = Number(j.wish.gap || 0);
      for (let d = 1; d <= new Date(Y, M, 0).getDate(); d++) {
        const ds = `${jv.sheetYm}-${String(d).padStart(2, '0')}`;
        if (ds < todayStr()) continue;
        const wd = new Date(Y, M - 1, d).getDay(),
          sl = wkSlot(j, wd);
        if (!sl || timeConflict(ds, sl[0], sl[1], gap)) ws[ds] = { s: 'ng', ...sheetDefault(j, ds) };
        else {
          const h = j.hours[wd];
          ws[ds] =
            sl[0] === h.from && sl[1] === h.to
              ? { s: 'ok', from: sl[0], to: sl[1] }
              : { s: 'time', from: sl[0], to: sl[1] };
        }
      }
      saveState();
      re();
    } else if (a === 'sheetCopy' || a === 'sheetShare') {
      const text = sheetText(j);
      if (a === 'sheetShare' && navigator.share) {
        navigator.share({ text }).catch(() => {});
        return;
      }
      const done = () => {
        t.textContent = '✓ コピーしました';
        setTimeout(() => {
          if (t.isConnected) t.textContent = a === 'sheetCopy' ? '📋 コピー' : '共有';
        }, 1500);
      };
      const fb = () => {
        const ta = gid('sheetOut');
        ta.removeAttribute('readonly');
        ta.select();
        try {
          document.execCommand('copy');
          done();
        } catch (e) {
          t.textContent = '長押しでコピーしてください';
        }
        ta.setAttribute('readonly', '');
      };
      if (navigator.clipboard && navigator.clipboard.writeText)
        navigator.clipboard.writeText(text).then(done, fb);
      else fb();
    } else if (a === 'editDraft') {
      const x = state.shiftDrafts.find((y) => y.id === t.dataset.id);
      if (x) openShift({ edit: { ...x, kind: 'd' } });
    } else if (a === 'delDraft') {
      state.shiftDrafts = state.shiftDrafts.filter((x) => x.id !== t.dataset.id);
      saveState();
      re();
    } else if (a === 'editReg') {
      const x = state.events.find((y) => y.id === t.dataset.id);
      if (x)
        openShift({
          edit: {
            id: x.id,
            jobId: x.jobId,
            date: x.date,
            start: x.startTime,
            end: x.endTime || x.startTime,
            color: x.color,
            kind: 'r',
          },
        });
    } else if (a === 'delReg') {
      if (!confirm('カレンダーからこのシフトを削除しますか？')) return;
      state.events = state.events.filter((x) => x.id !== t.dataset.id);
      saveState();
      re();
    } else if (a === 'clearDrafts') {
      if (!confirm('この月の下書きをすべて削除しますか？')) return;
      state.shiftDrafts = state.shiftDrafts.filter(
        (x) => !(x.jobId === j.id && x.date.slice(0, 7) === jv.ym)
      );
      saveState();
      re();
    } else if (a === 'auto') {
      const r = makeDrafts(j, j);
      saveState();
      jv.ym = r.A.slice(0, 7);
      jv.msg = r.n
        ? `保存済みの希望から${r.n}件を下書き作成しました。`
        : '作成できるシフトがありませんでした。「希望を編集」で曜日・期間を確認してください。';
      re();
    } else if (a === 'regAll') {
      const mine = state.shiftDrafts.filter((x) => x.jobId === j.id && x.date.slice(0, 7) === jv.ym);
      let n = 0;
      mine.forEach((x) => {
        if (
          !state.events.some(
            (e) => e.jobId === j.id && e.date === x.date && e.startTime === x.start && e.endTime === x.end
          )
        ) {
          state.events.push({
            id: uid(),
            title: j.name,
            date: x.date,
            targetDate: '',
            startTime: x.start,
            endTime: x.end,
            category: 'バイト',
            jobId: j.id,
            color: draftColor(x),
            done: false,
          });
          n++;
        }
      });
      state.shiftDrafts = state.shiftDrafts.filter((x) => !mine.includes(x));
      saveState();
      jv.msg = `✓ ${n}件をカレンダーに登録しました。`;
      re();
    }
  }
  function wkGet(o, path) {
    return path.split('.').reduce((c, k) => c[k], o);
  }
  (function initJobsPage() {
    const el = gid('jobsArea');
    if (!el) return;
    el.addEventListener('click', (e) => {
      const t = e.target.closest('[data-a]');
      if (t) jobsAction(t);
    });
    const upd = () => {
      const j = jobById(jv.jobId);
      if (!j || jv.view !== 'wish' || jv.tab !== 'wish') return;
      const x = wishEstimate(j, jv.wk),
        v = gid('jvEst');
      if (v) {
        v.textContent = yen(x.income);
        gid('jvEstS').textContent =
          `月${x.days}日・1日約${Math.round(x.avgH * 10) / 10}h・深夜／手当込みで計算。実際は予定・空き枠により変わります。`;
      }
    };
    el.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.ws) {
        const j0 = jobById(jv.jobId),
          [k, f] = t.dataset.ws.split('.');
        const x = sheetData(j0)[k];
        if (x) {
          x[f] = t.value;
          saveState();
          gid('sheetOut').value = sheetText(j0);
        }
        return;
      }
      if (!t.dataset.p || !jv.wk) return;
      const sy = window.scrollY,
        val = t.type === 'checkbox' ? t.checked : t.value;
      setPath(jv.wk, t.dataset.p, val);
      if (t.type === 'checkbox') {
        renderJobsPage();
        window.scrollTo(0, sy);
      } else upd();
    });
  })();

  // ===== 時給の履歴・土日祝の時給 =====
  const ratesOf = (j) =>
    (Array.isArray(j.rates) && j.rates.length ? j.rates : [{ from: '', rate: Number(j.hourlyRate || 0) }])
      .slice()
      .sort((a, b) => a.from.localeCompare(b.from));
  // その日に有効な時給（昇給しても、それより前の勤務は前の時給のまま）
  const rateOn = (j, ds) => {
    const r = ratesOf(j);
    let v = r[0].rate;
    r.forEach((x) => {
      if (x.from && x.from <= (ds || todayStr())) v = x.rate;
    });
    return Number(v || 0);
  };
  const premOn = (j, ds) => {
    if (!Number(j.holPrem) || !ds) return false;
    const d = new Date(ds + 'T00:00:00').getDay(),
      k = j.holDays || {};
    return !!((k.sat && d === 6) || (k.sun && d === 0) || (k.hol && isHoliday(ds)));
  };
  const nextDay = (ds) => {
    const d = new Date(ds + 'T00:00:00');
    d.setDate(d.getDate() + 1);
    return fmtDate(d);
  };
  const premText = (j) =>
    `${[
      ['sat', '土'],
      ['sun', '日'],
      ['hol', '祝'],
    ]
      .filter((x) => (j.holDays || {})[x[0]])
      .map((x) => x[1])
      .join('・')} +${j.holPrem}${j.holPremType === 'pct' ? '%' : '円'}`;
  let jr = [];
  function drawRates() {
    gid('jobRates').innerHTML =
      jr
        .map((r, i) =>
          i
            ? `<div class="jr"><label><small>この日から</small><input type="date" class="form-control" data-jr="from" data-i="${i}" value="${r.from}"></label><label><small>時給（円）</small><input type="number" inputmode="numeric" class="form-control" data-jr="rate" data-i="${i}" value="${r.rate}"></label><button type="button" data-jrx="${i}" aria-label="この時給を消す">✕</button></div>`
            : `<div class="jr"><label><small>${jr.length > 1 ? '最初の時給（円）' : '時給（円）'}</small><input type="number" inputmode="numeric" id="jobRate" class="form-control" data-jr="rate" data-i="0" value="${r.rate}"></label></div>`
        )
        .join('') +
      '<button type="button" class="btn btn-secondary btn-sm" data-jra>＋ 時給が変わる日を追加（昇給など）</button><div class="te-p" style="margin:6px 0 0">昇給したときは上の数字を直さず、「追加」で日付と新しい時給を入れてください。前の勤務の給料は変わりません。</div>';
  }
  function bindRates(j) {
    jr = j ? ratesOf(j).map((x) => ({ ...x })) : [{ from: '', rate: 1200 }];
    if (jr[0].from) jr[0].from = '';
    drawRates();
    const el = gid('jobRates');
    el.addEventListener('input', (e) => {
      const k = e.target.dataset.jr;
      if (k) jr[Number(e.target.dataset.i)][k] = k === 'rate' ? Number(e.target.value || 0) : e.target.value;
    });
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-jra]')) {
        jr.push({ from: todayStr(), rate: jr[jr.length - 1].rate });
        drawRates();
      }
      const x = e.target.closest('[data-jrx]');
      if (x) {
        jr.splice(Number(x.dataset.jrx), 1);
        drawRates();
      }
    });
  }
  const readRates = () => {
    const m = {};
    jr.forEach((r, i) => {
      if (i && !r.from) return;
      m[i ? r.from : ''] = { from: i ? r.from : '', rate: Number(r.rate || 0) };
    });
    return Object.values(m).sort((a, b) => a.from.localeCompare(b.from));
  };

  // ===== 給料の集計（支給月ごと・実際の額があればそちらを使う） =====
  // 支給1回につき1行。その年に支給される分だけを返す
  function payLedger(year) {
    const map = {},
      all = [],
      Y = String(year),
      mk = (j, p) =>
        map[j.id + '|' + p.to] ||
        (all.push(
          (map[j.id + '|' + p.to] = { ...p, jobId: j.id, w: 0, t: 0, n: 0, h: 0, act: null, shifts: [] })
        ),
        map[j.id + '|' + p.to]);
    const cache = {};
    state.events.forEach((e) => {
      if (!e.jobId || !e.startTime || !e.endTime) return;
      const j = cache[e.jobId] || (cache[e.jobId] = jobById(e.jobId));
      if (!j) return;
      const p = payOf(e.date, j);
      if (p.pay.slice(0, 4) !== Y) return;
      const c = shiftPay(e, j),
        x = mk(j, p);
      x.w += c.wage;
      x.t += c.transport;
      x.n++;
      x.h += c.workHours;
      if (c.eff && c.eff.absent) x.abs = (x.abs || 0) + 1;
      else if (c.eff && c.eff.late) x.late = (x.late || 0) + 1;
      x.shifts.push({ e, c });
    });
    const sumAct = (L) => ({
      total: L.reduce((a, x) => a + Number(x.total || 0), 0),
      trans: L.every((x) => x.trans === '' || x.trans == null)
        ? ''
        : L.reduce((a, x) => a + Number(x.trans || 0), 0),
      net: L.reduce((a, x) => a + Number(x.net || 0), 0),
    });
    const acts = {};
    (state.actualPays || []).forEach((x) => {
      const j = jobById(x.jobId);
      if (!j) return;
      const ym = `${x.year}-${String(x.month).padStart(2, '0')}`,
        k = cycOf(j) && x.to && payOf(x.to, j).to === x.to ? 'to|' + x.to : 'm|' + ym;
      ((acts[x.jobId] || (acts[x.jobId] = {}))[k] || (acts[x.jobId][k] = [])).push(x);
    });
    let out = all;
    Object.keys(acts).forEach((id) => {
      const j = jobById(id);
      Object.keys(acts[id]).forEach((k) => {
        const L = acts[id][k],
          v = k.slice(k.indexOf('|') + 1);
        if (k[0] === 't') {
          const p = payOf(v, j);
          if (p.pay.slice(0, 4) === Y) mk(j, p).act = sumAct(L);
          return;
        }
        if (!cycOf(j)) {
          const y = +v.slice(0, 4),
            m = +v.slice(5),
            p = monthPay(j, y, m - (PAY_LAG[j.payTiming] || 0));
          if (p.pay.slice(0, 4) === Y) mk(j, p).act = sumAct(L);
          return;
        }
        if (v.slice(0, 4) !== Y) return; // 月ごとに入れた実際の額は、その月の支給をまとめた1行にする
        const g = out.filter((x) => x.jobId === id && x.pay.slice(0, 7) === v && !x.act),
          last = g[g.length - 1];
        out = out.filter((x) => !g.includes(x));
        out.push({
          from: g.length ? g[0].from : '',
          to: last ? last.to : v,
          nom: '',
          nm: v,
          plan: '',
          moved: false,
          pay: last ? last.pay : ymd(+v.slice(0, 4), +v.slice(5), 31),
          jobId: id,
          w: g.reduce((a, x) => a + x.w, 0),
          t: g.reduce((a, x) => a + x.t, 0),
          n: g.reduce((a, x) => a + x.n, 0),
          h: g.reduce((a, x) => a + x.h, 0),
          shifts: g.flatMap((x) => x.shifts),
          act: sumAct(L),
          merged: true,
        });
      });
    });
    return out
      .map((x) => {
        const t = x.act ? Math.min(x.act.total, x.act.trans === '' ? x.t : x.act.trans) : x.t;
        x.shifts.sort((a, b) => (a.e.date + a.e.startTime).localeCompare(b.e.date + b.e.startTime));
        return {
          ...x,
          month: +x.pay.slice(5, 7),
          key: x.jobId + '|' + x.to,
          uw: x.act ? x.act.total - t : x.w,
          ut: t,
        };
      })
      .sort((a, b) => a.pay.localeCompare(b.pay) || a.jobId.localeCompare(b.jobId));
  }
  let actAll = false;
  function renderActual() {
    const el = gid('actualCard');
    if (!el) return;
    const Y = salaryYear,
      td = todayStr(),
      L = payLedger(Y)
        .filter((r) => r.act || r.pay <= td)
        .reverse(),
      done = L.filter((r) => r.act),
      df = done.reduce((s, r) => s + Number(r.act.total) - r.w - r.t, 0);
    el.innerHTML =
      `<div class="card-title"><span>給料の記録</span>${state.jobs.length ? '<button class="btn btn-secondary btn-sm" data-ap="new">＋ 入力</button>' : ''}</div><div class="te-p" style="margin:0 0 6px">給料明細の「総支給額」を入れると、見込みとの差が分かります。入れた月は、年収の計算も実際の額になります。</div>` +
      (L.length
        ? (actAll ? L : L.slice(0, 4))
            .map((r) => {
              const j = jobById(r.jobId),
                est = r.w + r.t,
                d = r.act ? Number(r.act.total) - est : 0;
              return `<button class="ap-r" data-ap="${r.jobId}|${r.nm || r.to}"><span><b>${mdw(r.pay)}支給　${esc(j.name)}</b><small>見込み ${yen(est)}${r.n ? `（${r.n}回・${Math.round(r.h * 10) / 10}時間）` : ''}</small></span><span>${r.act ? `<b>${yen(r.act.total)}</b><small class="${Math.abs(d) < 1 ? 'ok' : d < 0 ? 'ng' : ''}">${Math.abs(d) < 1 ? '✓ ぴったり' : `差 ${d > 0 ? '+' : '−'}${yen(Math.abs(d))}`}</small>` : '<em>入力する ›</em>'}</span></button>`;
            })
            .join('') +
          (L.length > 4
            ? `<button class="sm-link" data-ap="more">${actAll ? '少なく表示' : `ほか${L.length - 4}件を見る`}</button>`
            : '') +
          (done.length > 1
            ? `<div class="ap-s">入力した${done.length}件の差の合計 <b>${df > 0 ? '+' : df < 0 ? '−' : ''}${yen(Math.abs(df))}</b></div>`
            : '')
        : '<div class="empty-state">支給日を過ぎた給料が、ここに出ます。</div>');
    el.onclick = (e) => {
      const b = e.target.closest('[data-ap]');
      if (!b) return;
      const k = b.dataset.ap;
      if (k === 'more') {
        actAll = !actAll;
        renderActual();
      } else if (k === 'new') openActual((activeJobs()[0] || state.jobs[0]).id, '');
      else {
        const [a, m] = k.split('|');
        openActual(a, m);
      }
    };
  }
  function openActual(jobId, sel, back) {
    const Y = sel && sel.length === 7 ? Number(sel.slice(0, 4)) : (back && back.y) || salaryYear,
      near = [Y - 1, Y, Y + 1].flatMap(payLedger),
      cyc = () => cycOf(jobById(gid('apJob').value)) && gid('apM').value.length === 10;
    const find = () => {
      const id = gid('apJob').value,
        v = gid('apM').value;
      return (
        near.find((r) => r.jobId === id && (v.length === 10 ? r.to === v && !r.merged : r.nm === v)) || {
          jobId: id,
          w: 0,
          t: 0,
          n: 0,
          h: 0,
          act: null,
        }
      );
    };
    const opts = () => {
      const j = jobById(gid('apJob').value),
        L = near.filter((r) => r.jobId === j.id && r.pay.slice(0, 4) === String(Y)).reverse(),
        cur = todayStr(),
        want = sel || (cycOf(j) ? (L.find((r) => r.pay <= cur) || L[0] || {}).to : `${Y}-${cur.slice(5, 7)}`);
      gid('apM').innerHTML = cycOf(j)
        ? L.map((r) => {
            const v = r.merged ? r.nm : r.to;
            return `<option value="${v}" ${v === want ? 'selected' : ''}>${r.merged ? `${r.month}月分まとめて` : `${mdw(r.pay)}支給（${mdS(r.from)}〜${mdS(r.to)}の勤務）`}</option>`;
          }).join('') || '<option value="">シフトがありません</option>'
        : Array.from({ length: 12 }, (_, i) => {
            const v = `${Y}-${String(i + 1).padStart(2, '0')}`;
            return `<option value="${v}" ${v === want ? 'selected' : ''}>${i + 1}月</option>`;
          }).join('');
    };
    openModal(
      `${Y}年の実際の給料`,
      `<div class="te-2"><label class="te-f"><span>勤務先</span><select id="apJob" class="form-control">${state.jobs.map((j) => `<option value="${j.id}" ${j.id === jobId ? 'selected' : ''}>${esc(j.name)}</option>`).join('')}</select></label><label class="te-f"><span>支給された回</span><select id="apM" class="form-control"></select></label></div>
      <label class="te-f"><span>総支給額（税金などを引かれる前・交通費こみ）</span><input type="number" inputmode="numeric" id="apT" class="form-control" placeholder="例：54000"></label><div class="te-2"><label class="te-f"><span>うち交通費（任意）</span><input type="number" inputmode="numeric" id="apTr" class="form-control"></label><label class="te-f"><span>手取り額（任意・メモ用）</span><input type="number" inputmode="numeric" id="apN" class="form-control"></label></div>
      <div id="apInfo" class="sm-day"></div><button class="btn btn-primary btn-block" id="apSave" style="margin-top:12px">保存する</button><button class="btn btn-danger btn-block" id="apDel" style="margin-top:8px">この月の入力を消す</button>`
    );
    const info = () => {
      const r = find(),
        est = r.w + r.t,
        v = gid('apT').value,
        d = Number(v) - est,
        dup = state.manualIncomes.some(
          (x) =>
            r.pay &&
            Number(x.year) === Number(r.pay.slice(0, 4)) &&
            Number(x.month) === Number(r.pay.slice(5, 7))
        );
      gid('apInfo').innerHTML =
        `見込み <b>${yen(est)}</b>（${r.n}回・${Math.round(r.h * 10) / 10}時間${r.t ? `・交通費${yen(r.t)}` : ''}）${v ? `<br>差 <b>${d > 0 ? '+' : d < 0 ? '−' : ''}${yen(Math.abs(d))}</b>${Math.abs(d) > 100 ? '<br><small>差が大きいときは、シフトの付け忘れ・休憩時間・時給・締め日を確認してみてください。</small>' : ''}` : ''}${dup ? '<br><small class="ng">⚠️ この月は「過去月給料の手入力」にもデータがあります。同じ給料なら二重になるので、片方を消してください。</small>' : ''}`;
    };
    const load = () => {
      const a = find().act;
      gid('apT').value = a ? a.total : '';
      gid('apTr').value = a && a.trans !== '' && a.trans != null ? a.trans : '';
      gid('apN').value = a && a.net ? a.net : '';
      gid('apDel').style.display = a ? '' : 'none';
      info();
    };
    opts();
    load();
    gid('apJob').onchange = () => {
      sel = '';
      opts();
      load();
    };
    gid('apM').onchange = load;
    gid('apT').oninput = info;
    const drop = () => {
        const id = gid('apJob').value,
          v = gid('apM').value,
          c = cyc();
        state.actualPays = (state.actualPays || []).filter(
          (x) => !(x.jobId === id && (c ? x.to === v : `${x.year}-${String(x.month).padStart(2, '0')}` === v))
        );
      },
      end = (t) => {
        saveState();
        closeModal();
        renderSalaryPage();
        toast(t);
        if (back) openIncome(back);
      };
    gid('apSave').onclick = () => {
      const v = gid('apT').value;
      if (v === '' || Number(v) < 0) {
        toast('総支給額を入力してください');
        return;
      }
      const q = gid('apM').value,
        fr = find(),
        ym = q.length === 10 ? fr.pay : q;
      if (!q) {
        toast('支給された回を選んでください');
        return;
      }
      drop();
      state.actualPays.push({
        jobId: gid('apJob').value,
        year: Number(ym.slice(0, 4)),
        month: Number(ym.slice(5, 7)),
        ...(q.length === 10 ? { to: q } : {}),
        total: Number(v),
        trans: gid('apTr').value === '' ? '' : Number(gid('apTr').value),
        net: Number(gid('apN').value || 0),
      });
      end('実際の給料を保存しました');
    };
    gid('apDel').onclick = () => {
      drop();
      end('入力を消しました');
    };
  }

  // ===== 学期・休み・休講 =====
  const termName = (k) => {
    const [y, t] = k.split('-');
    return `${y}年 ${t === 'spring' ? '春学期' : '秋学期'}`;
  };
  function dayInfo(ds) {
    const s = state.settings,
      T = s.terms || {},
      cur = ttKey(),
      ov = (state.dayClass || {})[ds] || { t: 'auto' },
      full = (k) => T[k] && T[k].start && T[k].end,
      hit = Object.keys(T).filter((k) => full(k) && T[k].start <= ds && ds <= T[k].end),
      key = hit.includes(cur) ? cur : hit[0] || cur,
      dow = ov.t === 'as' ? Number(ov.dow) : new Date(ds + 'T00:00:00').getDay();
    let off = '';
    if (ov.t === 'off') off = '休講・休み';
    else if (ov.t === 'auto') {
      const vc = vacOn(ds),
        b = (s.breaks || []).find((x) => x.from && x.to && x.from <= ds && ds <= x.to);
      if (vc) off = vc.name;
      else if (b) off = b.name || '休み';
      else if (s.holClass !== true && isHoliday(ds)) off = window.mykaleHoliday(ds);
      else if (!hit.length && full(cur)) off = '学期の期間外';
    }
    return {
      ov,
      key,
      dow,
      off,
      skip: ov.skip || [],
      set: key === cur ? state.timetable : (state.ttSets || {})[key] || {},
    };
  }
  const menuOn = (k) => !(state.settings.menuOff || []).includes(k);
  const classList = (set, dow) => {
    const pt = state.settings.periodTimes || DEFAULT_PERIOD_TIMES;
    return [1, 2, 3, 4, 5, 6]
      .map((p) => ({ p, c: (set || {})[dow + '_' + p], time: pt[p] || '' }))
      .filter((x) => x.c && x.c.name);
  };
  function classesOn(ds) {
    if (!menuOn('timetable')) return [];
    const i = dayInfo(ds);
    return i.off ? [] : classList(i.set, i.dow).filter((x) => !i.skip.includes(x.p));
  }
  // その日の状態の短い説明（休みの理由・振替・休講のコマ）
  function dayNote(ds) {
    const i = dayInfo(ds),
      a = [];
    if (i.off) a.push((i.ov.t === 'auto' && vacText(ds)) || `${i.off}のため授業なし`);
    else {
      if (i.ov.t === 'as') a.push(`${DOWN[i.dow]}曜の授業をする日`);
      const sk = classList(i.set, i.dow).filter((x) => i.skip.includes(x.p));
      if (sk.length) a.push('休講：' + sk.map((x) => `${x.p}限 ${x.c.name}`).join('、'));
    }
    return a.join('　');
  }
  function openDayClass(ds) {
    const i = dayInfo(ds),
      o = JSON.parse(JSON.stringify(i.ov));
    o.skip = o.skip || [];
    if (o.dow == null) o.dow = 1;
    const draw = () => {
      const dow = o.t === 'as' ? Number(o.dow) : new Date(ds + 'T00:00:00').getDay(),
        cl = o.t === 'off' ? [] : classList(i.set, dow);
      gid('dcRoot').innerHTML =
        `<p class="te-p" style="margin:0 0 10px">この日だけの変更です。毎週の時間割は変わりません。</p>${[
          ['auto', '通常どおり', '祝日や休みの設定に合わせます'],
          ['off', '授業なし', '全部休講・休み'],
          ['on', '授業あり', '祝日や休みの期間でも授業をする日'],
          ['as', '別の曜日の授業をする', '「月曜授業日」など'],
        ]
          .map(
            ([k, n, d]) =>
              `<button class="dc-o ${o.t === k ? 'on' : ''}" data-dt="${k}"><b>${n}</b><small>${d}</small></button>`
          )
          .join('')}
        ${o.t === 'as' ? `<div class="mv-tabs">${[1, 2, 3, 4, 5, 6].map((d) => `<button data-dw="${d}" class="${Number(o.dow) === d ? 'on' : ''}">${DOWN[d]}</button>`).join('')}</div>` : ''}
        ${cl.length ? `<div class="te-h">休講のコマ</div><p class="te-p">休講になったコマを押してください。</p>${cl.map((x) => `<button class="dc-o ${o.skip.includes(x.p) ? 'sk' : ''}" data-ds="${x.p}"><b>${x.p}限 ${esc(x.c.name)}</b><small>${o.skip.includes(x.p) ? '休講' : '授業あり'}</small></button>`).join('')}` : ''}<button class="btn btn-primary btn-block" data-dsave style="margin-top:8px">保存する</button>`;
    };
    openModal(`${dayLabel(ds)}の授業`, '<div id="dcRoot"></div>');
    draw();
    gid('dcRoot').onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.dt) {
        o.t = d.dt;
        o.skip = [];
        draw();
      } else if (d.dw) {
        o.dow = Number(d.dw);
        o.skip = [];
        draw();
      } else if (d.ds) {
        const p = Number(d.ds);
        o.skip = o.skip.includes(p) ? o.skip.filter((x) => x !== p) : o.skip.concat(p);
        draw();
      } else if ('dsave' in d) {
        state.dayClass = state.dayClass || {};
        if (o.t === 'auto' && !o.skip.length) delete state.dayClass[ds];
        else state.dayClass[ds] = o;
        saveState();
        closeModal();
        renderCurrentPage();
        toast('この日の授業を変更しました');
      }
    };
  }
  function openTerms() {
    const s = state.settings,
      k = ttKey(),
      T = { ...(s.terms || {}) },
      cur = { start: '', end: '', ...(T[k] || {}) },
      br = (s.breaks || []).map((x) => ({ ...x })),
      vac = clone(s.vac || {});
    let hol = s.holClass === true;
    const draw = () => {
      gid('tmRoot').innerHTML =
        `<div class="te-h" style="margin-top:0">${termName(k)}の期間</div><p class="te-p">期間を入れると、外の日は「今日の授業」や通学に出なくなります。空欄なら一年中出ます。別の学期は、時間割で切り替えてから設定します。</p><div class="te-2"><label class="te-f"><span>最初の日</span><input type="date" class="form-control" data-t="start" value="${cur.start}"></label><label class="te-f"><span>最後の日</span><input type="date" class="form-control" data-t="end" value="${cur.end}"></label></div>
      <div class="te-h">長期休暇</div><p class="te-p">この期間は「今日の授業」に「長期休暇中」と表示し、授業と通学を出しません。</p>${VAC.map(
        ([k, ic, n]) => {
          const v = vac[k] || {};
          return `<div class="tm-b"><b style="font-size:14px">${ic} ${n}</b><div class="te-2" style="margin-top:6px"><label class="te-f"><span>最初の日</span><input type="date" class="form-control" data-v="${k}.from" value="${v.from || ''}"></label><label class="te-f"><span>最後の日</span><input type="date" class="form-control" data-v="${k}.to" value="${v.to || ''}"></label></div><label class="tp-flip" style="padding:0"><input type="checkbox" data-v="${k}.rep" ${v.rep ? 'checked' : ''}> 毎年同じ日付でくり返す</label></div>`;
        }
      ).join('')}
      <div class="te-h">そのほかの休み</div><p class="te-p">学園祭や創立記念日など、授業がない期間を入れます。</p>${br.map((b, i) => `<div class="tm-b"><div class="jr"><label><small>名前</small><input class="form-control" data-b="name" data-i="${i}" value="${esc(b.name || '')}" placeholder="例：学園祭"></label><button type="button" data-bx="${i}" aria-label="この休みを消す">✕</button></div><div class="te-2"><label class="te-f"><span>いつから</span><input type="date" class="form-control" data-b="from" data-i="${i}" value="${b.from}"></label><label class="te-f"><span>いつまで</span><input type="date" class="form-control" data-b="to" data-i="${i}" value="${b.to}"></label></div></div>`).join('')}<button class="btn btn-secondary btn-sm" data-ba>＋ 休みを追加</button>
      <div class="te-h">祝日</div><label class="vo"><span>祝日も授業がある<small style="display:block;color:var(--text-sub);font-weight:400">日ごとの変更は、カレンダーの日付からもできます</small></span><span class="jv-sw"><input type="checkbox" id="tmHol" ${hol ? 'checked' : ''}><span></span></span></label><button class="btn btn-primary btn-block" data-tsave style="margin-top:12px">保存する</button>`;
    };
    openModal('学期・休みの設定', '<div id="tmRoot"></div>');
    draw();
    const R = gid('tmRoot');
    R.oninput = (e) => {
      const d = e.target.dataset;
      if (d.v) {
        const [k, f] = d.v.split('.');
        vac[k] = vac[k] || { from: '', to: '', rep: true };
        vac[k][f] = f === 'rep' ? e.target.checked : e.target.value;
      } else if (d.t) cur[d.t] = e.target.value;
      else if (d.b) br[Number(d.i)][d.b] = e.target.value;
      else if (e.target.id === 'tmHol') hol = e.target.checked;
    };
    R.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if ('ba' in d) {
        br.push({ name: '', from: '', to: '' });
        draw();
      } else if (d.bx) {
        br.splice(Number(d.bx), 1);
        draw();
      } else if ('tsave' in d) {
        if (!!cur.start !== !!cur.end || (cur.start && cur.start > cur.end)) {
          toast('学期の最初と最後の日を確認してください');
          return;
        }
        if (br.some((x) => !x.from || !x.to || x.from > x.to)) {
          toast('休みの日付を確認してください');
          return;
        }
        if (
          VAC.some(([q]) => {
            const v = vac[q];
            return v && (!!v.from !== !!v.to || (v.from && v.from > v.to));
          })
        ) {
          toast('長期休暇の最初と最後の日を確認してください');
          return;
        }
        Object.keys(vac).forEach((q) => {
          if (!vac[q].from) delete vac[q];
        });
        if (cur.start) T[k] = cur;
        else delete T[k];
        s.terms = T;
        s.vac = vac;
        s.breaks = br;
        s.holClass = hol;
        saveState();
        closeModal();
        renderCurrentPage();
        toast('学期・休みを保存しました');
      }
    };
  }
  gid('ttTermBtn').addEventListener('click', openTerms);

  // ===== 長期休暇（春・夏・冬） =====
  const VAC = [
    ['spring', '🌸', '春休み'],
    ['summer', '🌻', '夏休み'],
    ['winter', '⛄', '冬休み'],
  ];
  // その日が長期休暇なら { icon, name, to（最後の日） } を返す。rep＝毎年同じ日付でくり返す
  function vacOn(ds) {
    const V = state.settings.vac || {};
    for (const [k, icon, name] of VAC) {
      const v = V[k];
      if (!v || !v.from || !v.to) continue;
      if (!v.rep) {
        if (v.from <= ds && ds <= v.to) return { icon, name, to: v.to };
        continue;
      }
      const a = v.from.slice(5),
        b = v.to.slice(5),
        m = ds.slice(5),
        y = Number(ds.slice(0, 4)),
        wrap = a > b;
      if (wrap ? m >= a || m <= b : a <= m && m <= b)
        return { icon, name, to: `${wrap && m >= a ? y + 1 : y}-${b}` };
    }
    return null;
  }
  function vacText(ds) {
    const v = vacOn(ds);
    if (!v) return '';
    const n = Math.round((new Date(v.to + 'T00:00:00') - new Date(ds + 'T00:00:00')) / 86400000);
    return `${v.icon} ${v.name}　長期休暇中（${Number(v.to.slice(5, 7))}/${Number(v.to.slice(8))}まで${n ? `・あと${n}日` : '・今日が最後の日'}）`;
  }

  // ===== 単位・卒業要件 =====
  const GP = (l, a, p, g, id) => ({ id, label: l, alt: a, pass: p, gp: g });
  const GRADE_SETS = {
    'AA・A・B・C・F': [
      GP('AA', '特優', true, 4, 'p1'),
      GP('A', '優', true, 3, 'p2'),
      GP('B', '良', true, 2, 'p3'),
      GP('C', '可', true, 1, 'p4'),
      GP('F', '不可', false, 0, 'f1'),
    ],
    'S・A・B・C・D': [
      GP('S', '', true, 4, 'p1'),
      GP('A', '', true, 3, 'p2'),
      GP('B', '', true, 2, 'p3'),
      GP('C', '', true, 1, 'p4'),
      GP('D', '不合格', false, 0, 'f1'),
    ],
    '最優・優・良・可・不可': [
      GP('最優', '', true, 4, 'p1'),
      GP('優', '', true, 3, 'p2'),
      GP('良', '', true, 2, 'p3'),
      GP('可', '', true, 1, 'p4'),
      GP('不可', '', false, 0, 'f1'),
    ],
    '合格・不合格': [GP('合格', '', true, '', 'p1'), GP('不合格', '', false, '', 'f1')],
  };
  function crData() {
    const c = (state.credits = state.credits && typeof state.credits === 'object' ? state.credits : {});
    if (!Array.isArray(c.takes)) c.takes = [];
    if (!Array.isArray(c.groups)) c.groups = [];
    if (!Array.isArray(c.limits)) c.limits = [];
    if (!Array.isArray(c.grades) || !c.grades.length) c.grades = clone(GRADE_SETS['AA・A・B・C・F']);
    if (c.total == null) c.total = 124;
    if (c.gpa == null) c.gpa = true;
    return c;
  }
  const num = (v) => Number(v) || 0;
  const TERMS = [1, 2, 3, 4].flatMap((y) => ['spring', 'autumn'].map((t) => `${y}-${t}`)),
    termIdx = (k) => TERMS.indexOf(k),
    termL = (k) => (TERMS.includes(k) ? termName(k) : '認定・その他');
  // 科目名の表記ゆれ（全角半角・空白・かっこ・中点）をそろえて比べる
  const nmN = (s) =>
      String(s || '')
        .normalize('NFKC')
        .toLowerCase()
        .replace(/[\s・･,，.。()（）\[\]「」:：]/g, ''),
    nmS = (s) =>
      nmN(
        String(s || '')
          .normalize('NFKC')
          .replace(/\(.*?\)/g, '')
      );
  function findCourse(name) {
    const c = crData(),
      a = nmN(name),
      b = nmS(name);
    if (!a) return null;
    let pre = null,
      st = null;
    for (const g of c.groups)
      for (const x of g.courses || []) {
        const n = nmN(x.n);
        if (n === a || (x.a || []).some((y) => nmN(y) === a)) return { g, x };
        if (b && n === b) st = st || { g, x };
        if (x.p && a.startsWith(n) && (!pre || n.length > nmN(pre.x.n).length)) pre = { g, x };
      }
    return st || pre;
  }
  const gradeOf = (t) => crData().grades.find((g) => g.id === t.grade) || null;
  // pass 取得 / fail 落単 / now 履修中 / wait 成績待ち / plan これから
  function takeSt(t) {
    const g = gradeOf(t);
    if (g) return g.pass ? 'pass' : 'fail';
    const a = termIdx(t.term),
      b = termIdx(ttKey());
    return a < 0 ? 'wait' : a === b ? 'now' : a < b ? 'wait' : 'plan';
  }
  const ST = {
    pass: ['取得', 'ok'],
    fail: ['落単', 'ng'],
    now: ['履修中', 'now'],
    wait: ['成績待ち', 'now'],
    plan: ['予定', 'pl'],
  };
  // 卒業に使える単位数。区分ごとの必要数（cap）と、上限ルール（limits）で頭打ちにする
  function crCalc(list) {
    const c = crData(),
      by = {};
    let raw = 0,
      none = 0;
    list.forEach((t) => {
      raw += num(t.units);
      (by[t.group] = by[t.group] || []).push(t);
    });
    const ids = new Set(c.groups.map((g) => g.id)),
      tag = {};
    list.forEach((t) => {
      if (ids.has(t.group)) {
        const k = t.group + '|' + (t.tag || '');
        tag[k] = (tag[k] || 0) + num(t.units);
      }
    });
    const over = [];
    [...c.limits]
      .sort((a, b) => a.tags.length - b.tags.length)
      .forEach((l) => {
        const ks = Object.keys(tag).filter((k) => l.tags.includes(k.split('|')[1]));
        let ex = ks.reduce((s, k) => s + tag[k], 0) - num(l.max);
        if (ex > 0) {
          over.push({ name: l.name, max: num(l.max), ex });
          ks.reverse().forEach((k) => {
            const d = Math.min(ex, tag[k]);
            tag[k] -= d;
            ex -= d;
          });
        }
      });
    const groups = c.groups.map((g) => {
      const got = Object.keys(tag)
          .filter((k) => k.split('|')[0] === g.id)
          .reduce((s, k) => s + tag[k], 0),
        need = num(g.need);
      return { g, got, use: g.cap && need ? Math.min(got, need) : got, need };
    });
    if (c.groups.length) none = list.filter((t) => !ids.has(t.group)).reduce((s, t) => s + num(t.units), 0);
    return { raw, none, over, groups, use: c.groups.length ? groups.reduce((s, x) => s + x.use, 0) : raw };
  }
  function crGpa() {
    const L = crData()
        .takes.map((t) => [gradeOf(t), num(t.units)])
        .filter((x) => x[0] && x[0].gp !== '' && x[0].gp != null),
      u = L.reduce((s, x) => s + x[1], 0);
    return u ? L.reduce((s, x) => s + num(x[0].gp) * x[1], 0) / u : null;
  }
  // 時間割にあって、単位の一覧にまだない科目
  function crFromTt() {
    const c = crData(),
      out = [],
      seen = new Set(c.takes.map((t) => t.term + '|' + nmN(t.name))),
      S = { ...(state.ttSets || {}), [ttKey()]: state.timetable };
    TERMS.forEach((k) =>
      Object.values(S[k] || {}).forEach((x) => {
        if (!x || !x.name) return;
        const id = k + '|' + nmN(x.name);
        if (seen.has(id)) return;
        seen.add(id);
        out.push(newTake(x.name, k));
      })
    );
    return out;
  }
  function newTake(name, term) {
    const f = findCourse(name);
    return {
      id: '',
      name: name || '',
      term: term || ttKey(),
      units: f ? f.x.u : 2,
      group: f ? f.g.id : '',
      tag: f ? f.x.s || '' : '',
      grade: '',
      easy: false,
      memo: '',
    };
  }
  let crF = 'all';
  const pc = (a, b) => (b ? Math.min(100, Math.round((a / b) * 100)) : 0);
  function renderCredits() {
    const c = crData(),
      T = c.takes,
      P = T.filter((t) => takeSt(t) === 'pass'),
      N = T.filter((t) => ['now', 'wait'].includes(takeSt(t))),
      a = crCalc(P),
      b = crCalc(P.concat(N)),
      tot = num(c.total),
      gp = crGpa(),
      left = Math.max(0, tot - a.use),
      nw = crFromTt(),
      cur = ttKey();
    const kinds = ['必修', '選択必修', '選択']
      .filter((k) => c.groups.some((g) => g.kind === k))
      .map((k) => {
        const f = (r) => r.groups.filter((x) => x.g.kind === k).reduce((s, x) => s + x.use, 0);
        return [k, f(a), a.groups.filter((x) => x.g.kind === k).reduce((s, x) => s + x.need, 0), f(b)];
      });
    const bar = (x, y, n) =>
        `<div class="cr-b"><i style="width:${pc(y, n)}%"></i><b style="width:${pc(x, n)}%"></b></div>`,
      mile = c.miles && c.miles[cur],
      done = tot && a.use >= tot && a.groups.every((x) => x.got >= x.need);
    const passN = new Set(),
      nowN = new Set(),
      failN = new Set();
    T.forEach((t) => {
      const f = findCourse(t.name),
        k = f ? f.g.id + nmN(f.x.n) : '';
      if (!k) return;
      const s = takeSt(t);
      (s === 'pass' ? passN : s === 'fail' ? failN : nowN).add(k);
    });
    const chip = (g, x) => {
      const k = g.id + nmN(x.n),
        s = passN.has(k) ? ['ok', '✓'] : nowN.has(k) ? ['now', '▶'] : failN.has(k) ? ['ng', '✕'] : ['', ''];
      return `<span class="cr-c ${s[0]}">${s[1]} ${esc(x.n)}${!s[0] && x.t ? `<small>${x.t}学期</small>` : ''}</span>`;
    };
    const card = (r, i) => {
      const { g } = r,
        r2 = b.groups[i],
        ok = r.got >= r.need,
        cs = g.courses || [],
        miss = g.req ? cs.filter((x) => !passN.has(g.id + nmN(x.n))) : [];
      const names = T.filter((t) => t.group === g.id);
      return `<div class="cr-g ${ok ? 'done' : ''}"><button type="button" class="cr-gh" data-c="grp" data-id="${g.id}"><span>${g.kind ? `<em class="k${['必修', '選択必修'].indexOf(g.kind)}">${esc(g.kind)}</em>` : ''}<b>${esc(g.name)}</b></span><span class="cr-n"><b>${r.use}</b>/${r.need || '—'}</span></button>${bar(r.use, r2.use, r.need)}
        <div class="cr-s">${ok ? '<b class="ok">✓ 達成</b>' : `<b class="ng">あと${r.need - r.got}単位</b>`}${r2.use > r.use ? `<span>履修中が取れたら ${r2.use}単位</span>` : ''}${r.got > r.use ? `<span>${r.got - r.use}単位は数に入りません</span>` : ''}</div>
        ${g.req && miss.length ? `<div class="cr-m">${cs.map((x) => chip(g, x)).join('')}</div>` : !g.req && names.length ? `<div class="cr-m">${names.map((t) => `<span class="cr-c ${ST[takeSt(t)][1] === 'pl' ? '' : ST[takeSt(t)][1]}">${{ pass: '✓', fail: '✕', now: '▶', wait: '▶', plan: '' }[takeSt(t)]} ${esc(t.name)}</span>`).join('')}</div>` : ''}
        ${
          !g.req && cs.length && !ok
            ? `<details class="cr-d"><summary>選べる科目を見る</summary><div class="cr-m">${cs
                .filter((x) => x.s !== '他学科' && !passN.has(g.id + nmN(x.n)) && !nowN.has(g.id + nmN(x.n)))
                .map((x) => chip(g, x))
                .join('')}</div></details>`
            : ''
        }</div>`;
    };
    const F = [
        ['all', 'すべて'],
        ['pass', '取得'],
        ['fail', '落単'],
        ['now', '履修中'],
        ['easy', '楽単'],
      ],
      cnt = (k) => (k === 'all' ? T.length : T.filter((t) => hitF(t, k)).length),
      hitF = (t, k) =>
        k === 'all' ||
        (k === 'easy' ? t.easy : k === 'now' ? ['now', 'wait', 'plan'].includes(takeSt(t)) : takeSt(t) === k);
    const ls = T.filter((t) => hitF(t, crF)),
      terms = [...TERMS]
        .reverse()
        .concat('other')
        .filter((k) => ls.some((t) => (TERMS.includes(t.term) ? t.term : 'other') === k));
    const warn = [];
    if (b.none) warn.push(`区分が決まっていない科目が${b.none}単位あり、卒業の計算に入っていません。`);
    b.over.forEach((o) => warn.push(`「${o.name}」は${o.max}単位までなので、${o.ex}単位は数に入りません。`));
    const fr = c.groups
      .filter((g) => g.req)
      .flatMap((g) =>
        (g.courses || []).filter((x) => {
          const k = g.id + nmN(x.n);
          return failN.has(k) && !passN.has(k) && !nowN.has(k);
        })
      );
    if (fr.length) warn.push(`再履修が必要な必修：${fr.map((x) => x.n).join('、')}`);
    gid('creditsArea').innerHTML =
      `<div class="card cr-top"><div class="row"><b>${esc(c.title || '卒業までの単位')}</b><button class="btn btn-secondary btn-sm" data-c="set">⚙ 設定</button></div>
      <div class="cr-big"><div><b>${a.use}</b><span>/ ${tot}単位</span></div><div class="cr-pc">${pc(a.use, tot)}<small>%</small></div></div>${bar(a.use, b.use, tot)}
      <div class="cr-s">${done ? '<b class="ok">🎓 卒業に必要な単位がそろいました</b>' : `<b>卒業まで あと${left}単位</b>`}${b.use > a.use ? `<span>履修中が全部取れたら ${b.use}単位（${pc(b.use, tot)}%）</span>` : ''}</div>
      <div class="cr-3"><div><small>取得した単位</small><b>${a.raw}</b></div><div><small>履修中</small><b>${N.reduce((s, t) => s + num(t.units), 0)}</b></div><div><small>落とした単位</small><b>${T.filter((t) => takeSt(t) === 'fail').reduce((s, t) => s + num(t.units), 0)}</b></div>${c.gpa ? `<div><small>GPA</small><b>${gp == null ? '—' : gp.toFixed(2)}</b></div>` : ''}</div>
      ${mile && !done ? `<div class="cr-ml">🗓 4年で卒業するには、${termName(cur)}の終わりまでに<b>${mile}単位以上</b>が目安です（今 ${a.use}単位${a.use >= mile ? '・クリア' : `・あと${mile - a.use}`}）</div>` : ''}</div>
      ${!c.set && !T.length && !c.groups.length ? `<div class="card"><b>はじめに</b><p class="te-p" style="margin:6px 0 10px">卒業に必要な単位数を入れてください。「必修」「選択」などの内わけも、自分の大学に合わせて作れます。</p><button class="btn btn-primary btn-block" data-c="set">卒業要件を設定する</button></div>` : ''}
      ${nw.length ? `<button class="cr-im" data-c="imp"><div>🎓 時間割に、まだ入れていない科目が<b>${nw.length}件</b>あります</div><span>取り込む ›</span></button>` : ''}
      ${warn.length ? `<div class="sm-warn" style="margin:0 0 12px">${warn.map((x) => '⚠️ ' + esc(x)).join('<br>')}</div>` : ''}
      ${kinds.length ? `<div class="card"><div class="card-title"><span>必修・選択の合計</span></div>${kinds.map((k) => `<div class="cr-k"><div class="row"><span>${k[0]}</span><span><b>${k[1]}</b> / ${k[2]}単位</span></div>${bar(k[1], k[3], k[2])}</div>`).join('')}</div>` : ''}
      ${c.groups.length ? `<div class="card"><div class="card-title"><span>何が足りない？</span></div><div class="cr-lg"><span class="cr-c ok">✓ 取得</span><span class="cr-c now">▶ 履修中</span><span class="cr-c ng">✕ 落単</span><span class="cr-c">まだ</span></div>${a.groups.map(card).join('')}</div>` : ''}
      <div class="card"><div class="card-title"><span>科目の一覧</span><button class="btn btn-primary btn-sm" data-c="add">＋ 科目</button></div><div class="jv-chips cr-f">${F.map((f) => `<button data-c="flt" data-k="${f[0]}" class="${crF === f[0] ? 'on' : ''}">${f[1]} ${cnt(f[0])}</button>`).join('')}</div>
      ${
        terms
          .map((k) => {
            const L = ls.filter((t) => (TERMS.includes(t.term) ? t.term : 'other') === k),
              all = T.filter((t) => t.term === k).reduce((s, t) => s + num(t.units), 0);
            return `<div class="cr-t"><b>${termL(k)}</b><span>${all ? `登録 ${all}${num(c.termMax) ? ` / ${c.termMax}` : ''}単位` : ''}${num(c.termMax) && all > num(c.termMax) ? ' <i class="ng">上限こえ</i>' : ''}</span></div>${L.map(
              (t) => {
                const s = takeSt(t),
                  g = gradeOf(t),
                  gr = c.groups.find((x) => x.id === t.group);
                return `<button class="cr-r" data-c="edit" data-id="${t.id}"><span><b>${esc(t.name)}${t.easy ? '<em>楽単</em>' : ''}</b><small>${num(t.units)}単位・${gr ? esc(gr.name) + (gr.kind ? `（${esc(gr.kind)}）` : '') : c.groups.length ? '<i class="ng">区分なし</i>' : ''}${t.tag ? '・' + esc(t.tag) : ''}</small></span><span class="cr-gr ${ST[s][1]}">${g ? esc(g.label) : ST[s][0]}${g ? `<small>${ST[s][0]}</small>` : ''}</span></button>`;
              }
            ).join('')}`;
          })
          .join('') || '<div class="empty-state">科目がありません</div>'
      }</div>
      <p class="te-p">計算は目安です。卒業できるかどうかは、大学の成績通知表と履修の手引で必ず確認してください。</p>`;
    gid('creditsArea').onclick = (e) => {
      const x = e.target.closest('[data-c]');
      if (!x) return;
      const k = x.dataset.c,
        id = x.dataset.id;
      if (k === 'set') openCrSet();
      else if (k === 'add') openTake(newTake('', cur));
      else if (k === 'edit') openTake(T.find((t) => t.id === id));
      else if (k === 'flt') {
        crF = x.dataset.k;
        renderCredits();
      } else if (k === 'imp') openCrImport();
      else if (k === 'grp') openCrGroup(c.groups.find((g) => g.id === id));
    };
  }
  // 科目1つの編集（成績・単位・区分）
  function openTake(src, back) {
    const c = crData(),
      t = { ...src };
    let man = !!src.id;
    const end = (m) => {
      saveState();
      closeModal();
      if (back) back();
      else renderCurrentPage();
      toast(m);
    };
    const tags = [...new Set(c.limits.flatMap((l) => l.tags))];
    const draw = () => {
      gid('tkRoot').innerHTML =
        `<label class="te-f"><span>科目名</span><input class="form-control" id="tkN" list="tkL" value="${esc(t.name)}" placeholder="例：統計学入門" autocomplete="off"></label><datalist id="tkL">${[...new Set(c.groups.flatMap((g) => (g.courses || []).map((x) => x.n)))].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      <div class="te-h">成績</div><div class="tk-g">${[{ id: '', label: 'まだ', alt: '', pass: null }]
        .concat(c.grades)
        .map(
          (g) =>
            `<button type="button" data-g="${g.id}" class="${(t.grade || '') === g.id ? 'on' : ''} ${g.pass === false ? 'f' : ''}"><b>${esc(g.label)}</b><small>${esc(g.alt || (g.pass === null ? '履修中' : g.pass ? '合格' : '不合格'))}</small></button>`
        )
        .join('')}</div>
      <div class="te-2"><label class="te-f"><span>単位数</span><input type="number" inputmode="decimal" step="0.5" class="form-control" id="tkU" value="${t.units}"></label><label class="te-f"><span>取った学期</span><select class="form-control" id="tkT">${TERMS.map((k) => `<option value="${k}" ${k === t.term ? 'selected' : ''}>${termL(k)}</option>`).join('')}<option value="other" ${TERMS.includes(t.term) ? '' : 'selected'}>認定・その他</option></select></label></div>
      ${c.groups.length ? `<label class="te-f"><span>区分</span><select class="form-control" id="tkG"><option value="">決めていない</option>${c.groups.map((g) => `<option value="${g.id}" ${g.id === t.group ? 'selected' : ''}>${g.kind ? `［${esc(g.kind)}］` : ''}${esc(g.name)}</option>`).join('')}</select></label>` : ''}${tags.length ? `<label class="te-f"><span>上限のある種類（あてはまるときだけ）</span><select class="form-control" id="tkA"><option value="">なし</option>${tags.map((x) => `<option ${x === t.tag ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>` : ''}
      <label class="vo"><span>楽単だった<small style="display:block;color:var(--text-sub);font-weight:400">あとで見分けられるように印を付けます</small></span><span class="jv-sw"><input type="checkbox" id="tkE" ${t.easy ? 'checked' : ''}><span></span></span></label><label class="te-f" style="margin-top:8px"><span>メモ（任意）</span><input class="form-control" id="tkM" value="${esc(t.memo || '')}" placeholder="例：レポートのみ・持ち込み可"></label>
      <button class="btn btn-primary btn-block" data-k="save">保存する</button>${src.id ? '<button class="btn btn-danger btn-block" data-k="del" style="margin-top:8px">この科目を消す</button>' : ''}`;
    };
    openModal(src.id ? '科目を編集' : '科目を追加', '<div id="tkRoot"></div>');
    draw();
    const R = gid('tkRoot');
    const read = () => {
      t.name = gid('tkN').value.trim();
      t.units = num(gid('tkU').value);
      t.term = gid('tkT').value;
      if (gid('tkG')) t.group = gid('tkG').value;
      if (gid('tkA')) t.tag = gid('tkA').value;
      t.easy = gid('tkE').checked;
      t.memo = gid('tkM').value.trim();
    };
    R.onchange = (e) => {
      read();
      if (e.target.id === 'tkN' && !man) {
        const f = findCourse(t.name);
        if (f) {
          t.units = f.x.u;
          t.group = f.g.id;
          t.tag = f.x.s || '';
          gid('tkU').value = t.units;
          if (gid('tkG')) gid('tkG').value = t.group;
          if (gid('tkA')) gid('tkA').value = t.tag;
        }
      } else if (['tkU', 'tkG', 'tkA'].includes(e.target.id)) man = true;
    };
    R.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      read();
      if (b.dataset.g != null) {
        t.grade = b.dataset.g;
        const y = modalBody.scrollTop;
        draw();
        modalBody.scrollTop = y;
      } else if (b.dataset.k === 'del') {
        if (!b.dataset.ok) {
          b.dataset.ok = 1;
          b.textContent = 'もう一度押すと消えます';
          return;
        }
        c.takes = c.takes.filter((x) => x.id !== src.id);
        end('科目を消しました');
      } else if (b.dataset.k === 'save') {
        if (!t.name) {
          toast('科目名を入れてください');
          return;
        }
        if (src.id)
          Object.assign(
            c.takes.find((x) => x.id === src.id),
            t
          );
        else {
          t.id = uid();
          c.takes.push(t);
        }
        end('科目を保存しました');
      }
    };
  }
  function openCrImport() {
    const c = crData(),
      L = crFromTt();
    L.forEach((x) => {
      x.on = true;
    });
    openModal(
      '時間割から取り込む',
      `<div id="ciRoot"><p class="te-p" style="margin:0 0 10px">単位数と区分を確認してください。成績は、あとから科目を押して入れられます。</p>${L.map((t, i) => `<div class="tp-row" data-i="${i}"><div class="tp-rh"><label><input type="checkbox" data-k="on" checked> <b>${esc(t.name)}</b></label><span>${termL(t.term)}</span></div><div class="te-2 ci"><label class="te-f"><span>単位</span><input type="number" inputmode="decimal" step="0.5" class="form-control" data-k="units" value="${t.units}"></label>${c.groups.length ? `<label class="te-f"><span>区分${t.group ? '' : '（選んでください）'}</span><select class="form-control" data-k="group"><option value="">決めていない</option>${c.groups.map((g) => `<option value="${g.id}" ${g.id === t.group ? 'selected' : ''}>${g.kind ? `［${esc(g.kind)}］` : ''}${esc(g.name)}</option>`).join('')}</select></label>` : ''}</div></div>`).join('')}<div class="sm-bar"><div class="sm-btns"><button class="btn btn-primary" id="ciGo">チェックした科目を入れる</button></div></div></div>`
    );
    gid('ciRoot').onchange = (e) => {
      const k = e.target.dataset.k,
        r = e.target.closest('[data-i]');
      if (!k || !r) return;
      const t = L[Number(r.dataset.i)];
      t[k] = k === 'on' ? e.target.checked : k === 'units' ? num(e.target.value) : e.target.value;
      if (k === 'group') {
        const f = findCourse(t.name);
        if (!f || f.g.id !== t.group) t.tag = '';
      }
    };
    gid('ciGo').onclick = () => {
      const a = L.filter((t) => t.on);
      if (!a.length) {
        toast('科目を選んでください');
        return;
      }
      a.forEach((t) => {
        delete t.on;
        t.id = uid();
        c.takes.push(t);
      });
      saveState();
      closeModal();
      renderCurrentPage();
      toast(`${a.length}科目を入れました`);
    };
  }
  // 卒業要件・成績の設定
  function openCrSet() {
    const c = crData(),
      kinds = ['必修', '選択必修', '選択', ''];
    const sum = () => c.groups.reduce((s, g) => s + num(g.need), 0);
    const sumT = (n) =>
      `内わけの合計 ${n}単位${n === num(c.total) ? '（卒業単位と同じ）' : `（卒業単位は${num(c.total)}）`}`;
    const draw = () => {
      const n = sum();
      gid('csRoot').innerHTML =
        `<label class="te-f"><span>名前（大学・学科など）</span><input class="form-control" data-f="title" value="${esc(c.title || '')}" placeholder="例：◯◯大学 △△学科"></label><div class="te-2"><label class="te-f"><span>卒業に必要な単位数</span><input type="number" inputmode="numeric" class="form-control" data-f="total" value="${c.total}"></label><label class="te-f"><span>1学期の登録上限（任意）</span><input type="number" inputmode="numeric" class="form-control" data-f="termMax" value="${c.termMax || ''}"></label></div>
      <div class="te-h">必要な単位の内わけ</div><p class="te-p">「必修 40単位」「教養 20単位」のように、足りないものを見たい単位で分けます。押すと編集できます。</p>${c.groups.map((g, i) => `<div class="cs-g"><button data-k="g" data-i="${i}"><b>${g.kind ? `［${esc(g.kind)}］` : ''}${esc(g.name)}</b><small>${num(g.need)}単位${(g.courses || []).length ? `・科目${g.courses.length}件` : ''}</small></button>${i ? `<button data-k="up" data-i="${i}" aria-label="上へ">↑</button>` : ''}</div>`).join('')}${c.groups.length ? `<div class="cs-t ${n === num(c.total) ? 'ok' : ''}">${sumT(n)}</div>` : ''}<button class="btn btn-secondary btn-sm" data-k="ga">＋ 区分を追加</button>${c.groups.length ? '' : ' <button class="btn btn-secondary btn-sm" data-k="gt">必修・選択必修・選択で作る</button>'}
      <details class="te-rec"><summary>成績の付け方（${c.grades.map((g) => esc(g.label)).join('・')}）</summary><p class="te-p">大学に近いものを選んでから、名前や合否を直せます。</p><div class="jv-chips">${Object.keys(
        GRADE_SETS
      )
        .map((k) => `<button data-k="gs" data-v="${k}">${k}</button>`)
        .join(
          ''
        )}</div>${c.grades.map((g, i) => `<div class="cs-r"><label><small>表示</small><input class="form-control" data-g="label" data-i="${i}" value="${esc(g.label)}"></label><label><small>説明</small><input class="form-control" data-g="alt" data-i="${i}" value="${esc(g.alt || '')}"></label><label><small>GPA点</small><input type="number" step="0.1" class="form-control" data-g="gp" data-i="${i}" value="${g.gp ?? ''}"></label><button data-k="ps" data-i="${i}" class="${g.pass ? 'ok' : 'ng'}">${g.pass ? '合格' : '不合格'}</button><button data-k="gx" data-i="${i}" aria-label="${esc(g.label)}を消す">✕</button></div>`).join('')}<button class="btn btn-secondary btn-sm" data-k="gn">＋ 成績を追加</button><label class="vo"><span>GPAを表示する</span><span class="jv-sw"><input type="checkbox" data-k2="gpa" ${c.gpa ? 'checked' : ''}><span></span></span></label><p class="te-p" style="margin:0">GPA点が空の成績は、GPAの計算に入りません。</p></details>
      <details class="te-rec"><summary>上限のルール（任意・${c.limits.length}件）</summary><p class="te-p">「他学部の科目は12単位まで」のような決まりです。科目の「上限のある種類」と、ここの種類の名前が同じものを数えます。</p>${c.limits.map((l, i) => `<div class="tm-b"><div class="jr"><label><small>ルールの名前</small><input class="form-control" data-l="name" data-i="${i}" value="${esc(l.name)}"></label><button data-k="lx" data-i="${i}" aria-label="このルールを消す">✕</button></div><div class="te-2 w"><label class="te-f"><span>種類（複数なら「、」で区切る）</span><input class="form-control" data-l="tags" data-i="${i}" value="${esc(l.tags.join('、'))}"></label><label class="te-f"><span>何単位まで</span><input type="number" inputmode="numeric" class="form-control" data-l="max" data-i="${i}" value="${l.max}"></label></div></div>`).join('')}<button class="btn btn-secondary btn-sm" data-k="ln">＋ ルールを追加</button></details>
      <details class="te-rec"><summary>設定ファイル</summary><p class="te-p">卒業要件をファイルから読み込んだり、同じ学科の人に渡したりできます。書き出すファイルに、自分の成績や科目は入りません。</p><label class="btn btn-secondary btn-block tp-pick">📂 設定ファイルを読み込む<input type="file" id="csFile"></label><button class="btn btn-secondary btn-block" data-k="ex" style="margin-top:8px">この設定を書き出す</button></details>
      <div class="sm-bar"><div class="sm-btns"><button class="btn btn-primary" data-k="ok">できた</button></div></div>`;
    };
    openModal('卒業要件・成績の設定', '<div id="csRoot"></div>');
    draw();
    const R = gid('csRoot'),
      keep = (f) => {
        const y = modalBody.scrollTop,
          o = [...R.querySelectorAll('details')].map((d) => d.open);
        f();
        draw();
        [...R.querySelectorAll('details')].forEach((d, i) => {
          d.open = o[i];
        });
        modalBody.scrollTop = y;
        saveState();
      };
    R.oninput = (e) => {
      const d = e.target.dataset,
        v = e.target.value,
        i = Number(d.i);
      if (d.f) c[d.f] = d.f === 'title' ? v : v === '' ? '' : num(v);
      else if (d.g) c.grades[i][d.g] = d.g === 'gp' ? (v === '' ? '' : num(v)) : v;
      else if (d.l)
        c.limits[i][d.l] =
          d.l === 'tags'
            ? v
                .split(/[、,]/)
                .map((x) => x.trim())
                .filter(Boolean)
            : d.l === 'max'
              ? num(v)
              : v;
      else if (d.k2) c.gpa = e.target.checked;
      else return;
      c.set = true;
      saveState();
      const q = R.querySelector('.cs-t');
      if (q) {
        q.textContent = sumT(sum());
        q.classList.toggle('ok', sum() === num(c.total));
      }
    };
    R.onchange = (e) => {
      if (e.target.id === 'csFile' && e.target.files[0]) crFileIn(e.target.files[0]);
    };
    R.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const k = b.dataset.k,
        i = Number(b.dataset.i);
      if (k === 'ok') {
        c.set = true;
        saveState();
        closeModal();
        renderCurrentPage();
      } else if (k === 'g') openCrGroup(c.groups[i], openCrSet);
      else if (k === 'ga') openCrGroup(null, openCrSet);
      else if (k === 'up') keep(() => c.groups.splice(i - 1, 0, c.groups.splice(i, 1)[0]));
      else if (k === 'gt')
        keep(() => {
          kinds.slice(0, 3).forEach((n) =>
            c.groups.push({
              id: uid(),
              name: n + '科目',
              kind: n,
              need: 0,
              cap: false,
              req: false,
              courses: [],
            })
          );
        });
      else if (k === 'gs')
        keep(() => {
          const used = new Set(c.takes.map((t) => t.grade).filter(Boolean)),
            n = clone(GRADE_SETS[b.dataset.v]);
          c.grades.forEach((g) => {
            if (used.has(g.id) && !n.some((x) => x.id === g.id)) {
              const at = n.findIndex((x) => !x.pass);
              if (g.pass) n.splice(at < 0 ? n.length : at, 0, g);
              else n.push(g);
            }
          });
          c.grades = n;
        });
      else if (k === 'ps')
        keep(() => {
          c.grades[i].pass = !c.grades[i].pass;
        });
      else if (k === 'gn')
        keep(() => c.grades.push({ id: uid(), label: '新しい成績', alt: '', pass: true, gp: '' }));
      else if (k === 'gx') {
        if (c.takes.some((t) => t.grade === c.grades[i].id)) {
          toast('この成績を使っている科目があるので消せません');
          return;
        }
        if (c.grades.length < 2) return;
        keep(() => c.grades.splice(i, 1));
      } else if (k === 'ln') keep(() => c.limits.push({ name: '', tags: [], max: 0 }));
      else if (k === 'lx') keep(() => c.limits.splice(i, 1));
      else if (k === 'ex') crFileOut();
    };
  }
  function openCrGroup(g, back) {
    const c = crData(),
      x = g || { name: '', kind: '', need: '', cap: false, req: false, courses: [] },
      ret = () => {
        saveState();
        if (back) back();
        else {
          closeModal();
          renderCurrentPage();
        }
      };
    const line = (y) => y.n + (num(y.u) === 2 ? '' : '／' + y.u);
    openModal(
      g ? '区分を編集' : '区分を追加',
      `<label class="te-f"><span>区分の名前</span><input class="form-control" id="cgN" value="${esc(x.name)}" placeholder="例：専門必修、教養、語学"></label><div class="te-2"><label class="te-f"><span>種類</span><select class="form-control" id="cgK">${['', '必修', '選択必修', '選択'].map((k) => `<option value="${k}" ${k === x.kind ? 'selected' : ''}>${k || 'なし'}</option>`).join('')}</select></label><label class="te-f"><span>必要な単位数</span><input type="number" inputmode="numeric" class="form-control" id="cgU" value="${x.need}"></label></div>
      <label class="vo"><span>必要数をこえた分は数えない<small style="display:block;color:var(--text-sub);font-weight:400">多く取っても、卒業の単位に入らない区分のとき</small></span><span class="jv-sw"><input type="checkbox" id="cgC" ${x.cap ? 'checked' : ''}><span></span></span></label><label class="vo"><span>下の科目は全部必要<small style="display:block;color:var(--text-sub);font-weight:400">取っていない科目が「まだ」と表示されます</small></span><span class="jv-sw"><input type="checkbox" id="cgR" ${x.req ? 'checked' : ''}><span></span></span></label>
      <label class="te-f" style="margin-top:8px"><span>この区分の科目（任意・1行に1つ）</span><textarea class="form-control" id="cgL" rows="8" placeholder="統計学入門&#10;英語a／1">${esc((x.courses || []).map(line).join('\n'))}</textarea></label><p class="te-p" style="margin:0 0 10px">2単位でないものは「英語a／1」のように単位を書きます。書いておくと、科目を入れたときに区分が自動で決まります。</p>
      <button class="btn btn-primary btn-block" id="cgS">保存する</button>${g ? '<button class="btn btn-danger btn-block" id="cgX" style="margin-top:8px">この区分を消す</button>' : ''}`
    );
    gid('cgS').onclick = () => {
      const n = gid('cgN').value.trim();
      if (!n) {
        toast('区分の名前を入れてください');
        return;
      }
      const old = {};
      (x.courses || []).forEach((y) => {
        old[y.n] = y;
      });
      Object.assign(x, {
        name: n,
        kind: gid('cgK').value,
        need: num(gid('cgU').value),
        cap: gid('cgC').checked,
        req: gid('cgR').checked,
        courses: gid('cgL')
          .value.split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .map((l) => {
            const m = /^(.*?)[／\/]\s*([\d.]+)\s*(?:単位)?$/.exec(l),
              nm = (m ? m[1] : l).trim();
            return { ...(old[nm] || {}), n: nm, u: m ? num(m[2]) : 2 };
          }),
      });
      if (!g) {
        x.id = uid();
        c.groups.push(x);
      }
      c.set = true;
      crClassify();
      ret();
    };
    if (g)
      gid('cgX').onclick = (e) => {
        const b = e.currentTarget;
        if (!b.dataset.ok) {
          b.dataset.ok = 1;
          b.textContent = 'もう一度押すと消えます（科目の記録は残ります）';
          return;
        }
        c.groups = c.groups.filter((y) => y !== g);
        ret();
      };
  }
  // 区分が決まっていない科目を、名前から自動で振り分ける
  function crClassify() {
    const c = crData(),
      ids = new Set(c.groups.map((g) => g.id));
    c.takes.forEach((t) => {
      if (ids.has(t.group)) return;
      const f = findCourse(t.name);
      t.group = f ? f.g.id : '';
      if (f) t.tag = f.x.s || '';
    });
  }
  function crFileOut() {
    const c = clone(crData());
    delete c.takes;
    const f = new File(
      [
        JSON.stringify({
          type: 'mykale-credits',
          v: 1,
          name: c.title || '卒業要件',
          credits: c,
          ...(state.catalog ? { catalog: state.catalog } : {}),
        }),
      ],
      `マイカレ_卒業要件_${(c.title || '設定').replace(/[\\/:*?"<>|\s]+/g, '_')}.json`,
      { type: 'application/json' }
    );
    vwSave([f]);
  }
  async function crFileIn(file) {
    let d;
    try {
      d = JSON.parse(await file.text());
      if (d.type !== 'mykale-credits' || !Array.isArray(d.credits.groups)) throw 0;
    } catch (e) {
      toast('卒業要件の設定ファイルではないようです');
      return;
    }
    const lk = (Array.isArray(d.links) ? d.links : [])
      .filter((l) => l && l.title && /^https?:\/\//i.test(l.url))
      .map((l) => ({ title: String(l.title), url: String(l.url) }));
    const n = d.credits,
      has = crData().groups.length;
    openModal(
      'この設定を読み込みますか？',
      `<div class="sm-day" style="margin:0 0 12px;line-height:1.8"><b>${esc(d.name || '')}</b><br>卒業に必要な単位：${num(n.total)}単位<br>${n.groups.map((g) => `${g.kind ? `［${esc(g.kind)}］` : ''}${esc(g.name)} ${num(g.need)}単位`).join('<br>')}${d.source ? `<br><small>もとの資料：${esc(d.source)}</small>` : ''}</div>
      ${d.vac || d.breaks ? '<label class="tp-flip"><input type="checkbox" id="cfV" checked> 長期休暇と休業日も入れる</label>' : ''}${
        d.periodTimes
          ? `<label class="tp-flip"><input type="checkbox" id="cfP" checked> 授業時間も合わせる（${Object.entries(
              d.periodTimes
            )
              .slice(0, 3)
              .map(([k, v]) => `${k}限 ${esc(v)}`)
              .join('、')}…）</label>`
          : ''
      }
      ${d.catalog ? `<label class="tp-flip"><input type="checkbox" id="cfC" checked> 授業の一覧（講師・教室）も入れる：${esc(d.catalog.title || '')}</label>` : ''}
      ${lk.length ? `<label class="tp-flip"><input type="checkbox" id="cfL" checked> 大学のリンク集も入れる（${lk.length}件・同じリンクは重ねません）</label>` : ''}
      <p class="te-p" style="margin:8px 0 12px">${has ? '今の卒業要件は置きかわります。' : ''}入れてある科目と成績は残ります。</p><button class="btn btn-primary btn-block" id="cfGo">読み込む</button><button class="btn btn-secondary btn-block" id="cfNo" style="margin-top:8px">やめる</button>`
    );
    gid('cfNo').onclick = closeModal;
    gid('cfGo').onclick = () => {
      const c = crData(),
        s = state.settings,
        tk = c.takes,
        old = c.grades,
        gs = Array.isArray(n.grades) && n.grades.length ? clone(n.grades) : old;
      tk.forEach((t) => {
        const o = old.find((g) => g.id === t.grade);
        if (o && !gs.some((g) => g.id === o.id)) gs.push(o);
      });
      if (gid('cfV') && gid('cfV').checked) {
        s.vac = { ...(s.vac || {}), ...clone(d.vac || {}) };
        s.breaks = (s.breaks || [])
          .filter((b) => !(d.breaks || []).some((x) => x.name === b.name && x.from === b.from))
          .concat(clone(d.breaks || []));
      }
      if (gid('cfP') && gid('cfP').checked)
        s.periodTimes = { ...DEFAULT_PERIOD_TIMES, ...(s.periodTimes || {}), ...d.periodTimes };
      if (gid('cfC') && gid('cfC').checked)
        state.catalog = {
          title: String(d.catalog.title || ''),
          courses: (d.catalog.courses || []).filter((x) => x && x.n && /^[1-6]_[1-6]$/.test(x.d)),
          rooms: d.catalog.rooms || [],
        };
      if (gid('cfL') && gid('cfL').checked)
        lk.forEach((l) => {
          if (!state.links.some((x) => x.url === l.url)) state.links.push({ id: uid(), ...l });
        });
      state.credits = {
        ...clone(n),
        grades: gs,
        limits: Array.isArray(n.limits) ? clone(n.limits) : [],
        takes: tk,
        set: true,
      };
      crClassify();
      saveState();
      closeModal();
      navigateTo('credits');
      window.scrollTo(0, 0);
      toast('卒業要件を読み込みました');
    };
  }
  function vwCredits() {
    const c = crData(),
      T = c.takes,
      a = crCalc(T.filter((t) => takeSt(t) === 'pass')),
      gp = crGpa(),
      P = paper('単位の取得状況', c.title || '');
    P.box(P.L, P.y, P.W, 74, '#f3f4f6', null, 12);
    P.t(`${a.use} / ${num(c.total)}単位`, P.L + 18, P.y + 37, { size: 28, bold: true });
    P.t(
      `${pc(a.use, num(c.total))}%${c.gpa && gp != null ? `　GPA ${gp.toFixed(2)}` : ''}`,
      P.R - 18,
      P.y + 37,
      { size: 24, bold: true, align: 'right' }
    );
    P.y += 92;
    if (a.groups.length) {
      P.head('必要な単位');
      a.groups.forEach((r) => {
        P.need(44);
        P.t(`${r.g.kind ? `［${r.g.kind}］` : ''}${r.g.name}`, P.L, P.y + 12, {
          size: 16,
          bold: true,
          max: 430,
        });
        P.t(`${r.use} / ${r.need}　${r.got >= r.need ? '達成' : `あと${r.need - r.got}`}`, P.R, P.y + 12, {
          size: 16,
          bold: true,
          align: 'right',
          color: r.got >= r.need ? '#15803d' : '#b91c1c',
        });
        P.box(P.L, P.y + 26, P.W, 8, '#e5e7eb', null, 4);
        if (r.use)
          P.box(
            P.L,
            P.y + 26,
            Math.max(6, P.W * Math.min(1, r.use / (r.need || r.use))),
            8,
            '#2563eb',
            null,
            4
          );
        P.y += 44;
      });
    }
    TERMS.concat('other').forEach((k) => {
      const L = T.filter((t) => (TERMS.includes(t.term) ? t.term : 'other') === k);
      if (!L.length) return;
      P.head(termL(k));
      L.forEach((t) => {
        P.need(32);
        P.line(P.y);
        const g = gradeOf(t),
          s = takeSt(t),
          gr = c.groups.find((x) => x.id === t.group);
        P.t(t.name + (t.easy ? '（楽単）' : ''), P.L + 4, P.y + 16, { size: 16, max: 320 });
        P.t(gr ? gr.name : '', P.L + 340, P.y + 16, { size: 14, color: '#4b5563', max: 210 });
        P.t(`${num(t.units)}単位`, P.R - 90, P.y + 16, { size: 15, align: 'right' });
        P.t(g ? g.label : ST[s][0], P.R - 4, P.y + 16, {
          size: 16,
          bold: true,
          align: 'right',
          color: s === 'fail' ? '#b91c1c' : s === 'pass' ? '#15803d' : '#4b5563',
        });
        P.y += 32;
      });
    });
    if (!T.length) P.empty('科目がまだありません');
    return P.done();
  }
  gid('ttCreditBtn').addEventListener('click', () => navigateTo('credits'));

  // ===== 長期休暇・大事な予定のカウントダウン =====
  const dayDiff = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000),
    addD = (ds, n) => {
      const d = new Date(ds + 'T00:00:00');
      d.setDate(d.getDate() + n);
      return fmtDate(d);
    };
  // 「あと何日」の種類。自分で追加・編集・削除できる（settings.cdKinds）。予定には絵文字(cd)と種類(cdk)を持たせる
  const CD_DEF = [
    ['exam', '📝', '試験'],
    ['report', '📄', 'レポート提出'],
    ['event', '🎉', '催し'],
    ['trip', '✈️', '旅行'],
    ['anniv', '🎂', '記念日'],
    ['work', '💼', '面接・仕事'],
    ['other', '⭐', 'その他'],
  ].map(([id, i, n]) => ({ id, i, n }));
  const CD_EMO =
    '📝 📄 📚 ✏️ 💻 🎤 🎓 🏫 🎉 🎂 🎁 🎄 🎆 🎬 🎵 🎮 ✈️ 🚄 🚗 🏖️ ⛺ 🏃 ⚽ 🏆 💼 💰 💳 🏠 🏥 💊 🦷 💇 🍽️ ☕ 🐾 ❤️ ⭐ 🔥 ⏰ 📌'.split(
      ' '
    );
  const cdKinds = () =>
    Array.isArray(state.settings.cdKinds) && state.settings.cdKinds.length ? state.settings.cdKinds : CD_DEF;
  const cdOwn = () => {
    state.events.forEach((e) => {
      if (e.cd && !e.cdk) {
        const k = cdKindOf(e);
        if (k) e.cdk = k.id;
      }
    });
    if (!Array.isArray(state.settings.cdKinds) || !state.settings.cdKinds.length)
      state.settings.cdKinds = clone(CD_DEF);
    return state.settings.cdKinds;
  };
  const cdKindOf = (ev) =>
    ev && ev.cd ? cdKinds().find((k) => k.id === ev.cdk) || cdKinds().find((k) => k.i === ev.cd) : null;
  const oneEmo = (v) => {
    v = String(v || '').trim();
    if (!v) return '';
    try {
      return [...new Intl.Segmenter('ja', { granularity: 'grapheme' }).segment(v)][0].segment;
    } catch (e) {
      return Array.from(v).slice(0, 2).join('');
    }
  };
  // カレンダーのマスに付ける休みの帯。前後のつながりを見て、始まりと行の頭にだけ名前を出す
  function vacBand(ds, dow) {
    const at = (d) => {
      const v = vacOn(d);
      if (v) return { k: v.icon, n: `${v.icon}${v.name}`, c: { '🌸': 'sp', '🌻': 'su', '⛄': 'wi' }[v.icon] };
      const b = (state.settings.breaks || []).find((x) => x.from && x.to && x.from <= d && d <= x.to);
      return b ? { k: b.name, n: b.name || '休み', c: 'ot' } : null;
    };
    const v = at(ds);
    if (!v) return null;
    const p = at(addD(ds, -1)),
      n = at(addD(ds, 1)),
      st = !p || p.k !== v.k,
      en = !n || n.k !== v.k;
    return {
      cls: 'vac-' + v.c,
      html: `<div class="vb ${st ? 'st' : ''} ${en ? 'en' : ''}">${st || dow === 0 ? esc(v.n) : '&nbsp;'}</div>`,
    };
  }
  // 今の休み、または60日以内に始まる次の休み
  function vacNow(td) {
    const v = vacOn(td);
    if (v) {
      let a = td;
      for (let i = 0; i < 130 && (vacOn(addD(a, -1)) || {}).name === v.name; i++) a = addD(a, -1);
      const left = dayDiff(td, v.to),
        all = dayDiff(a, v.to) + 1;
      return { ...v, on: true, left, all, done: all - left - 1 };
    }
    for (let i = 1; i <= 60; i++) {
      const x = vacOn(addD(td, i));
      if (x) return { ...x, on: false, wait: i, from: addD(td, i), all: dayDiff(addD(td, i), x.to) + 1 };
    }
    return null;
  }
  const mdw = (ds) =>
    `${Number(ds.slice(5, 7))}/${Number(ds.slice(8))}（${DOWN[new Date(ds + 'T00:00:00').getDay()]}）`;
  function vacCard(full) {
    const v = vacNow(todayStr());
    if (!v || !isShown('vac') || (!full && !v.on && v.wait > 14)) return '';
    const c = { '🌸': 'sp', '🌻': 'su', '⛄': 'wi' }[v.icon];
    return `<button type="button" class="vc vac-${c}" data-cd="vac"><span class="vc-i">${v.icon}</span><span class="vc-m"><b>${v.name}${v.on ? '　長期休暇中' : ''}</b><small>${v.on ? `${mdw(v.to)}まで・${v.all}日のうち${v.done + 1}日目` : `${mdw(v.from)}〜${mdw(v.to)}・${v.all}日間`}</small>${v.on ? `<span class="vc-b"><i style="width:${Math.round(((v.done + 1) / v.all) * 100)}%"></i></span>` : ''}</span><span class="vc-n">${v.on ? (v.left ? `<small>残り</small><b>${v.left}</b><small>日</small>` : '<b class="t">最終日</b>') : `<small>始まるまで</small><b>${v.wait}</b><small>日</small>`}</span></button>`;
  }
  const cdList = () => {
    const t = todayStr();
    return state.events
      .filter((e) => e.cd && !e.done && e.date >= t)
      .sort((a, b) => (a.date + (a.startTime || '')).localeCompare(b.date + (b.startTime || '')));
  };
  function cdStrip() {
    if (!isShown('count')) return '';
    const t = todayStr(),
      L = cdList();
    return L.length
      ? `<div class="cd-s">${L.map((e) => {
          const n = dayDiff(t, e.date);
          return `<button type="button" class="cd ${n === 0 ? 'd0' : n <= 7 ? 'd7' : ''}" data-cd="${e.id}"><span class="cd-t">${esc(e.cd)} ${esc(e.title)}</span><span class="cd-n">${n ? `<small>あと</small><b>${n}</b><small>日</small>` : '<b class="t">今日！</b>'}</span><small class="cd-d">${mdw(e.date)}${e.startTime ? ' ' + e.startTime : ''}</small></button>`;
        }).join('')}</div>`
      : '';
  }
  function cdClick(e) {
    const b = e.target.closest('[data-cd]');
    if (!b) return false;
    const k = b.dataset.cd;
    if (k === 'vac') openTerms();
    else openEventModal(k);
    return true;
  }
  gid('calCount').addEventListener('click', cdClick);
  const cdField = (v) =>
    `<div class="cd-f"><label class="vo"><span>「あと何日」を表示する<small style="display:block;color:var(--text-sub);font-weight:400">試験や催しなど、大事な予定に。カレンダーの一番上に大きく出ます</small></span><span class="jv-sw"><input type="checkbox" id="evCd" ${v ? 'checked' : ''}><span></span></span></label><div id="evCdI" style="${v ? '' : 'display:none'}"></div></div>`;
  function bindCd(ev) {
    const box = gid('evCdI'),
      k0 = cdKindOf(ev);
    let edit = false,
      emo = null,
      cur = k0 ? k0.id : ev && ev.cd ? '' : cdKinds()[0].id;
    const draw = () => {
      const K = cdKinds();
      if (cur && !K.some((k) => k.id === cur)) cur = ev && ev.cd && !cdKindOf(ev) ? '' : K[0].id;
      const lost = ev && ev.cd && !cdKindOf(ev);
      box.innerHTML = !edit
        ? `<div class="jv-chips">${lost ? `<button type="button" data-ci="${esc(ev.cd)}" data-ck="" class="${cur === '' ? 'on' : ''}">${esc(ev.cd)} 今の種類</button>` : ''}${K.map((k) => `<button type="button" data-ci="${esc(k.i)}" data-ck="${k.id}" class="${cur === k.id ? 'on' : ''}">${esc(k.i)} ${esc(k.n)}</button>`).join('')}<button type="button" class="ck-e" data-cke="open">✏️ 種類を編集</button></div>`
        : `<div class="ck"><div class="ck-h"><b>種類を編集</b><button type="button" data-cke="close">完了</button></div>${K.map((k, i) => `<div class="ck-r"><button type="button" class="ck-i" data-cke="emo" data-i="${i}" aria-label="${esc(k.n)}の絵文字を変える">${esc(k.i)}</button><input type="text" class="form-control" data-ckn="${i}" value="${esc(k.n)}" maxlength="14" aria-label="種類の名前"><button type="button" class="ck-m" data-cke="up" data-i="${i}" ${i ? '' : 'disabled'} aria-label="上へ">▲</button><button type="button" class="ck-m" data-cke="del" data-i="${i}" ${K.length > 1 ? '' : 'disabled'} aria-label="${esc(k.n)}を削除">✕</button></div>${emo === i ? `<div class="ck-p">${CD_EMO.map((e) => `<button type="button" data-cke="set" data-v="${e}" class="${e === k.i ? 'on' : ''}">${e}</button>`).join('')}<input type="text" class="form-control" id="ckOwn" placeholder="ほかの絵文字をキーボードで入力"></div>` : ''}`).join('')}<div class="ck-b"><button type="button" class="btn btn-secondary" data-cke="add">＋ 種類を追加</button><button type="button" class="ck-x" data-cke="reset">最初の状態にもどす</button></div></div>`;
    };
    const setEmo = (k, v) => {
      k.i = v;
      state.events.forEach((e) => {
        if (e.cd && e.cdk === k.id) e.cd = v;
      });
      emo = null;
      saveState();
      draw();
    };
    gid('evCd').onchange = (e) => {
      box.style.display = e.target.checked ? '' : 'none';
      if (e.target.checked && gid('evCategory').value === 'バイト' && !gid('evJobId').value)
        gid('evCategory').value = 'その他';
    };
    // 名前は入力のたびに保存。空のままなら元の名前を残す
    box.oninput = (e) => {
      const i = e.target.dataset.ckn;
      if (i == null) return;
      const v = e.target.value.trim();
      if (v) {
        cdOwn()[i].n = v;
        saveState();
      }
    };
    box.onchange = (e) => {
      if (e.target.id === 'ckOwn') {
        const v = oneEmo(e.target.value);
        if (v) setEmo(cdOwn()[emo], v);
      } else if (e.target.dataset.ckn != null && !e.target.value.trim())
        e.target.value = cdKinds()[e.target.dataset.ckn].n;
    };
    box.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const a = b.dataset.cke,
        i = Number(b.dataset.i);
      if (!a) {
        cur = b.dataset.ck;
        draw();
        return;
      }
      if (a === 'open') edit = true;
      else if (a === 'close') {
        edit = false;
        emo = null;
      } else if (a === 'emo') emo = emo === i ? null : i;
      else if (a === 'set') {
        setEmo(cdOwn()[emo], b.dataset.v);
        return;
      } else if (a === 'up') {
        const K = cdOwn();
        K.splice(i - 1, 0, K.splice(i, 1)[0]);
        emo = null;
        saveState();
      } else if (a === 'del') {
        const K = cdOwn(),
          k = K[i],
          n = state.events.filter((x) => x.cd && cdKindOf(x) === k).length;
        if (
          !confirm(
            `「${k.n}」を削除しますか？${n ? `\nこの種類の予定${n}件は消えず、絵文字もそのまま残ります。` : ''}`
          )
        )
          return;
        K.splice(i, 1);
        emo = null;
        saveState();
      } else if (a === 'reset') {
        if (
          !confirm(
            '種類を最初の状態にもどしますか？\n自分で追加した種類は一覧から消えます。予定は消えません。'
          )
        )
          return;
        delete state.settings.cdKinds;
        emo = null;
        saveState();
      } else if (a === 'add') {
        const K = cdOwn(),
          k = { id: uid(), i: '📌', n: '新しい種類' };
        K.push(k);
        cur = k.id;
        emo = null;
        saveState();
        draw();
        const f = box.querySelector(`[data-ckn="${K.length - 1}"]`);
        f.focus();
        f.select();
        return;
      }
      draw();
    };
    draw();
    box.cdVal = () => {
      const k = cdKinds().find((x) => x.id === cur);
      return k ? { cd: k.i, cdk: k.id } : { cd: (ev && ev.cd) || cdKinds()[0].i, cdk: '' };
    };
  }
  const readCd = () => (gid('evCd').checked ? gid('evCdI').cdVal() : null);

  // ===== 授業の一覧から選ぶ（設定ファイルを読み込んだ人だけに出る） =====
  const cat = () =>
    state.catalog && Array.isArray(state.catalog.courses) && state.catalog.courses.length
      ? state.catalog
      : null;
  const KN = { 1: '月', 2: '火', 3: '水', 4: '木', 5: '金', 6: '土' },
    slotN = (d) => KN[d[0]] + d.slice(2) + '限',
    catKey = (c) => nmN(c.n) + '|' + nmN(c.t);
  // ===== 時間割の共有 =====
  // リンクの # の後ろに時間割を詰める。# 以降はサーバーに送られないので、どこにも保存されない。
  // 入れるのは授業名・教室・講師・色だけ。出欠・メモ・ToDoは入れない。
  const b64u = (bytes) => {
    let s = '';
    bytes.forEach((b) => (s += String.fromCharCode(b)));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  const unb64u = (s) =>
    Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  async function packShare(obj) {
    const raw = new TextEncoder().encode(JSON.stringify(obj));
    if (typeof CompressionStream === 'function') {
      const z = await new Response(
        new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))
      ).arrayBuffer();
      return 'z' + b64u(new Uint8Array(z));
    }
    return 'j' + b64u(raw);
  }
  async function unpackShare(s) {
    const kind = s[0],
      bytes = unb64u(s.slice(1));
    let raw = bytes;
    if (kind === 'z') {
      if (typeof DecompressionStream !== 'function') throw new Error('old');
      raw = new Uint8Array(
        await new Response(
          new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
        ).arrayBuffer()
      );
    } else if (kind !== 'j') throw new Error('bad');
    return JSON.parse(new TextDecoder().decode(raw));
  }
  // 受け取ったデータは信用しない：形と長さを確かめて、使える分だけ取り出す
  function cleanShare(d) {
    const str = (v, n) => String(v == null ? '' : v).slice(0, n);
    if (!d || d.v !== 1 || !Array.isArray(d.c)) return null;
    const c = d.c
      .filter((x) => Array.isArray(x) && /^[1-6]_[1-9]$/.test(x[0]) && str(x[1], 60).trim())
      .slice(0, 60)
      .map((x) => ({
        k: x[0],
        name: str(x[1], 60).trim(),
        room: str(x[2], 40),
        teacher: str(x[3], 40),
        color: /^#[0-9a-f]{6}$/i.test(x[4]) ? x[4] : '#3b82f6',
      }));
    if (!c.length) return null;
    return {
      y: [1, 2, 3, 4].includes(Number(d.y)) ? Number(d.y) : state.settings.ttYear,
      t: d.t === 'spring' ? 'spring' : 'autumn',
      from: str(d.f, 20),
      c,
    };
  }
  function openShareTT() {
    const T = state.timetable,
      keys = Object.keys(T)
        .filter((k) => T[k] && T[k].name)
        .sort((a, b) => a.slice(2) - b.slice(2) || a[0] - b[0]);
    if (!keys.length) {
      toast('まだ時間割に授業がありません');
      return;
    }
    openModal(
      '友だちと時間割を共有',
      `<p class="te-p" style="margin:0 0 10px"><b>${termName(ttKey())}</b>の${keys.length}コマを送ります。受け取った人は、自分のマイカレに取り込めます。</p>
      <label class="tp-flip"><input type="checkbox" id="shRoom" checked> 教室・講師名も入れる</label>
      <div class="form-group" style="margin-top:10px"><label class="form-label" for="shFrom">自分の名前（任意・相手に表示）</label><input type="text" id="shFrom" class="form-control" maxlength="20" placeholder="例：たろう"></div>
      <p class="te-p" style="margin:0 0 12px">出欠・メモ・ToDoは入りません。リンクを知っている人なら誰でも開けるので、送る相手に気をつけてください。</p>
      <button type="button" class="btn btn-primary btn-block" id="shLink">🔗 リンクを送る</button>
      <button type="button" class="btn btn-secondary btn-block" id="shImg" style="margin-top:8px">🖼️ 画像で送る</button>`
    );
    gid('shLink').onclick = async () => {
      const withRoom = gid('shRoom').checked,
        data = {
          v: 1,
          y: state.settings.ttYear,
          t: state.settings.ttTerm,
          f: gid('shFrom').value.trim(),
          c: keys.map((k) => [
            k,
            T[k].name,
            withRoom ? T[k].room || '' : '',
            withRoom ? T[k].teacher || '' : '',
            T[k].color || '',
          ]),
        };
      let url;
      try {
        url = location.origin + location.pathname + '#tt=' + (await packShare(data));
      } catch (e) {
        toast('リンクを作れませんでした');
        return;
      }
      const text = `マイカレの時間割（${termName(ttKey())}）です。開くと自分のマイカレに取り込めます。`;
      if (navigator.share) {
        try {
          await navigator.share({ title: 'マイカレの時間割', text, url });
          return;
        } catch (e) {
          if (e.name === 'AbortError') return;
        }
      }
      try {
        await navigator.clipboard.writeText(url);
        toast('リンクをコピーしました。LINEなどに貼り付けて送ってください');
      } catch (e) {
        prompt('このリンクをコピーして送ってください', url);
      }
    };
    gid('shImg').onclick = () => {
      closeModal();
      openView();
    };
  }
  gid('ttShareBtn').addEventListener('click', openShareTT);
  // マイカレを開いたまま、共有リンクを押したとき
  window.addEventListener('hashchange', () => checkShareLink());
  // 開いたときに、共有リンクで来ていたら取り込みの画面を出す。出したら true
  function checkShareLink() {
    const m = /^#tt=([A-Za-z0-9_-]+)$/.exec(location.hash);
    if (!m) return false;
    history.replaceState(null, '', location.pathname + location.search);
    unpackShare(m[1])
      .then((d) => {
        const sh = cleanShare(d);
        if (!sh) throw new Error('bad');
        openImportTT(sh);
      })
      .catch((e) => {
        alert(
          e.message === 'old'
            ? 'このiPhoneでは時間割のリンクを開けませんでした。iOSを新しくするか、相手に画像で送ってもらってください。'
            : '時間割のリンクが読み取れませんでした。リンクが途中で切れていないか確かめてください。'
        );
        if (FIRST_RUN) openSetup(true);
      });
    return true;
  }
  function openImportTT(sh) {
    let y = sh.y,
      t = sh.t,
      mode = 'empty';
    const pick = new Set(sh.c.map((x) => x.k)),
      setOf = () => (`${y}-${t}` === ttKey() ? state.timetable : state.ttSets[`${y}-${t}`] || {});
    const draw = () => {
      const cur = setOf();
      gid('imRoot').innerHTML =
        `<p class="te-p" style="margin:0 0 10px">${sh.from ? `<b>${esc(sh.from)}</b>さんから` : ''}${sh.c.length}コマの時間割が届きました。取り込む授業を選んでください。</p>` +
        `<div class="form-row"><div class="form-group"><label class="form-label" for="imY">入れる学年</label><select id="imY" class="form-control">${[1, 2, 3, 4].map((v) => `<option value="${v}" ${v === y ? 'selected' : ''}>${v}年</option>`).join('')}</select></div><div class="form-group"><label class="form-label" for="imT">学期</label><select id="imT" class="form-control"><option value="spring" ${t === 'spring' ? 'selected' : ''}>春学期</option><option value="autumn" ${t === 'autumn' ? 'selected' : ''}>秋学期</option></select></div></div>` +
        `<div class="im-l">${sh.c
          .map((x) => {
            const o = cur[x.k] && cur[x.k].name;
            return `<label class="im-r ${o && mode === 'empty' ? 'dis' : ''}"><input type="checkbox" data-ik="${x.k}" ${pick.has(x.k) && !(o && mode === 'empty') ? 'checked' : ''} ${o && mode === 'empty' ? 'disabled' : ''}><i style="background:${x.color}"></i><span><b>${slotN(x.k)}　${esc(x.name)}</b><small>${esc([x.room, x.teacher].filter(Boolean).join('・'))}${o ? `<em>今：${esc(o)}${mode === 'empty' ? '（このまま）' : '（入れかえ）'}</em>` : ''}</small></span></label>`;
          })
          .join('')}</div>` +
        (sh.c.some((x) => cur[x.k] && cur[x.k].name)
          ? `<label class="tp-flip"><input type="checkbox" id="imOver" ${mode === 'over' ? 'checked' : ''}> すでに授業が入っているコマも入れかえる</label>`
          : '') +
        `<p class="te-p" style="margin:8px 0 12px">出欠やメモは、自分の分が0から始まります。</p><button type="button" class="btn btn-primary btn-block" id="imGo">取り込む</button><button type="button" class="st-back" id="imNo">取り込まない</button>`;
    };
    openModal('時間割が届きました', '<div id="imRoot"></div>');
    draw();
    const R = gid('imRoot'),
      done = () => {
        closeModal();
        if (FIRST_RUN && !state.settings.userType) openSetup(true);
      };
    R.onchange = (e) => {
      const el = e.target;
      if (el.id === 'imY') y = Number(el.value);
      else if (el.id === 'imT') t = el.value;
      else if (el.id === 'imOver') mode = el.checked ? 'over' : 'empty';
      else if (el.dataset.ik) {
        if (el.checked) pick.add(el.dataset.ik);
        else pick.delete(el.dataset.ik);
        return;
      }
      draw();
    };
    R.onclick = (e) => {
      if (e.target.id === 'imNo') return done();
      if (e.target.id !== 'imGo') return;
      const k = `${y}-${t}`,
        S = k === ttKey() ? state.timetable : state.ttSets[k] || (state.ttSets[k] = {});
      let n = 0;
      sh.c.forEach((x) => {
        if (!pick.has(x.k) || (mode === 'empty' && S[x.k] && S[x.k].name)) return;
        S[x.k] = {
          name: x.name,
          room: x.room,
          teacher: x.teacher,
          color: x.color,
          maxAbsences: 5,
          attendance: {},
          todos: [],
          memos: [],
        };
        n++;
      });
      if (!n) {
        toast('取り込む授業が選ばれていません');
        return;
      }
      state.ttSets[ttKey()] = state.timetable;
      state.settings.ttYear = y;
      state.settings.ttTerm = t;
      state.timetable = state.ttSets[ttKey()] || (state.ttSets[ttKey()] = {});
      saveState();
      done();
      navigateTo('timetable');
      toast(`${n}コマを取り込みました`);
    };
  }

  // 同じ授業（組ちがい・コードちがい）は1つにまとめる
  function catFind(term, slot, q) {
    const m = new Map(),
      w = String(q || '')
        .split(/[\s　]+/)
        .map(nmN)
        .filter(Boolean);
    cat().courses.forEach((c) => {
      if (c.s !== term || (slot && c.d !== slot)) return;
      if (w.length && !w.every((x) => (nmN(c.n) + nmN(c.t) + (c.c || '')).includes(x))) return;
      const k = c.d + catKey(c),
        o = m.get(k);
      if (o) {
        if (c.g) o.gs.push(c.g);
        if (!c.k) o.k = '';
        if (!o.c && c.c) o.c = c.c;
      } else m.set(k, { ...c, k: c.k || '', gs: c.g ? [c.g] : [] });
    });
    const yr = state.settings.ttYear,
      rank = (c) =>
        (c.y > yr ? 100 : 0) +
        (c.k === '他学科' ? 20 : c.k === '再履修' ? 30 : c.k === '演習' ? 10 : 0) +
        (c.gs.length && !c.gs.some((g) => g.startsWith(yr + '年')) ? 5 : 0);
    return [...m.values()].sort(
      (a, b) => rank(a) - rank(b) || a.d.localeCompare(b.d) || a.n.localeCompare(b.n, 'ja')
    );
  }
  const usedRooms = () => {
    const n = {};
    Object.values({ ...(state.ttSets || {}), [ttKey()]: state.timetable }).forEach((s) =>
      Object.values(s || {}).forEach((c) => {
        if (c && c.room) n[c.room] = (n[c.room] || 0) + 1;
      })
    );
    return Object.keys(n)
      .sort((a, b) => n[b] - n[a])
      .slice(0, 12);
  };
  function catBox(key) {
    return !cat()
      ? ''
      : `<div class="ct"><div class="ct-h"><b>📚 ${slotN(key)}の授業から選ぶ</b><label><input type="checkbox" id="ctAll"> 全曜日</label></div><input type="search" id="ctQ" class="form-control" placeholder="授業名・先生・時間割コードで探す" aria-label="授業を探す"><div id="ctL" class="ct-l"></div></div>`;
  }
  const roomBox = () => {
    const u = usedRooms(),
      c = cat(),
      bs = c && c.rooms ? c.rooms : [];
    return !u.length && !bs.length
      ? ''
      : `<div class="rm" id="rmBox"><div class="jv-chips">${u.length ? '<button type="button" data-rb="u" class="on">よく使う</button>' : ''}${bs.map((b, i) => `<button type="button" data-rb="${i}" class="${!u.length && !i ? 'on' : ''}">${esc(b.b)}</button>`).join('')}</div><div id="rmL" class="rm-l"></div></div>`;
  };
  function bindCat(key) {
    const term = state.settings.ttTerm,
      R = gid('rmBox');
    if (R) {
      const show = (k) => {
        const l = k === 'u' ? usedRooms() : cat().rooms[Number(k)].r;
        let fl = '';
        gid('rmL').innerHTML = l
          .map((r) => {
            const m = /-(\d)\d\d$/.exec(r),
              f = k !== 'u' && m && m[1] !== fl ? ((fl = m[1]), `<em>${m[1]}階</em>`) : '';
            return (
              f +
              `<button type="button" data-rm="${esc(r)}" class="${gid('clsRoom').value === r ? 'on' : ''}">${esc(r)}</button>`
            );
          })
          .join('');
      };
      let cur = usedRooms().length ? 'u' : '0';
      show(cur);
      R.onclick = (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.rb) {
          cur = b.dataset.rb;
          R.querySelectorAll('[data-rb]').forEach((x) => x.classList.toggle('on', x === b));
        } else gid('clsRoom').value = b.dataset.rm;
        show(cur);
      };
    }
    if (!cat()) return;
    let L = [];
    const draw = () => {
      const all = gid('ctAll').checked,
        q = gid('ctQ').value;
      L = all && !q.trim() ? [] : catFind(term, all ? '' : key, q);
      const yr = state.settings.ttYear;
      gid('ctL').innerHTML =
        L.slice(0, 60)
          .map(
            (c, i) =>
              `<button type="button" data-ct="${i}" class="${c.y > yr ? 'lo' : ''}"><b>${esc(c.n)}</b><small>${all ? `<i>${slotN(c.d)}</i>` : ''}${esc(c.t)}${c.k ? `・${c.k}` : ''}${
                c.gs.length
                  ? `・${esc(
                      c.gs
                        .map((g) => g.replace(/^\d年 /, ''))
                        .slice(0, 5)
                        .join(' ')
                    )}${c.gs.length > 5 ? 'ほか' : ''}`
                  : ''
              }${c.y > yr ? `・${c.y}年から` : ''}</small></button>`
          )
          .join('') +
          (L.length > 60
            ? `<p class="te-p" style="margin:6px 0">ほか${L.length - 60}件。言葉を足してしぼってください。</p>`
            : '') ||
        `<p class="te-p" style="margin:6px 0">${all && !q.trim() ? '授業名や先生の名前を入れてください。' : '見つかりません。下に直接入力できます。'}</p>`;
    };
    draw();
    gid('ctQ').oninput = draw;
    gid('ctAll').onchange = draw;
    gid('ctL').onclick = (e) => {
      const b = e.target.closest('[data-ct]');
      if (!b) return;
      const c = L[Number(b.dataset.ct)];
      if (c.d !== key) {
        openEditClassModal(c.d, c);
        toast(`${slotN(c.d)}の授業なので、そのコマに登録します`);
        return;
      }
      gid('clsName').value = c.n;
      gid('clsTeacher').value = c.t;
      gid('clsCode').value = c.c || '';
      gid('ctL')
        .querySelectorAll('button')
        .forEach((x) => x.classList.toggle('on', x === b));
    };
  }
  // クラス指定の科目を、組を選んでまとめて入れる
  function openClassSet() {
    const yr = state.settings.ttYear,
      term = state.settings.ttTerm,
      gs = [
        ...new Set(
          cat()
            .courses.filter((c) => c.g && c.g.startsWith(yr + '年'))
            .map((c) => c.g)
        ),
      ];
    let g = '';
    const draw = () => {
      const L = cat().courses.filter((c) => c.g === g && c.s === term);
      gid('gsRoot').innerHTML =
        `<p class="te-p" style="margin:0 0 10px"><b>${termName(ttKey())}</b>の時間割に、クラス指定の科目を入れます。教室はあとから各コマで選んでください。</p>${gs.length ? `<div class="gs-b">${gs.map((x) => `<button data-g="${esc(x)}" class="${x === g ? 'on' : ''}">${esc(x.replace(/^\d年 /, ''))}</button>`).join('')}</div>` : `<div class="empty-state">${yr}年のクラス指定の科目はありません</div>`}${L.map(
          (c) => {
            const o = state.timetable[c.d];
            return `<div class="gs-r"><b>${slotN(c.d)}</b><span>${esc(c.n)}<small>${esc(c.t)}${o && o.name && nmN(o.name) !== nmN(c.n) ? `　<i class="ng">今の「${esc(o.name)}」は残します</i>` : ''}</small></span></div>`;
          }
        ).join(
          ''
        )}${L.length ? '<div class="sm-bar"><div class="sm-btns"><button class="btn btn-primary" data-go>時間割に入れる</button></div></div>' : ''}`;
    };
    openModal('クラス指定の科目', '<div id="gsRoot"></div>');
    draw();
    gid('gsRoot').onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.g) {
        g = b.dataset.g;
        draw();
        return;
      }
      let n = 0,
        sk = 0;
      const pal = COLORS.map((c) => c.hex);
      cat()
        .courses.filter((c) => c.g === g && c.s === term)
        .forEach((c, i) => {
          const o = state.timetable[c.d];
          if (o && o.name && nmN(o.name) !== nmN(c.n)) {
            sk++;
            return;
          }
          if (o && o.name) {
            o.teacher = c.t;
          } else
            state.timetable[c.d] = {
              name: c.n,
              teacher: c.t,
              room: '',
              color: pal[i % pal.length],
              maxAbsences: 5,
              attendance: {},
              todos: [],
              memos: [],
            };
          n++;
        });
      saveState();
      closeModal();
      renderTimetable();
      toast(`${n}コマを入れました${sk ? `（${sk}コマは今の授業を残しました）` : ''}`);
    };
  }
  gid('ttClassBtn').addEventListener('click', openClassSet);
  // 講師名が空のコマに、一覧から講師名を入れる（候補が1人に決まるときだけ先に選んでおく）
  function teaMissing() {
    return Object.keys(state.timetable)
      .filter((k) => {
        const c = state.timetable[k];
        return c && c.name && !c.teacher;
      })
      .sort()
      .map((k) => {
        const nm = nmN(state.timetable[k].name),
          all = catFind(state.settings.ttTerm, k, ''),
          ex = all.filter((c) => nmN(c.n) === nm),
          L = ex.length
            ? ex
            : nm.length < 3
              ? []
              : all.filter((c) => nmN(c.n).startsWith(nm) || nm.startsWith(nmN(c.n)));
        const m = new Map();
        L.forEach((c) => {
          const o = m.get(c.t);
          if (o) o.gs = o.gs.concat(c.gs);
          else m.set(c.t, { t: c.t, c: c.c || '', n: c.n, gs: c.gs });
        });
        return { k, L: [...m.values()], sure: ex.length > 0 && m.size === 1 };
      });
  }
  function openTeachers() {
    const M = teaMissing(),
      pick = {};
    M.forEach((x) => {
      if (x.sure) pick[x.k] = 0;
    });
    const draw = () => {
      const n = Object.keys(pick).length;
      gid('teRoot').innerHTML =
        `<p class="te-p" style="margin:0 0 10px"><b>${termName(ttKey())}</b>で講師名が空のコマです。候補が何人かいるときは、自分の先生を押してください。</p>${M.map(
          (x, i) =>
            `<div class="tn-r"><b>${slotN(x.k)}</b><div><span>${esc(state.timetable[x.k].name)}</span>${
              x.L.length
                ? `<div class="tn-l">${x.L.map(
                    (c, j) =>
                      `<button type="button" data-ti="${i}" data-tj="${j}" class="${pick[x.k] === j ? 'on' : ''}">${esc(c.t)}${
                        c.gs.length
                          ? `<small>${esc(
                              [...new Set(c.gs)]
                                .map((g) => g.replace(/^\d年 /, ''))
                                .slice(0, 6)
                                .join(' ')
                            )}</small>`
                          : ''
                      }</button>`
                  ).join('')}</div>`
                : `<button type="button" class="tn-e" data-te="${x.k}">一覧に見つかりません。自分で入力 ›</button>`
            }</div></div>`
        ).join(
          ''
        )}<div class="sm-bar"><div class="sm-btns"><button class="btn btn-primary" data-go ${n ? '' : 'disabled'}>${n}コマに入れる</button></div></div>`;
    };
    openModal('講師名を入れる', '<div id="teRoot"></div>');
    draw();
    gid('teRoot').onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.te) {
        openEditClassModal(b.dataset.te);
        return;
      }
      if (b.dataset.ti) {
        const k = M[b.dataset.ti].k,
          j = Number(b.dataset.tj);
        if (pick[k] === j) delete pick[k];
        else pick[k] = j;
        draw();
        return;
      }
      let n = 0;
      M.forEach((x) => {
        if (pick[x.k] == null) return;
        const c = x.L[pick[x.k]],
          o = state.timetable[x.k];
        o.teacher = c.t;
        if (!o.code && c.c && nmN(c.n) === nmN(o.name)) o.code = c.c;
        n++;
      });
      saveState();
      closeModal();
      renderTimetable();
      toast(`${n}コマに講師名を入れました`);
    };
  }
  gid('ttTeaBtn').addEventListener('click', openTeachers);

  // ===== カレンダーで日付を押したときの画面 =====
  const daySheet = gid('daySheet');
  function openDay() {
    daySheet.classList.add('open');
  }
  function closeDay() {
    daySheet.classList.remove('open');
  }
  daySheet.addEventListener('click', (e) => {
    if (e.target === daySheet || e.target.closest('#dayClose')) closeDay();
    else if (e.target.closest('#dayAdd')) openEventModal(null);
  });

  // ===== 「今日」に出すものの編集 =====
  const HOME_ITEMS = [
    ['trip', '移動（起きる・家を出る時刻）'],
    ['vac', '長期休暇の残り日数'],
    ['count', '大事な予定の「あと何日」'],
    ['quick', '追加・カレンダーなどのボタン'],
    ['punch', '今日のシフト（出勤・退勤の記録）'],
    ['wall', '年収の壁が近いときの注意'],
    ['routine', '毎日やること'],
    ['class', '今日の授業'],
    ['event', '今日の予定'],
    ['tomorrow', '明日の予定'],
    ['task', '期限が近い・過ぎたタスク'],
    ['work', 'バイトの労働時間・収入'],
    ['record', '今月のがんばり・記録'],
  ];
  const homeOrder = () => {
    const d = HOME_ITEMS.map((x) => x[0]),
      s = (state.settings.homeOrder || []).filter((k) => d.includes(k));
    d.forEach((k, i) => {
      if (!s.includes(k)) {
        const p = s.indexOf(d[i - 1]);
        s.splice(p < 0 ? 0 : p + 1, 0, k);
      }
    });
    return s;
  };
  const homeOff = (k) => (state.settings.homeOff || []).includes(k);
  function openHomeEdit() {
    const draw = () => {
      const O = homeOrder();
      gid('heRoot').innerHTML =
        `<p class="te-p" style="margin:0 0 6px">オフにすると「今日」に出なくなります。矢印で並べかえられます。データは消えません。</p>${O.map((k, i) => `<div class="he ${homeOff(k) ? 'off' : ''}"><span class="he-m"><button type="button" data-hu="${i}" ${i ? '' : 'disabled'} aria-label="上へ">▲</button><button type="button" data-hd="${i}" ${i < O.length - 1 ? '' : 'disabled'} aria-label="下へ">▼</button></span><b>${HOME_ITEMS.find((x) => x[0] === k)[1]}</b><label class="jv-sw"><input type="checkbox" data-ho2="${k}" ${homeOff(k) ? '' : 'checked'} aria-label="表示する"><span></span></label></div>`).join('')}<button type="button" class="sm-link" data-hr>最初の状態にもどす</button><div class="sm-bar"><div class="sm-btns"><button type="button" class="btn btn-primary" data-hok>できた</button></div></div>`;
    };
    openModal('「今日」に出すもの', '<div id="heRoot"></div>');
    draw();
    const R = gid('heRoot'),
      keep = (f) => {
        const y = modalBody.scrollTop;
        f();
        saveState();
        draw();
        modalBody.scrollTop = y;
        renderHome();
      };
    R.onchange = (e) => {
      const k = e.target.dataset.ho2;
      if (k)
        keep(() => {
          const s = new Set(state.settings.homeOff || []);
          if (e.target.checked) s.delete(k);
          else s.add(k);
          state.settings.homeOff = [...s];
        });
    };
    R.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset,
        mv = (i, j) =>
          keep(() => {
            const O = homeOrder();
            [O[i], O[j]] = [O[j], O[i]];
            state.settings.homeOrder = O;
          });
      if (d.hu) mv(Number(d.hu), Number(d.hu) - 1);
      else if (d.hd) mv(Number(d.hd), Number(d.hd) + 1);
      else if ('hr' in d)
        keep(() => {
          delete state.settings.homeOrder;
          delete state.settings.homeOff;
        });
      else if ('hok' in d) closeModal();
    };
  }

  // ===== バックアップをファイルで保存・復元 =====
  function backupFile() {
    const json = buildBackupJson(),
      name = `マイカレ_バックアップ_${todayStr()}`,
      ok = () => {
        state.settings.lastBackup = new Date().toISOString();
        saveState();
        updateBackupInfo();
        if (currentPage === 'home') renderHome();
        toast('バックアップを保存しました');
      };
    const f = [
        new File([json], name + '.json', { type: 'application/json' }),
        new File([json], name + '.txt', { type: 'text/plain' }),
      ],
      down = () => {
        const u = URL.createObjectURL(f[0]),
          a = document.createElement('a');
        a.href = u;
        a.download = f[0].name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 60000);
        ok();
      };
    const g =
      matchMedia('(pointer: coarse)').matches &&
      navigator.canShare &&
      f.find((x) => navigator.canShare({ files: [x] }));
    if (g)
      navigator.share({ files: [g] }).then(ok, (e) => {
        if (e.name !== 'AbortError') down();
      });
    else down();
  }
  async function pickBackup(file) {
    let raw = '',
      d;
    try {
      raw = await file.text();
      d = JSON.parse(raw);
      if (!d || typeof d !== 'object' || (!d.settings && !Array.isArray(d.events))) throw 0;
    } catch (e) {
      toast('マイカレのバックアップファイルではないようです');
      return;
    }
    const n = (k) => (Array.isArray(d[k]) ? d[k].length : 0),
      tt = Object.values(d.ttSets || { a: d.timetable || {} }).reduce(
        (s, x) => s + Object.values(x || {}).filter((c) => c && c.name).length,
        0
      );
    openModal(
      'このデータにもどしますか？',
      `<div class="sm-day" style="margin:0 0 12px;line-height:1.8"><b>${esc(file.name)}</b><br>予定・シフト ${n('events')}件<br>時間割 ${tt}コマ<br>勤務先 ${n('jobs')}件<br>準備・買い物 ${n('shopping')}件</div><p class="te-p">今のマイカレの内容は、このファイルの内容に置きかわります。まちがえたときは、設定の「データ移行」から取り消せます。</p><button class="btn btn-primary btn-block" id="bkGo">このデータにもどす</button><button class="btn btn-secondary btn-block" id="bkNo" style="margin-top:8px">やめる</button>`
    );
    gid('bkGo').onclick = () => {
      closeModal();
      if (restoreFrom(raw)) toast('データをもどしました');
    };
    gid('bkNo').onclick = closeModal;
  }
  gid('bkFileBtn').addEventListener('click', backupFile);
  // 機種変更の手順をまとめて見せる
  gid('bkMoveBtn').addEventListener('click', () => {
    openModal(
      '新しいスマホへ移す',
      `<ol class="mv-l">
        <li><b>このスマホで、バックアップを送る</b><span>下のボタンを押して、LINEの自分あて（Keepメモ）、AirDrop、メールなどで新しいスマホに送ります。</span></li>
        <li><b>新しいスマホで、マイカレを開く</b><span>Safariで開いて、共有ボタンから「ホーム画面に追加」します。</span></li>
        <li><b>最初の画面で「前のスマホのデータをもどす」</b><span>送ったファイルを選ぶと、予定・時間割・給料などがそのままもどります。すでに使い始めていたら、設定の「バックアップ」→「ファイルからもどす」からでもできます。</span></li>
      </ol>
      <p class="te-p" style="margin:0 0 12px">パスコードは引き継がれないので、新しいスマホで設定しなおしてください。ファイルには全部のデータが入っているので、ほかの人には送らないでください。</p>
      <button type="button" class="btn btn-primary btn-block" id="mvSend">📤 バックアップを送る</button>`
    );
    gid('mvSend').onclick = backupFile;
  });
  gid('bkFileIn').addEventListener('change', (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) pickBackup(f);
  });

  // ===== 使う人のタイプ・メニュー =====
  const USER_TYPES = {
    univ: ['🎓', '大学生・短大生', 'student1922'],
    voc: ['🛠️', '専門学生', 'student1922'],
    high: ['🎒', '高校生', 'general'],
    grad: ['📚', '大学院生', 'general'],
    work: ['💼', '社会人', 'none'],
    other: ['✨', 'その他', 'general'],
  };
  const MENU_ITEMS = [
    ['routine', '✅ 毎日やること'],
    ['timetable', '🎓 時間割'],
    ['credits', '📘 単位・卒業要件'],
    ['salary', '💴 バイト・給料'],
    ['shopping', '📝 準備・買い物メモ'],
    ['links', '🔗 リンク集'],
    ['commute', '🚃 移動'],
    ['view', '📤 閲覧・保存'],
  ];
  const utype = () => (USER_TYPES[state.settings.userType] ? state.settings.userType : 'univ');
  function menuLabel(id, def) {
    const t = utype();
    if (id === 'timetable') return t === 'univ' ? def : '🎓 時間割';
    if (id === 'salary' && t === 'work') return '💴 シフト・給料';
    if (id === 'commute') {
      const c = cmPage();
      return '🚃 ' + (c ? c.name : '移動・通学');
    }
    return def;
  }
  function setUserType(t, first) {
    const s = state.settings;
    s.userType = t;
    const off = new Set(s.menuOff || []);
    if (t === 'work') off.add('timetable');
    else off.delete('timetable');
    if (t === 'work' || t === 'high') off.add('credits');
    else off.delete('credits');
    s.menuOff = [...off];
    const c = cmPage();
    if (c && ['移動・通学', '移動・通勤', '電車・通学'].includes(c.name))
      c.name = t === 'work' ? '移動・通勤' : '移動・通学';
    if (first) {
      s.wallPreset = USER_TYPES[t][2];
      s.selectedWalls = [...WALL_PRESETS[s.wallPreset]];
    }
    saveState();
  }
  const typeBtns = (cur) =>
    `<div class="ut">${Object.entries(USER_TYPES)
      .map(
        ([k, v]) =>
          `<button type="button" data-ut="${k}" class="${cur === k ? 'on' : ''}"><i>${v[0]}</i>${v[1]}</button>`
      )
      .join('')}</div>`;
  // お試しデータ（初めて開いた人が、中身の入った状態を見られる）。日付は今日を基準に作る
  function demoState() {
    const st = defaultState(),
      t = new Date(),
      ds = (n) => fmtDate(new Date(t.getFullYear(), t.getMonth(), t.getDate() + n)),
      Y = t.getFullYear(),
      ev = (o) => ({ id: uid(), color: '#3b82f6', category: 'その他', ...o });
    Object.assign(st.settings, { userType: 'univ', ttYear: 1, demo: true, menuOff: [] });
    const cls = (name, room, color) => ({
      name,
      room,
      color,
      teacher: '',
      maxAbsences: 5,
      attendance: {},
      todos: [],
      memos: [],
    });
    st.timetable = {
      '1_1': cls('ミクロ経済学', 'A-201', '#f59e0b'),
      '1_3': cls('英語リーディング', 'B-305', '#10b981'),
      '2_2': cls('経営学', 'A-302', '#8b5cf6'),
      '2_4': cls('日本経済論', 'C-101', '#06b6d4'),
      '3_2': cls('簿記', 'B-102', '#f43f5e'),
      '3_3': cls('English', 'E-410', '#ec4899'),
      '4_1': cls('統計学', 'A-105', '#3b82f6'),
      '4_3': cls('ゼミ', 'C-505', '#a855f7'),
      '5_2': cls('マクロ経済学', 'A-201', '#eab308'),
    };
    Object.values(st.timetable).forEach((c, i) => {
      [1, 2, 3].forEach(
        (n) => (c.attendance[n] = { status: n === 2 && i % 4 === 0 ? 'absent' : 'present', date: '' })
      );
    });
    const job = (id, name, color, o) => ({
      id,
      name,
      color,
      hourlyRate: 1100,
      rates: [{ from: '', rate: 1100 }],
      status: 'active',
      transport: 300,
      breakRule: 'legal',
      ...o,
    });
    st.jobs = [
      job(uid(), 'カフェ（お試し）', '#f59e0b', { closingType: 'eom', payTiming: 'next', payDay: 25 }),
      job(uid(), '塾講師（お試し）', '#3b82f6', {
        hourlyRate: 1400,
        rates: [{ from: '', rate: 1400 }],
        closingType: 'custom',
        closingDay: 15,
        payTiming: 'next',
        payDay: 10,
      }),
    ];
    for (let n = -240; n <= 21; n++) {
      const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() + n),
        w = d.getDay();
      if (w === 2 || w === 6)
        st.events.push(
          ev({
            jobId: st.jobs[0].id,
            date: fmtDate(d),
            title: st.jobs[0].name,
            startTime: w === 6 ? '10:00' : '17:00',
            endTime: w === 6 ? '16:00' : '22:00',
            category: 'バイト',
            color: '#f59e0b',
          })
        );
      if (w === 4)
        st.events.push(
          ev({
            jobId: st.jobs[1].id,
            date: fmtDate(d),
            title: st.jobs[1].name,
            startTime: '18:00',
            endTime: '21:00',
            category: 'バイト',
            color: '#3b82f6',
          })
        );
    }
    st.events.push(
      ev({ date: ds(1), title: 'ゼミ発表', startTime: '13:00', endTime: '14:30', category: '勉強' }),
      ev({ date: ds(2), title: 'レポート提出', category: '提出期限' }),
      ev({ date: ds(5), title: '友だちとカラオケ', startTime: '19:00', endTime: '21:00', category: '遊び' }),
      ev({ date: ds(30), title: '期末試験', cd: '📝', cdk: 'exam' }),
      ev({ date: ds(52), title: '旅行', cd: '✈️', cdk: 'trip' })
    );
    st.otherIncomes = [
      { id: uid(), kind: 'otoshi', tx: 'none', date: `${Y}-01-02`, amount: 20000, cost: 0, title: 'お年玉' },
    ];
    st.routines = [
      { id: uid(), name: '水を飲む', icon: '💧', band: 'morning', created: ds(-7) },
      { id: uid(), name: '勉強30分', icon: '📖', band: 'day', created: ds(-7) },
    ];
    st.shopping = [
      { id: uid(), title: 'ノートを買う', date: ds(3), cat: 'buy', done: false },
      { id: uid(), title: '学生証', date: '', cat: 'bag', done: false },
    ];
    return st;
  }

  // 最初の案内でえらぶ機能の説明
  const FEAT_DESC = {
    routine: '水を飲む・薬など、毎日のチェック',
    timetable: '授業・出欠・欠席の上限',
    credits: '取った単位と、卒業までの残り',
    salary: 'シフト・給料・年収の壁',
    shopping: '持ち物や、買う物のメモ',
    links: 'よく開くサイトをまとめる',
    commute: '電車の時刻・起きる時間',
    view: '予定や時間割を、PDFや写真で保存',
  };
  function openSetup(first) {
    let t = state.settings.userType || '',
      step = 1,
      picks = null;
    const defPicks = () => {
      const off = new Set();
      if (t === 'work') off.add('timetable');
      if (t === 'work' || t === 'high') off.add('credits');
      return new Set(MENU_ITEMS.map(([k]) => k).filter((k) => !off.has(k)));
    };
    const draw = () => {
      if (step === 2) {
        gid('stRoot').innerHTML =
          `<p class="te-p" style="margin:0 0 10px">使うものだけ選んでください。選ばなかったものは目次にかくれます。あとから目次の「並べかえ・表示」で出せます。「今日」と「カレンダー・ToDo」はいつも使えます。</p>` +
          `<div class="st-f">${MENU_ITEMS.map(([k, l]) => `<label class="st-r"><input type="checkbox" data-pk="${k}" ${picks.has(k) ? 'checked' : ''}>${icon(k)}<span><b>${esc(noMark(menuLabel(k, l)))}</b><small>${FEAT_DESC[k] || ''}</small></span></label>`).join('')}</div>` +
          `<button class="btn btn-primary btn-block" data-go2 style="margin-top:12px">はじめる</button><button type="button" class="st-back" data-back>← タイプを選びなおす</button>`;
        return;
      }
      gid('stRoot').innerHTML =
        `<p class="te-p" style="margin:0 0 10px">あてはまるものを選ぶと、メニューや年収の壁がそれに合わせて変わります。あとから設定で変えられます。</p>${typeBtns(t)}${t && first ? `<p class="te-p" style="margin:8px 0 0">年収の壁は「${{ student1922: '19〜22歳の学生', general: '19〜22歳以外の扶養内', none: '扶養に入らない人' }[USER_TYPES[t][2]]}」向けにします。年齢などが違うときは、バイトの画面で変えられます。</p>` : ''}<button class="btn btn-primary btn-block" data-go ${t ? '' : 'disabled'} style="margin-top:12px">${first ? '次へ' : '保存する'}</button>${first ? '<button type="button" class="btn btn-secondary btn-block" data-demo style="margin-top:8px">👀 お試しデータで見てみる</button><label class="btn btn-secondary btn-block tp-pick" style="margin-top:8px">📁 前のスマホのデータをもどす<input type="file" id="stFile"></label><p class="te-p" style="margin:6px 0 0;text-align:center">機種変更したときは、前のスマホで保存したバックアップを選びます。</p>' : ''}`;
    };
    openModal(first ? 'マイカレへようこそ' : '使う人のタイプ', '<div id="stRoot"></div>');
    draw();
    const R = gid('stRoot');
    R.onchange = (e) => {
      if (e.target.id === 'stFile' && e.target.files[0]) pickBackup(e.target.files[0]);
      const k = e.target.dataset.pk;
      if (k) {
        if (e.target.checked) picks.add(k);
        else picks.delete(k);
      }
    };
    R.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.ut) {
        t = b.dataset.ut;
        draw();
      } else if ('go' in b.dataset && t) {
        setUserType(t, first);
        if (first) {
          picks = defPicks();
          step = 2;
          draw();
          return;
        }
        closeModal();
        navigateTo('home');
        toast('設定しました');
      } else if ('demo' in b.dataset && first) {
        // 初めて開いたときだけ。データが空なので、上書きしても消えるものはない
        localStorage.setItem(STORAGE_KEY, JSON.stringify(demoState()));
        location.reload();
      } else if ('back' in b.dataset) {
        step = 1;
        draw();
      } else if ('go2' in b.dataset) {
        state.settings.menuOff = MENU_ITEMS.map(([k]) => k).filter((k) => !picks.has(k));
        saveState();
        applyMenu();
        closeModal();
        navigateTo('home');
        toast('準備ができました');
      }
    };
  }
  function drawMenuPanel() {
    const el = gid('menuPanel');
    if (!el) return;
    el.innerHTML =
      typeBtns(state.settings.userType || '') +
      `<div class="te-h">メニューに出すもの</div><p class="te-p">使わないものは隠せます。データは消えません。「今日」はいつも出ます。並べかえは、目次の「並べかえ・表示」からできます。</p>${MENU_ITEMS.map(([k, l]) => `<label class="vo"><span class="vo-i">${icon(k)}${noMark(l)}</span><span class="jv-sw"><input type="checkbox" data-mn="${k}" ${menuOn(k) ? 'checked' : ''}><span></span></span></label>`).join('')}`;
    el.onclick = (e) => {
      const b = e.target.closest('[data-ut]');
      if (b) {
        setUserType(b.dataset.ut, false);
        renderSettings();
        toast(`${USER_TYPES[b.dataset.ut][1]}向けにしました`);
      }
    };
    el.onchange = (e) => {
      const k = e.target.dataset.mn;
      if (!k) return;
      const s = new Set(state.settings.menuOff || []);
      if (e.target.checked) s.delete(k);
      else s.add(k);
      state.settings.menuOff = [...s];
      saveState();
      applyMenu();
    };
  }
  function applyMenu() {
    gid('ttCreditBtn').style.display = menuOn('credits') ? '' : 'none';
    gid('viewBtn').style.visibility = menuOn('view') ? '' : 'hidden'; // 場所は残して、題名をまん中に保つ
    drawTabs();
    const v = gid('tileMenuVal');
    if (v) v.textContent = state.settings.userType ? USER_TYPES[utype()][1] : '未設定';
  }

  // ===== 移動・通学（電車・バス・自転車・車・徒歩） =====
  const MODES = {
    train: {
      i: '🚃',
      n: '電車',
      c: '#2563eb',
      timed: true,
      line: '路線・種別',
      linePh: '例：東武スカイツリーライン 急行',
      from: '乗る駅',
      to: '降りる駅',
      memo: '番線・乗る位置など',
      memoPh: '例：2番線・前から3両目',
    },
    bus: {
      i: '🚌',
      n: 'バス',
      c: '#0f766e',
      timed: true,
      line: '系統・行き先',
      linePh: '例：草01 大学前行き',
      from: '乗る停留所',
      to: '降りる停留所',
      memo: 'のりばなど',
      memoPh: '例：西口3番のりば',
    },
    walk: {
      i: '🚶',
      n: '徒歩',
      c: '#64748b',
      from: 'どこから',
      to: 'どこまで',
      memo: '道順・出口など',
      memoPh: '例：東口を出て右',
    },
    bike: {
      i: '🚲',
      n: '自転車',
      c: '#15803d',
      from: 'どこから',
      to: 'どこまで',
      extra: '停めて歩く時間（分）',
      memo: '駐輪場',
      memoPh: '例：駅前第2駐輪場',
    },
    car: {
      i: '🚗',
      n: '車',
      c: '#b45309',
      from: 'どこから',
      to: 'どこまで',
      extra: '渋滞・駐車の余裕（分）',
      memo: '駐車場・ルート',
      memoPh: '例：大学北駐車場',
    },
  };
  const CM_DAYS = [1, 2, 3, 4, 5, 6, 0];
  const cmPage = () =>
    state.customPages.find((c) => c.fixed && c.layout === 'commute') ||
    state.customPages.find((c) => c.layout === 'commute');
  const periodStart = (p) => {
    const m = /(\d{1,2})[:：](\d{2})/.exec(
      String((state.settings.periodTimes || {})[p] || DEFAULT_PERIOD_TIMES[p] || '')
    );
    return m ? m2t(Number(m[1]) * 60 + Number(m[2])) : '';
  };
  // 前の形式のデータもここで新しい形にそろえる（何度呼んでも同じ結果）
  function normTrips(cp) {
    cp.trips = cp.trips || [];
    if (cp.fixed && cp.name === '電車・通学') cp.name = '移動・通学';
    cp.trips.forEach((t) => {
      if (!t.legs) {
        t.legs = [{ line: t.route || '', from: t.from || '', dep: t.dep || '', to: '', arr: t.arr || '' }];
        t.leave = t.leave || t.dep || '';
        t.wake = t.wake || (t2m(t.dep) != null ? m2t(t2m(t.dep) - (cp.prep ?? 60)) : '');
      }
      t.legs.forEach((l) => {
        if (!MODES[l.mode]) l.mode = 'train';
      });
      if (!t.goal) t.goal = { type: 'period', period: Number(t.period) || 1, label: '', time: '' };
      if (!t.days && !t.date) t.days = [Number(t.day ?? 1)];
      t.days = t.days || [];
      if (t.link && !Array.isArray(t.link.any))
        t.link = {
          any: t.link.v ? [{ kind: t.link.kind, v: t.link.v }] : [],
          ...(t.link.at ? { at: t.link.at } : {}),
        };
    });
    return cp.trips;
  }
  const goalTime = (t) =>
    t.goal.type === 'period' ? t.goal.ptime || periodStart(t.goal.period) : t.goal.time; // ptime＝この行き方だけの時刻
  // 時間割のコマ（曜日＋時限）の授業。日付指定ならその日の曜日で見る
  const goalClass = (t, day) => {
    if (t.goal.type !== 'period') return null;
    const ds = t.date
      ? [new Date(t.date + 'T00:00:00').getDay()]
      : day != null && t.days.includes(day)
        ? [day]
        : t.days;
    for (const d of ds) {
      const c = (state.timetable || {})[d + '_' + t.goal.period];
      if (c && c.name) return c;
    }
    return null;
  };
  const firstClass = (d) => (menuOn('timetable') ? classesForDow(d)[0] || null : null);
  function setPeriodStart(p, time) {
    const pt = { ...DEFAULT_PERIOD_TIMES, ...(state.settings.periodTimes || {}) },
      old = String(pt[p] || '');
    pt[p] = /\d{1,2}[:：]\d{2}/.test(old) ? old.replace(/\d{1,2}[:：]\d{2}/, time) : time + '〜';
    state.settings.periodTimes = pt;
  }
  const goalName = (t) => (t.goal.type === 'period' ? t.goal.period + '限' : t.goal.label || '予定');
  // 時刻の計算：入力した時刻を優先し、空いているところは所要時間から前後にたどって埋める
  function calcTrip(t) {
    const L = t.legs,
      n = L.length,
      dep = L.map((l) => (MODES[l.mode].timed ? t2m(l.dep) : null)),
      arr = L.map((l) => (MODES[l.mode].timed ? t2m(l.arr) : null));
    const dur = L.map((l) =>
        MODES[l.mode].timed || l.min === '' || l.min == null
          ? null
          : Number(l.min) + (MODES[l.mode].extra ? Number(l.extra || 0) : 0)
      ),
      goal = t2m(goalTime(t)),
      out = t2m(t.leave) == null ? null : t2m(t.leave) + (t.nextDay ? 1440 : 0); // nextDay＝日付が変わってからの出発
    // 着く時刻が決まっていない（帰りなど）ときは、出る時刻から先へ計算する
    if (n && goal == null && dep[0] == null && dur[0] != null) dep[0] = out;
    for (let i = 0; i < n; i++) {
      if (dur[i] == null) continue;
      if (dep[i] == null && i && arr[i - 1] != null) dep[i] = arr[i - 1];
      if (dep[i] != null) arr[i] = dep[i] + dur[i];
    }
    for (let i = n - 1; i >= 0; i--) {
      if (dur[i] == null || dep[i] != null) continue;
      arr[i] = i === n - 1 ? (goal == null ? null : goal - Number(t.early || 0)) : dep[i + 1];
      if (arr[i] != null) dep[i] = arr[i] - dur[i];
    }
    const autoLeave = n ? dep[0] : null,
      leave = out ?? autoLeave,
      autoWake = leave != null && t.prep !== '' && t.prep != null ? leave - Number(t.prep) : null,
      wake = t2m(t.wake) ?? autoWake,
      end = n ? arr[n - 1] : null;
    const gap = (a, b) => {
      if (a == null || b == null) return null;
      let d = (b - a) % 1440;
      if (d > 720) d -= 1440;
      if (d < -720) d += 1440;
      return d;
    };
    return {
      dep,
      arr,
      dur,
      goal,
      leave,
      wake,
      autoLeave,
      autoWake,
      end,
      margin: gap(end, goal),
      wait: L.map((l, i) => (i ? gap(arr[i - 1], dep[i]) : gap(leave, dep[0]))),
      ride: L.map((l, i) => gap(dep[i], arr[i])),
    };
  }
  const hm = (m) => (m == null ? '--:--' : m2t(m));
  const tripKey = (t) => {
    const c = calcTrip(t);
    return c.leave ?? c.goal ?? 9999;
  };
  // ---- カレンダーの予定とつながる行き方（t.link） ----
  // link.any: つなげる予定（どれか1つでもある日に出す）。link.at: 'end'＝帰り
  //   kind: job＝その勤務先のシフト／cat＝その種類の予定／title＝名前にその言葉が入る予定
  const LINK_CATS = ['部活', '提出期限', '勉強', '遊び', 'その他'];
  const plain = (x) =>
    String(x || '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/\s/g, '');
  const linkOk = (l) => !!l && l.any.some((x) => (x.kind === 'job' ? !!jobById(x.v) : !!plain(x.v)));
  const linkName1 = (x) =>
    x.kind === 'job'
      ? `「${(jobById(x.v) || { name: '削除した勤務先' }).name}」のシフト`
      : x.kind === 'cat'
        ? `種類が「${x.v}」の予定`
        : `「${x.v}」の予定`;
  const linkName = (l) => l.any.map(linkName1).join('か、') || '（まだ選んでいません）';
  const linkHit = (l, e) =>
    !e.done &&
    !(e.act && e.act.absent) &&
    l.any.some((x) =>
      x.kind === 'job'
        ? !!x.v && e.jobId === x.v
        : x.kind === 'cat'
          ? !e.jobId && e.category === x.v
          : !!plain(x.v) && plain(e.title).includes(plain(x.v))
    );
  // つなげる予定を選ぶ部品。box に描き、押すたびに link.any を書きかえる
  function linkPicker(box, link, changed = () => {}) {
    const same = (a, b) => a.kind === b.kind && a.v === b.v,
      n = {},
      a = new Date(),
      from = fmtDate(new Date(a.getFullYear(), a.getMonth(), a.getDate() - 60));
    state.events.forEach((e) => {
      const t = String(e.title || '').trim();
      if (t && !e.jobId && e.date >= from) n[t] = (n[t] || 0) + 1;
    });
    const titles = Object.keys(n)
        .sort((x, y) => n[y] - n[x])
        .slice(0, 12),
      groups = [
        ['バイトのシフト', activeJobs().map((j) => ({ kind: 'job', v: j.id, l: j.name }))],
        ['カレンダーに書いてある予定', titles.map((t) => ({ kind: 'title', v: t, l: t }))],
        ['予定の種類', LINK_CATS.map((c) => ({ kind: 'cat', v: c, l: c }))],
      ];
    const draw = () => {
      const known = groups.flatMap((g) => g[1]),
        more = link.any
          .filter((x) => !known.some((y) => same(x, y)))
          .map((x) => ({ ...x, l: x.kind === 'job' ? '削除した勤務先' : x.v }));
      const all = [...groups, ['自分で追加した言葉', more]].filter((g) => g[1].length),
        opts = all.flatMap((g) => g[1]);
      let i = 0;
      box.innerHTML =
        all
          .map(
            ([h, L]) =>
              `<div class="lp-h">${h}</div><div class="lp">${L.map((x) => {
                const on = link.any.some((y) => same(x, y));
                return `<button type="button" class="${on ? 'on' : ''}" aria-pressed="${on}" data-lp="${i++}">${on ? '✓ ' : ''}${esc(x.l)}</button>`;
              }).join('')}</div>`
          )
          .join('') +
        `<div class="lp-h">ほかの予定の名前（一部でもよい）</div><div class="lp-in"><input class="form-control" id="lpIn" placeholder="例：ゼミ" autocomplete="off" aria-label="予定の名前"><button type="button" class="btn btn-secondary" data-lp-add>追加</button></div>`;
      const add = () => {
        const v = gid('lpIn').value.trim();
        if (!v) return;
        const x = { kind: 'title', v };
        if (!link.any.some((y) => same(x, y))) link.any.push(x);
        draw();
        changed();
      };
      box.querySelector('[data-lp-add]').onclick = add;
      gid('lpIn').onkeydown = (e) => {
        if (e.key === 'Enter' && !e.isComposing) add();
      };
      box.querySelectorAll('[data-lp]').forEach((b) => {
        b.onclick = () => {
          const { kind, v } = opts[Number(b.dataset.lp)],
            k = link.any.findIndex((y) => same({ kind, v }, y));
          if (k < 0) link.any.push({ kind, v });
          else link.any.splice(k, 1);
          draw();
          changed();
        };
      });
    };
    draw();
  }
  // 行き方のカードから開く「予定とつなげる」
  function openLink(t, done) {
    const link = t.link ? clone(t.link) : { any: [] };
    openModal(
      '予定とつなげる',
      `<p class="te-p" style="margin:0 0 4px">選んだ予定がカレンダーにある日だけ、この行き方（${esc(goalName(t))}）を出します。いくつでも選べます。</p><div id="lkBox"></div><div class="sm-bar"><div class="sm-btns">${t.link ? '<button type="button" class="btn btn-secondary" id="lkOff">つながりを外す</button>' : ''}<button type="button" class="btn btn-primary" id="lkOk">保存する</button></div></div>`
    );
    linkPicker(gid('lkBox'), link);
    const end = (msg) => {
      saveState();
      closeModal();
      done();
      toast(msg);
    };
    gid('lkOk').onclick = () => {
      const w = gid('lpIn').value.trim(); // 「追加」を押し忘れた言葉も入れる
      if (w) link.any.push({ kind: 'title', v: w });
      if (!linkOk(link)) {
        toast('つなげる予定を選んでください');
        return;
      }
      t.link = link;
      end('予定がある日だけ出すようにしました');
    };
    if (t.link)
      gid('lkOff').onclick = () => {
        delete t.link;
        if (!t.days.length) t.days = [new Date().getDay()];
        end(`${tripWhen(t)}に出すようにもどしました`);
      };
  }
  // 電車などの決まった時刻がなければ、予定の開始に合わせて起床・出発をずらせる
  const tripFlex = (t) => !t.wake && !t.leave && !t.legs.some((l) => MODES[l.mode].timed && (l.dep || l.arr));
  // その日の予定に合う行き方。時刻がぴったりのもの → 時刻をずらせるもの → いちばん近いもの（注意つき）の順に選ぶ
  function linkedTrips(all, ds) {
    const L = all.filter((t) => t.link && !t.date && t.goal.type === 'time'),
      out = [];
    if (!L.length) return out;
    getEventsForDate(ds).forEach(({ ev, isTarget }) => {
      if (isTarget) return;
      const st = t2m(ev.startTime);
      let hit = L.filter((t) => linkHit(t.link, ev));
      // 帰り：予定が終わる時刻に出発する
      hit
        .filter((t) => t.link.at === 'end')
        .forEach((t) => {
          const en = t2m(ev.endTime),
            nextDay = en != null && st != null && en <= st,
            dep = MODES[t.legs[0].mode].timed ? t2m(t.legs[0].dep) : null;
          out.push({
            ...t,
            src: t,
            ev,
            leave: dep == null && ev.endTime ? ev.endTime : t.leave,
            nextDay: dep == null && nextDay,
            goal: { ...t.goal, time: dep == null && ev.endTime ? '' : t.goal.time },
            warn:
              dep != null && en != null && dep + (nextDay && dep < 720 ? 1440 : 0) < en + (nextDay ? 1440 : 0)
                ? `予定は${ev.endTime}までです。発車時刻に間に合いません`
                : '',
          });
        });
      hit = hit.filter((t) => t.link.at !== 'end');
      if (!hit.length) return;
      const put = (t, time, warn) =>
        out.push({ ...t, src: t, ev, warn, goal: { ...t.goal, time, label: (t.link.any.length < 2 && t.goal.label) || ev.title } });
      const same = hit.filter((t) => st == null || t.goal.time === ev.startTime),
        flex = hit.filter(tripFlex);
      if (same.length) same.forEach((t) => put(t, t.goal.time));
      else if (flex.length) flex.forEach((t) => put(t, ev.startTime));
      else {
        const gap = (t) => (t2m(t.goal.time) == null ? 9999 : Math.abs(t2m(t.goal.time) - st)),
          t = hit.slice().sort((a, b) => gap(a) - gap(b))[0];
        put(
          t,
          t.goal.time,
          `予定は${ev.startTime}からです。この行き方は${t.goal.time || '決まった時刻'}用です`
        );
      }
    });
    return out;
  }
  // 「バイト」などの固定の行き方に、合いそうな勤務先をさがす（1つに決まるときだけ）
  function linkGuess(t) {
    if (t.link || t.date || t.goal.type !== 'time') return null;
    const last = t.legs[t.legs.length - 1] || {},
      w = [t.goal.label, t.goal.place, last.to].map(plain).filter((x) => x.length > 1),
      J = activeJobs(),
      hit = J.filter((j) => w.some((x) => plain(j.name).includes(x) || x.includes(plain(j.name))));
    if (hit.length === 1) return hit[0];
    return !hit.length && J.length === 1 && plain(t.goal.label) === 'バイト' ? J[0] : null;
  }

  // 授業に合わせた行き方は、休みの日や休講のコマには出さない（振替の日は、振り替えた曜日で見る）
  const tripsOn = (ds) => {
    const cp = cmPage();
    if (!cp || !menuOn('commute')) return [];
    const d = new Date(ds + 'T00:00:00').getDay(),
      i = dayInfo(ds);
    const all = normTrips(cp);
    return all
      .filter((t) =>
        t.date
          ? t.date === ds
          : t.goal.type === 'period'
            ? !i.off && t.days.includes(i.dow) && !i.skip.includes(t.goal.period)
            : !t.link && t.days.includes(d)
      )
      .concat(linkedTrips(all, ds))
      .sort((a, b) => tripKey(a) - tripKey(b));
  };
  const tripWhen = (t) =>
    t.date
      ? dayLabel(t.date)
      : t.link
        ? `${esc(linkName(t.link))}がある日${t.link.at === 'end' ? '（帰り）' : ''}`
        : '毎週 ' +
          CM_DAYS.filter((d) => t.days.includes(d))
            .map((d) => DOWN[d])
            .join('・');
  const marginHtml = (c) =>
    c.margin == null
      ? ''
      : c.margin < 0
        ? `<div class="mv-st ng">⚠️ ${-c.margin}分おくれます</div>`
        : c.margin < 5
          ? `<div class="mv-st wr">⏱ ${c.margin ? c.margin + '分前に到着（ぎりぎり）' : 'ちょうどに到着'}</div>`
          : `<div class="mv-st ok">✓ ${c.margin}分前に到着</div>`;
  function tripLineHtml(t, c) {
    const L = t.legs;
    let h = '';
    const node = (time, place, sub, cls = '') =>
      `<div class="mv-n ${cls}"><time>${time}</time><i></i><div><b>${esc(place)}</b>${sub ? `<small>${sub}</small>` : ''}</div></div>`;
    L.forEach((l, i) => {
      const m = MODES[l.mode],
        pv = L[i - 1],
        w = c.wait[i];
      if (!i) {
        if (c.leave != null && c.dep[0] != null && c.leave !== c.dep[0])
          h +=
            node(hm(c.leave), '家を出る', '') +
            `<div class="mv-s"><span></span><i class="dot"></i><div><small>${w >= 0 ? `${w}分で「${esc(l.from || m.from)}」へ` : '⚠️ 出発がおそすぎます'}</small></div></div>`;
        h += node(hm(c.dep[0]), l.from || (m.timed ? '乗る場所' : '家'), m.timed ? '発' : '出発');
      } else if (!l.from || !pv.to || l.from === pv.to) {
        const warn = w != null && w < 0,
          tm = c.arr[i - 1] != null && c.dep[i] != null && c.arr[i - 1] !== c.dep[i];
        h += node(
          tm ? `${hm(c.arr[i - 1])}<br>${hm(c.dep[i])}` : hm(c.dep[i] ?? c.arr[i - 1]),
          l.from || pv.to || '乗り換え',
          `<span class="${warn ? 'ng' : w != null && w < 4 && m.timed && MODES[pv.mode].timed ? 'wr' : ''}">${m.timed ? '乗り換え' : 'ここから' + m.n}${w ? (warn ? `　⚠️ ${-w}分足りません` : `　${w}分`) : ''}</span>`,
          'tr'
        );
      } else {
        h +=
          node(hm(c.arr[i - 1]), pv.to, '着') +
          `<div class="mv-s"><span></span><i class="dot"></i><div><small class="${w != null && w < 0 ? 'ng' : ''}">場所を移動${w == null ? '' : w < 0 ? `　⚠️ ${-w}分足りません` : `　${w}分`}</small></div></div>` +
          node(hm(c.dep[i]), l.from, m.timed ? '発' : '出発');
      }
      h += `<div class="mv-s"><span></span><i style="background:${m.c}"></i><div><em style="background:${m.c}">${m.i} ${esc(l.line || m.n)}</em>${c.ride[i] != null && c.ride[i] >= 0 ? `<small>${c.ride[i]}分</small>` : ''}${l.memo ? `<small>${esc(l.memo)}</small>` : ''}</div></div>`;
      if (i === L.length - 1) h += node(hm(c.arr[i]), l.to || t.goal.place || '目的地', '着', 'end');
    });
    return `<div class="mv-line">${h}</div>`;
  }
  let cmTab = String(new Date().getDay());
  function renderCommute(cp, area) {
    const all = normTrips(cp),
      td = todayStr(),
      inTab = (t, k) =>
        k === 'date'
          ? !!t.date
          : k === 'link'
            ? !t.date && !!t.link
            : !t.date && !t.link && t.days.includes(Number(k)),
      isDay = /^\d$/.test(cmTab),
      cnt = (k) => all.filter((t) => inTab(t, k)).length;
    const list = all
      .filter((t) => inTab(t, cmTab))
      .sort((a, b) =>
        cmTab === 'date'
          ? (a.date < td) - (b.date < td) || a.date.localeCompare(b.date) || tripKey(a) - tripKey(b)
          : tripKey(a) - tripKey(b)
      );
    const card = (t) => {
      const c = calcTrip(t),
        ms = [...new Set(t.legs.map((l) => MODES[l.mode].i))].join('');
      return `<div class="card mv-card ${t.date && t.date < td ? 'past' : ''}"><div class="mv-h"><div><b>${ms} ${esc(goalName(t))}${goalTime(t) ? `<span>${goalTime(t)}</span>` : ''}</b>${((k) => (k ? `<small class="cl">🎓 ${esc(k.name)}${k.room ? '・' + esc(k.room) : ''}</small>` : ''))(goalClass(t, isDay ? Number(cmTab) : null))}<small>${t.goal.ptime ? 'この行き方だけの時刻・' : ''}${tripWhen(t)}${t.goal.type === 'time' && t.goal.place ? '・' + esc(t.goal.place) : ''}</small></div><button class="btn btn-secondary btn-sm" data-m="edit" data-id="${t.id}">✏️ 編集</button></div>
        <div class="mv-big"><div><small>⏰ 起床</small><b>${hm(c.wake)}</b></div><div><small>🚪 出発</small><b>${hm(c.leave)}</b></div><div><small>🎯 到着</small><b>${hm(c.end)}</b></div></div>${marginHtml(c)}${t.link && t.link.at === 'end' ? '<p class="te-p">その日の予定が終わる時刻に出発する計算になります。</p>' : t.link && tripFlex(t) ? '<p class="te-p">起床と出発は、その日の予定の開始時刻に合わせて変わります。</p>' : ''}${tripLineHtml(t, c)}
        ${((j) => (j ? `<button class="mv-lk" data-m="link" data-id="${t.id}" data-j="${j.id}">🔗 「${esc(j.name)}」のシフトがある日だけ出す</button>` : ''))(linkGuess(t))}${t.goal.type === 'time' && !t.date ? `<button class="mv-lk sub" data-m="pick" data-id="${t.id}">🔗 ${t.link ? 'つなげる予定を変える' : 'ほかの予定とつなげる'}</button>` : ''}<div class="mv-f"><button data-m="copy" data-id="${t.id}">📋 コピーして作る</button><button data-m="back" data-id="${t.id}">⇄ 帰りを作る</button></div></div>`;
    };
    area.innerHTML = `<div class="row" style="margin-bottom:10px"><b style="font-size:17px">${esc(cp.name)}</b><button class="btn btn-secondary btn-sm" data-m="menu">⋯ 管理</button></div>
      <div class="mv-tabs">${CM_DAYS.map((d) => `<button data-m="tab" data-k="${d}" class="${cmTab === String(d) ? 'on' : ''}">${DOWN[d]}${cnt(d) ? '<i></i>' : ''}</button>`).join('')}<button data-m="tab" data-k="date" class="w ${cmTab === 'date' ? 'on' : ''}">日付${cnt('date') ? '<i></i>' : ''}</button><button data-m="tab" data-k="link" class="w ${cmTab === 'link' ? 'on' : ''}">予定${cnt('link') ? '<i></i>' : ''}</button></div>
      <button class="btn btn-primary btn-block" data-m="add" style="margin-bottom:12px">＋ ${cmTab === 'date' ? '日付を決めて' : cmTab === 'link' ? '予定がある日だけの' : DOWN[Number(cmTab)] + '曜の'}行き方を追加</button>
      ${(() => {
        const f = isDay ? firstClass(Number(cmTab)) : null,
          ps = list.filter((t) => t.goal.type === 'period').map((t) => t.goal.period);
        return !f || ps.includes(f.p) || (ps.length && Math.min(...ps) < f.p)
          ? ''
          : `<div class="mv-tip">🎓 時間割では、${DOWN[Number(cmTab)]}曜は<b>${f.p}限「${esc(f.c.name)}」</b>（${periodStart(f.p) || '時刻なし'}）からです。「＋」を押すと、この授業に合わせて作れます。</div>`;
      })()}
      ${list.map(card).join('') || `<div class="card empty-state">${cmTab === 'date' ? '待ち合わせや予定など、1回だけの行き方をここに登録できます。' : cmTab === 'link' ? 'バイトのシフトや部活など、カレンダーに予定がある日だけ出す行き方を登録できます。' : DOWN[Number(cmTab)] + '曜の行き方はまだありません。'}</div>`}`;
    area.onclick = (e) => {
      const b = e.target.closest('[data-m]');
      if (!b) return;
      const a = b.dataset.m,
        t = all.find((x) => x.id === b.dataset.id);
      if (a === 'menu') pageMenu(cp);
      else if (a === 'tab') {
        cmTab = b.dataset.k;
        renderCommute(cp, area);
      } else if (a === 'link') {
        t.link = { any: [{ kind: 'job', v: b.dataset.j }] };
        saveState();
        cmTab = 'link';
        renderCommute(cp, area);
        toast('シフトがある日だけ出すようにしました');
      } else if (a === 'pick')
        openLink(t, () => {
          cmTab = t.link ? 'link' : String(t.days[0]);
          renderCommute(cp, area);
        });
      else if (a === 'add') openTrip(cp, null);
      else if (a === 'edit') openTrip(cp, t);
      else if (a === 'copy') openTrip(cp, null, { ...clone(t), id: '' });
      else if (a === 'back') {
        const x = clone(t);
        x.id = '';
        x.goal = { type: 'time', label: '帰宅', time: '', place: '', period: x.goal.period };
        x.wake = x.leave = x.prep = '';
        x.early = 0;
        if (x.link) x.link.at = 'end'; // 帰りは、予定の終わりに合わせる
        x.legs = x.legs.reverse().map((l) => ({ ...l, from: l.to, to: l.from, dep: '', arr: '', memo: '' }));
        openTrip(cp, null, x);
      }
    };
  }
  let te = null;
  function openTrip(cp, t, preset) {
    const base = t
      ? clone(t)
      : preset || {
          id: '',
          days: /^\d$/.test(cmTab) ? [Number(cmTab)] : [],
          ...(cmTab === 'link' ? { link: { any: [] } } : {}),
          date: cmTab === 'date' ? todayStr() : '',
          goal: {
            type: !/^\d$/.test(cmTab) || !menuOn('timetable') ? 'time' : 'period',
            period: (firstClass(/^\d$/.test(cmTab) ? Number(cmTab) : new Date().getDay()) || { p: 1 }).p,
            label: '',
            time: '',
            place: '',
          },
          early: 10,
          prep: 60,
          wake: '',
          leave: '',
          legs: [{ mode: 'train', from: '', to: '', dep: '', arr: '', line: '' }],
        };
    te = { cp, src: t, x: base, copy: !t && !!preset, link: !base.goal.ptime };
    openModal(
      t ? '行き方を編集' : '行き方を追加',
      '<div id="teRoot"><div id="teTop"></div><div id="teLegs"></div><div id="teTime"></div><div id="teBar" class="sm-bar"></div><datalist id="tePl"></datalist></div>'
    );
    modalBody.scrollTop = 0;
    const pl = new Set(['家']);
    state.customPages
      .filter((c) => c.layout === 'commute')
      .forEach((c) =>
        normTrips(c).forEach((q) =>
          q.legs.forEach((l) => {
            if (l.from) pl.add(l.from);
            if (l.to) pl.add(l.to);
          })
        )
      );
    gid('tePl').innerHTML = [...pl].map((p) => `<option value="${esc(p)}">`).join('');
    const root = gid('teRoot');
    root.addEventListener('input', (e) => {
      const k = e.target.dataset.f;
      if (!k) return;
      const v = e.target.value,
        i = e.target.dataset.i;
      if (i != null) {
        const L = te.x.legs,
          o = L[i].to;
        L[i][k] = v;
        const nx = L[Number(i) + 1];
        if (k === 'to' && nx && (nx.from || '') === (o || '')) {
          nx.from = v;
          const f = root.querySelector(`[data-f="from"][data-i="${Number(i) + 1}"]`);
          if (f) f.value = v;
        }
      } else setPath(te.x, k, v);
      teBar();
    });
    root.addEventListener('change', (e) => {
      if (e.target.id !== 'teEv' || !e.target.value) return;
      const ev = state.events.find((x) => x.id === e.target.value);
      if (!ev) return;
      Object.assign(te.x.goal, { type: 'time', label: ev.title, time: ev.startTime });
      te.x.date = ev.date;
      te.x.days = [];
      delete te.x.link;
      teTop();
      teBar();
    });
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-e]');
      if (b) teAct(b);
    });
    teTop();
    teLegs();
    teTime();
    teBar();
  }
  const teIn = (label, f, v, type = 'text', o = {}) =>
    `<label class="te-f"><span>${label}</span><input class="form-control" type="${type}" data-f="${f}" ${o.i != null ? `data-i="${o.i}"` : ''} value="${esc(String(v ?? ''))}" placeholder="${esc(o.ph || '')}" ${o.pl ? 'list="tePl"' : ''} ${type === 'number' ? 'inputmode="numeric" min="0" max="999"' : ''} autocomplete="off"></label>`;
  // 「予定がある日」のときの、つなげる予定の選択
  function teLink(x) {
    const l = x.link;
    return `<p class="te-p" style="margin:0">どの予定がある日に出すかを、いくつでも選べます。</p><div id="teLk" style="margin-bottom:12px"></div>
      <div class="te-seg"><button data-e="la" data-v="" class="${l.at === 'end' ? '' : 'on'}">行き（始まりに合わせる）</button><button data-e="la" data-v="end" class="${l.at === 'end' ? 'on' : ''}">帰り（終わりに合わせる）</button></div>
      <p class="te-p">${l.at === 'end' ? '予定が終わる時刻に出発する計算になります。電車の発車時刻を入れたときは、その時刻のまま出ます。' : tripFlex(x) ? '起床と出発は、その日の予定の開始時刻に合わせて自動で変わります。上の「時刻」は、予定に開始時刻がない日に使います。' : '電車の時刻や、起床・出発の時刻が決まっているので、時刻は変わりません。開始時刻がちがうシフトがあるときは、時刻ごとに行き方を作ると、近いほうが出ます。'}</p>`;
  }
  function teTop() {
    const x = te.x,
      g = x.goal,
      evs = state.events
        .filter((e) => e.startTime && !e.done && e.date >= todayStr())
        .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))
        .slice(0, 40);
    gid('teTop').innerHTML =
      `<div class="te-h">① 何に間に合わせる？</div><p class="te-p">授業は時間割とつながっています。待ち合わせなどは「自由に決める」で名前と時刻を入れます。</p><div class="te-seg"><button data-e="gt" data-v="period" class="${g.type === 'period' ? 'on' : ''}">🎓 授業</button><button data-e="gt" data-v="time" class="${g.type === 'time' ? 'on' : ''}">🕒 自由に決める</button></div>
      ${
        g.type === 'period'
          ? `<div class="te-ps">${[1, 2, 3, 4, 5, 6].map((p) => `<button data-e="gp" data-v="${p}" class="${g.period === p ? 'on' : ''}"><b>${p}限</b><small>${periodStart(p) || '時刻なし'}</small>${((c) => (c ? `<small class="nm">${esc(c.name)}</small>` : ''))(goalClass({ ...x, goal: { type: 'period', period: p } }))}</button>`).join('')}</div>
        <div class="te-pt">${teIn(`${g.period}限の開始時刻（変更できます）`, 'goal.ptime', goalTime(x), 'time')}<label><input type="checkbox" data-e="lk" ${te.link ? 'checked' : ''}> 時間割の${g.period}限の時刻も同じにする</label><small>オフにすると、この行き方だけの時刻になります（短縮授業や、早めに着きたい日に）。</small></div>`
          : `${evs.length ? `<select id="teEv" class="form-control" aria-label="カレンダーの予定から選ぶ" style="margin-bottom:8px"><option value="">📅 カレンダーの予定から選ぶ（任意）</option>${evs.map((e) => `<option value="${e.id}">${dayLabel(e.date)} ${e.startTime} ${esc(e.title)}</option>`).join('')}</select>` : ''}<div class="te-2 w">${teIn('予定の名前', 'goal.label', g.label, 'text', { ph: '例：駅前で待ち合わせ' })}${teIn('時刻', 'goal.time', g.time, 'time')}</div><div class="jv-chips" style="margin:0 0 8px">${['待ち合わせ', 'バイト', '試験', '部活・サークル', '病院', '帰宅'].map((s) => `<button data-e="lb" data-v="${s}">${s}</button>`).join('')}</div>${teIn('場所（任意）', 'goal.place', g.place, 'text', { pl: 1 })}`
      }
      ${teIn('何分前に着きたい？', 'early', x.early ?? '', 'number')}
      <div class="te-h">② いつ？</div><p class="te-p">${g.type === 'time' ? '「予定がある日」にすると、カレンダーに予定がない日は出ません。' : '曜日は何日でも選べます。1回だけの予定は「日付」を選びます。'}</p><div class="te-seg"><button data-e="wh" data-v="w" class="${!x.date && !x.link ? 'on' : ''}">毎週</button><button data-e="wh" data-v="d" class="${x.date ? 'on' : ''}">日付</button>${g.type === 'time' ? `<button data-e="wh" data-v="l" class="${x.link && !x.date ? 'on' : ''}">予定がある日</button>` : ''}</div>
      ${x.date ? `<input type="date" class="form-control" data-f="date" value="${x.date}" aria-label="日付" style="margin-bottom:8px">` : x.link ? teLink(x) : `<div class="mv-tabs">${CM_DAYS.map((d) => `<button data-e="dy" data-v="${d}" class="${x.days.includes(d) ? 'on' : ''}">${DOWN[d]}</button>`).join('')}</div>`}`;
    if (gid('teLk')) linkPicker(gid('teLk'), x.link);
  }
  function teLegs() {
    const L = te.x.legs,
      rec = [],
      seen = new Set();
    normTrips(te.cp).forEach((t) =>
      t.legs.forEach((l) => {
        const k = [l.mode, l.line, l.from, l.to, l.dep].join('|');
        if (l.from && l.to && !seen.has(k)) {
          seen.add(k);
          rec.push(l);
        }
      })
    );
    te.rec = rec.slice(-8).reverse();
    gid('teLegs').innerHTML =
      `<div class="te-h">③ 行き方（乗る順に）</div><p class="te-p">手段を選んで、駅名と時刻（徒歩などは分数）を入れます。乗り換えは下の「続けて追加」で足します。</p>${L.map(
        (l, i) => {
          const m = MODES[l.mode];
          return `<div class="te-leg" style="border-left-color:${m.c}"><div class="te-lh"><b>${i + 1}</b><div>${Object.keys(
            MODES
          )
            .map(
              (k) =>
                `<button data-e="md" data-i="${i}" data-v="${k}" class="${k === l.mode ? 'on' : ''}" aria-label="${MODES[k].n}">${MODES[k].i}<small>${MODES[k].n}</small></button>`
            )
            .join('')}</div></div>
        ${m.line ? teIn(m.line, 'line', l.line, 'text', { i, ph: m.linePh }) : ''}
        ${
          m.timed
            ? `<div class="te-st"><div class="te-2 w">${teIn(m.from, 'from', l.from, 'text', { i, pl: 1 })}${teIn('発車', 'dep', l.dep, 'time', { i })}</div><div class="te-ar">↓</div><div class="te-2 w">${teIn(m.to, 'to', l.to, 'text', { i, pl: 1 })}${teIn('到着', 'arr', l.arr, 'time', { i })}</div></div>`
            : `<div class="te-2">${teIn(m.from, 'from', l.from, 'text', { i, pl: 1, ph: i ? '' : '家' })}${teIn(m.to, 'to', l.to, 'text', { i, pl: 1 })}</div><div class="te-2">${teIn('かかる時間（分）', 'min', l.min, 'number', { i })}${m.extra ? teIn(m.extra, 'extra', l.extra, 'number', { i }) : ''}</div>`
        }
        ${teIn(m.memo + '（任意）', 'memo', l.memo, 'text', { i, ph: m.memoPh })}
        <div class="te-lf">${i ? `<button data-e="up" data-i="${i}">↑ 前へ</button>` : ''}${i < L.length - 1 ? `<button data-e="dn" data-i="${i}">↓ 後へ</button>` : ''}<span></span>${L.length > 1 ? `<button data-e="rm" data-i="${i}" class="ng">削除</button>` : ''}</div></div>`;
        }
      ).join('')}
      <div class="te-add"><span>＋ 続けて追加</span><div>${Object.keys(MODES)
        .map((k) => `<button data-e="ad" data-v="${k}">${MODES[k].i}<small>${MODES[k].n}</small></button>`)
        .join('')}</div></div>
      ${te.rec.length ? `<details class="te-rec"><summary>前に登録した区間から追加</summary>${te.rec.map((l, i) => `<button data-e="rc" data-v="${i}">${MODES[l.mode].i} ${esc(l.from)} → ${esc(l.to)}${l.dep ? `<small>${l.dep}発</small>` : l.min ? `<small>${esc(String(l.min))}分</small>` : ''}</button>`).join('')}</details>` : ''}`;
  }
  function teTime() {
    const x = te.x;
    gid('teTime').innerHTML =
      `<div class="te-h">④ 起きる・出る時刻</div><p class="te-p">準備の時間を入れるだけで計算します。自分で決めたいときだけ、時刻を入れてください。</p>${teIn('準備にかかる時間（分）', 'prep', x.prep ?? '', 'number')}<div class="te-2">${teIn('起床', 'wake', x.wake, 'time')}${teIn('家を出る', 'leave', x.leave, 'time')}</div><p class="text-muted" id="teAuto"></p>
      ${x.wake || x.leave ? '<button class="sm-link" data-e="au">起床と出発を自動計算にもどす</button>' : ''}${te.src ? '<button class="btn btn-danger btn-block" data-e="del" style="margin-top:8px">この行き方を削除</button>' : ''}`;
  }
  function teBar() {
    const x = te.x,
      c = calcTrip(x);
    gid('teAuto').textContent =
      `空欄なら自動で計算します（起床 ${hm(c.autoWake)}・出発 ${hm(c.autoLeave)}）。`;
    const bad = c.wait.some((w, i) => w != null && w < 0);
    gid('teBar').innerHTML =
      `<div class="sm-sum">⏰ <b>${hm(c.wake)}</b>　🚪 <b>${hm(c.leave)}</b>　🎯 <b>${hm(c.end)}</b></div>${bad ? '<div class="mv-st ng">⚠️ 時刻の順番か乗り換えの時間が合っていません</div>' : marginHtml(c)}<div class="sm-btns"><button class="btn btn-primary" data-e="save">保存する</button></div>`;
  }
  function teAct(b) {
    const a = b.dataset.e,
      v = b.dataset.v,
      i = Number(b.dataset.i),
      x = te.x,
      L = x.legs,
      sc = modalBody.scrollTop;
    if (a === 'gt') {
      x.goal.type = v;
      if (v === 'period') {
        x.goal.period = x.goal.period || 1;
        delete x.link; // 授業は時間割とつながるので、予定とのつながりは使わない
        if (!x.date && !x.days.length) x.days = [new Date().getDay()];
      }
      teTop();
    } else if (a === 'gp') {
      x.goal.period = Number(v);
      x.goal.ptime = '';
      te.link = true;
      teTop();
    } else if (a === 'lk') te.link = b.checked;
    else if (a === 'lb') {
      x.goal.label = v;
      teTop();
    } else if (a === 'wh') {
      if (v !== 'l') delete x.link;
      if (v === 'l') {
        x.date = '';
        x.link = x.link || { any: [] };
      } else if (v === 'w') {
        x.date = '';
        if (!x.days.length) x.days = [new Date().getDay()];
      } else x.date = x.date || todayStr();
      teTop();
    } else if (a === 'la') {
      x.link.at = v;
      teTop();
    } else if (a === 'dy') {
      const d = Number(v);
      x.days = x.days.includes(d) ? x.days.filter((y) => y !== d) : x.days.concat(d);
      teTop();
    } else if (a === 'md') {
      L[i].mode = v;
      teLegs();
    } else if (a === 'rm') {
      L.splice(i, 1);
      teLegs();
    } else if (a === 'up' || a === 'dn') {
      const k = a === 'up' ? i - 1 : i + 1;
      [L[i], L[k]] = [L[k], L[i]];
      teLegs();
    } else if (a === 'ad') {
      const p = L[L.length - 1];
      L.push({
        mode: v,
        from: (p && p.to) || '',
        to: '',
        dep: '',
        arr: '',
        line: '',
        min: '',
        extra: '',
        memo: '',
      });
      teLegs();
    } else if (a === 'rc') {
      const one = L.length === 1 && !L[0].from && !L[0].to && !L[0].dep;
      if (one) L.length = 0;
      L.push({ ...te.rec[Number(v)] });
      teLegs();
    } else if (a === 'au') {
      x.wake = x.leave = '';
      if (x.prep == null || x.prep === '') x.prep = 60;
      teTime();
    } else if (a === 'del') {
      if (!b.dataset.ok) {
        b.dataset.ok = 1;
        b.textContent = 'もう一度押すと削除します';
        return;
      }
      te.cp.trips = te.cp.trips.filter((t) => t !== te.src);
      saveState();
      closeModal();
      renderCustomPage();
      toast('削除しました');
      return;
    } else if (a === 'save') {
      const w = gid('lpIn') && gid('lpIn').value.trim(); // 「追加」を押し忘れた言葉も入れる
      if (x.link && w) x.link.any.push({ kind: 'title', v: w });
      if (x.link && !linkOk(x.link)) {
        toast('どの予定がある日に出すかを選んでください');
        return;
      }
      if (x.goal.type === 'time' && !x.link && !x.goal.time && calcTrip(x).leave == null) {
        toast('間に合わせる時刻か、発車時刻を入れてください');
        return;
      }
      if (!x.date && !x.link && !x.days.length) {
        toast('曜日を選んでください');
        return;
      }
      if (x.goal.type === 'period') {
        const pt = x.goal.ptime;
        if (pt && pt !== periodStart(x.goal.period) && te.link) setPeriodStart(x.goal.period, pt);
        if (te.link || pt === periodStart(x.goal.period)) x.goal.ptime = '';
      } else x.goal.ptime = '';
      if (x.date) x.days = [];
      else x.date = '';
      delete x.day;
      delete x.period;
      if (te.src) {
        Object.keys(te.src).forEach((k) => delete te.src[k]);
        Object.assign(te.src, x);
      } else {
        x.id = uid();
        te.cp.trips.push(x);
      }
      cmTab = x.date ? 'date' : x.link ? 'link' : x.days.includes(Number(cmTab)) ? cmTab : String(x.days[0]);
      saveState();
      closeModal();
      renderCurrentPage();
      toast('行き方を保存しました');
      return;
    }
    modalBody.scrollTop = sc;
    teBar();
  }

  // ===== 時間割を写真から入力 =====
  const OCR_SRC = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  const TP_PROMPT =
    'この画像は大学の時間割です。書かれている授業を、1行に1つずつ、次の形式だけで出力してください。説明や見出しは不要です。教室や先生が無ければ空欄にし、読めない文字を推測で補わないでください。\n形式：曜日と時限｜授業名｜教室｜先生\n例：月2｜経済統計論b｜A-207｜山田太郎';
  let tp = null;
  const tpStop = () => {
    if (tp) {
      tp.stop = true;
      if (tp.worker) tp.worker.terminate().catch(() => {});
      if (tp.url) URL.revokeObjectURL(tp.url);
    }
    tp = null;
  };
  function openTtPhoto() {
    tpStop();
    tp = {};
    openModal(
      '写真から時間割を入力',
      `<div id="tpRoot"><p class="bento-panel-desc"><b>${state.settings.ttYear}年 ${state.settings.ttTerm === 'spring' ? '春学期' : '秋学期'}</b>の時間割に入れます。登録する前に、読み取った内容を確認・修正できます。</p>
      <label class="btn btn-primary btn-block tp-pick">📷 時間割の写真・スクショを選ぶ<input type="file" id="tpFile" accept="image/*"></label>
      <p class="text-muted" style="margin:8px 0 14px">スクショか、真上から明るく撮った写真だと読み取りやすいです。写真はこの端末の中で読み取り、外部には送りません（初回は読み取り用データの通信が必要です）。</p>
      <details class="te-rec" id="tpAi"><summary>うまく読めないとき：AIアプリの答えを貼り付ける</summary><p class="text-muted">写真と下の指示文をChatGPTやClaudeなどに送り、返ってきた文字を貼り付けてください。この方法では、写真はそのAIサービスに送られます。</p>
        <button type="button" class="btn btn-secondary btn-block" id="tpCopy" style="margin:8px 0">📋 指示文をコピー</button><textarea id="tpText" class="form-control" rows="5" placeholder="月2｜経済統計論b｜A-207｜山田太郎" aria-label="AIの答え"></textarea><button type="button" class="btn btn-primary btn-block" id="tpParse" style="margin-top:8px">読み込んで確認へ</button></details></div>`
    );
    gid('tpFile').onchange = (e) => {
      const f = e.target.files[0];
      if (f) tpLoad(f);
    };
    gid('tpCopy').onclick = () => {
      const ng = () => {
        gid('tpText').value = TP_PROMPT;
        gid('tpText').select();
        toast('下の欄の文字をコピーしてください');
      };
      if (navigator.clipboard)
        navigator.clipboard.writeText(TP_PROMPT).then(() => toast('指示文をコピーしました'), ng);
      else ng();
    };
    gid('tpParse').onclick = () => {
      const r = parseTtText(gid('tpText').value);
      if (!r.length) {
        toast('「月2｜授業名」の形の行が見つかりません');
        return;
      }
      tpReview(r);
    };
  }
  function parseTtText(s) {
    const out = {};
    String(s)
      .normalize('NFKC')
      .split('\n')
      .forEach((l) => {
        const m =
          /([月火水木金土])(?:曜日?)?\s*[・\-_ ]?\s*([1-6])\s*(?:限目?|時限)?\s*[|:,、\t ]\s*(.+)/.exec(l);
        if (!m) return;
        const p = m[3].split(/\s*[|\t]\s*/).map((x) => x.trim()),
          k = DOWN.indexOf(m[1]) + '_' + m[2];
        if (p[0])
          out[k] = { key: k, name: p[0], room: p[1] || '', teacher: (p[2] || '').replace(/\s*先生$/, '') };
      });
    return Object.values(out);
  }
  async function tpLoad(file) {
    const me = tp;
    me.url = URL.createObjectURL(file);
    const im = new Image();
    try {
      await new Promise((ok, ng) => {
        im.onload = ok;
        im.onerror = ng;
        im.src = me.url;
      });
    } catch (e) {
      toast('この画像は開けませんでした');
      return;
    }
    if (me !== tp || !gid('tpRoot')) return;
    const k = Math.min(1, 2400 / Math.max(im.naturalWidth, im.naturalHeight)),
      cv = document.createElement('canvas');
    cv.width = Math.round(im.naturalWidth * k);
    cv.height = Math.round(im.naturalHeight * k);
    cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    me.flip = false;
    let g = tpDetect(cv);
    me.cv = cv;
    if (Math.abs(g.tilt) > 0.002) {
      // 少し傾いた写真はまっすぐに直してから探し直す
      const q = document.createElement('canvas'),
        c = q.getContext('2d');
      q.width = cv.width;
      q.height = cv.height;
      c.fillStyle = '#fff';
      c.fillRect(0, 0, q.width, q.height);
      c.translate(q.width / 2, q.height / 2);
      c.rotate(Math.atan(g.tilt));
      c.drawImage(cv, -q.width / 2, -q.height / 2);
      const g2 = tpDetect(q);
      if (g2.score > g.score) {
        me.cv = q;
        g = g2;
      }
    }
    me.xs = g.xs;
    me.ys = g.ys;
    me.auto = g.auto;
    tpAdjust();
  }
  const tpEven = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  // 罫線（まっすぐ長く続く明るさの変わり目）を探して、マス目の位置を推定する
  function tpDetect(cv) {
    const k = Math.min(1, 900 / Math.max(cv.width, cv.height)),
      w = Math.round(cv.width * k),
      h = Math.round(cv.height * k),
      s = document.createElement('canvas');
    s.width = w;
    s.height = h;
    const c = s.getContext('2d', { willReadFrequently: true });
    c.drawImage(cv, 0, 0, w, h);
    const d = c.getImageData(0, 0, w, h).data,
      g = new Uint8Array(w * h);
    for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    // 傾きを調べる：罫線がいちばんはっきり1本にそろう角度を選ぶ
    const pw = (n, m, at, t) => {
      let z = 0;
      for (let a = 1; a < n - 1; a++) {
        let q = 0;
        for (let b = 0; b < m; b += 2) {
          const e = Math.round(a + t * (b - m / 2));
          if (e > 0 && e < n - 1 && Math.abs(at(e + 1, b) - at(e - 1, b)) > 9) q++;
        }
        z += ((q * 2) / m) ** 3;
      }
      return z;
    };
    const VX = (a, b) => g[b * w + a],
      HY = (a, b) => g[a * w + b],
      power = (t) => pw(w, h, VX, t) + pw(h, w, HY, -t);
    let tilt = 0,
      score = power(0);
    const zero = score;
    for (let a = -5; a <= 5; a += 0.25) {
      const t = Math.tan((a * Math.PI) / 180),
        z = power(t);
      if (z > score * 1.02) {
        score = z;
        tilt = t;
      }
    }
    const scan = (n, m, at) => {
      const v = new Float32Array(n);
      for (let a = 1; a < n - 1; a++) {
        let q = 0;
        for (let b = 0; b < m; b++) if (Math.abs(at(a + 1, b) - at(a - 1, b)) > 9) q++;
        v[a] = q / m;
      }
      const r = [];
      for (let a = 1; a < n - 1; a++)
        if (v[a] > 0.42) {
          let e = a,
            sum = 0,
            ws = 0;
          while (e < n - 1 && v[e] > 0.42) {
            sum += e * v[e];
            ws += v[e];
            e++;
          }
          r.push(sum / ws);
          a = e;
        }
      return r.filter((x, i) => !i || x - r[i - 1] > n * 0.012);
    };
    const vx = scan(w, h, VX);
    let best = null;
    for (let i = 0; i < vx.length; i++)
      for (let j = i + 1; j < vx.length; j++) {
        const st = vx[j] - vx[i];
        if (st < w * 0.09 || st > w * 0.24) continue;
        const run = [vx[i], vx[j]];
        for (;;) {
          const last = run[run.length - 1],
            nx = vx.find((q) => Math.abs(q - last - st) < st * 0.08);
          if (nx == null || run.length > 6) break;
          run.push(nx);
        }
        if (run.length >= 6 && (!best || run.length > best.length)) best = run;
      }
    // 横線は、見つけた表の幅の中だけで探し、縦線が続いている区間だけを採用する
    const L = best ? Math.round(best[0]) : 0,
      R = best ? Math.round(best[best.length - 1]) : w;
    let hy = scan(h, R - L, (a, b) => g[a * w + L + b]);
    const inTb = (y0, y1) => {
      if (!best) return true;
      let q = 0,
        z = 0;
      best.forEach((x) => {
        const X = Math.round(x);
        for (let y = Math.ceil(y0) + 2; y < y1 - 2; y++) {
          z++;
          for (let e = -2; e <= 2; e++)
            if (
              Math.abs((VX(Math.min(w - 1, X + e + 1), y) || 0) - (VX(Math.max(0, X + e - 1), y) || 0)) > 9
            ) {
              q++;
              break;
            }
        }
      });
      return q > z * 0.6;
    };
    {
      const keep = new Set();
      hy.forEach((y, i) => {
        if (i && inTb(hy[i - 1], y)) {
          keep.add(i - 1);
          keep.add(i);
        }
      });
      hy = hy.filter((_, i) => keep.has(i));
    }
    let ys = null;
    if (hy.length >= 5) {
      const gap = hy.slice(1).map((y, i) => y - hy[i]),
        big = [...gap].sort((a, b) => b - a),
        ref = big[Math.min(2, big.length - 1)];
      let r = [];
      gap.forEach((q, i) => {
        if (q > ref * 0.55) {
          if (!r.length || Math.abs(r[r.length - 1] - hy[i]) > 1) r.push(hy[i]);
          r.push(hy[i + 1]);
        }
      });
      r = r.filter((y, i) => !i || y - r[i - 1] > ref * 0.2);
      if (r.length >= 5 && r.length <= 8) ys = r.slice(0, 7);
    }
    return {
      xs: best ? best.map((x) => x / k) : tpEven(cv.width * 0.12, cv.width * 0.98, 5),
      ys: ys ? ys.map((y) => y / k) : tpEven(cv.height * 0.12, cv.height * 0.98, 5),
      auto: !!(best && ys),
      tilt,
      score: zero,
    };
  }
  function tpAdjust() {
    const me = tp,
      nx = me.xs.length - 1,
      ny = me.ys.length - 1,
      sel = (id, v, o, l) =>
        `<label class="te-f"><span>${l}</span><select id="${id}" class="form-control">${o.map(([a, b]) => `<option value="${a}" ${String(a) === String(v) ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`;
    const D = [
        [5, '月〜金'],
        [6, '月〜土'],
      ],
      P = [
        [4, '1〜4限'],
        [5, '1〜5限'],
        [6, '1〜6限'],
      ];
    gid('tpRoot').innerHTML =
      `<p class="bento-panel-desc"><b>${me.auto ? 'マス目を自動で見つけました。' : 'マス目を自動で見つけられませんでした。'}</b>青い線を指で動かして、授業のマスに合わせてください（曜日や時刻の見出しは入れません）。</p>
      <div class="tp-stage"><div id="tpIn"><canvas id="tpCv"></canvas><div id="tpLines"></div></div></div>
      <div class="te-2">${sel('tpD', me.flip ? ny : nx, D, '曜日')}${sel('tpP', me.flip ? nx : ny, P, '時限')}</div><label class="tp-flip"><input type="checkbox" id="tpFlip" ${me.flip ? 'checked' : ''}> 曜日が縦に並んでいる表</label>
      <div class="sm-bar"><div class="sm-btns"><button class="btn btn-secondary" id="tpBack">選び直す</button><button class="btn btn-primary" id="tpGo">この枠で読み取る</button></div></div>`;
    const c = gid('tpCv');
    c.width = me.cv.width;
    c.height = me.cv.height;
    c.getContext('2d').drawImage(me.cv, 0, 0);
    const lines = gid('tpLines'),
      W = me.cv.width,
      H = me.cv.height;
    const draw = () => {
      const [x0, x1, y0, y1] = [
        me.xs[0] / W,
        me.xs[me.xs.length - 1] / W,
        me.ys[0] / H,
        me.ys[me.ys.length - 1] / H,
      ].map((v) => v * 100);
      lines.innerHTML =
        me.xs
          .map(
            (x, i) =>
              `<div class="v" data-a="xs" data-i="${i}" style="left:${(x / W) * 100}%;top:${y0}%;height:${y1 - y0}%"></div>`
          )
          .join('') +
        me.ys
          .map(
            (y, i) =>
              `<div class="h" data-a="ys" data-i="${i}" style="top:${(y / H) * 100}%;left:${x0}%;width:${x1 - x0}%"></div>`
          )
          .join('');
    };
    draw();
    let g = null;
    // 一番近い線をつかむ。外側の線は全体の伸び縮み、内側の線はその1本だけ動く
    lines.onpointerdown = (e) => {
      const r = lines.getBoundingClientRect(),
        px = e.clientX - r.left,
        py = e.clientY - r.top;
      let b = null;
      [
        ['xs', px, r.width / W],
        ['ys', py, r.height / H],
      ].forEach(([a, p, k]) =>
        me[a].forEach((v, i) => {
          const q = Math.abs(v * k - p);
          if (q < 26 && (!b || q < b.q)) b = { a, i, q, k, o: r[a === 'xs' ? 'left' : 'top'] };
        })
      );
      if (!b) return;
      g = b;
      lines.setPointerCapture(e.pointerId);
      e.preventDefault();
    };
    lines.onpointermove = (e) => {
      if (!g) return;
      const A = me[g.a],
        n = A.length - 1,
        max = g.a === 'xs' ? W : H;
      let v = Math.max(0, Math.min(max, ((g.a === 'xs' ? e.clientX : e.clientY) - g.o) / g.k));
      const mg = max * 0.03;
      if (g.i === 0) {
        const z = A[n];
        v = Math.min(v, z - mg * n);
        const o = A[0];
        me[g.a] = A.map((q) => z - ((z - q) * (z - v)) / (z - o));
      } else if (g.i === n) {
        const z = A[0];
        v = Math.max(v, z + mg * n);
        const o = A[n];
        me[g.a] = A.map((q) => z + ((q - z) * (v - z)) / (o - z));
      } else A[g.i] = Math.max(A[g.i - 1] + mg, Math.min(A[g.i + 1] - mg, v));
      draw();
    };
    lines.onpointerup = lines.onpointercancel = () => {
      g = null;
    };
    const re = () => {
      const d = Number(gid('tpD').value),
        p = Number(gid('tpP').value),
        f = gid('tpFlip').checked,
        a = f ? p : d,
        b = f ? d : p;
      me.flip = f;
      const xs = me.xs,
        ys = me.ys;
      if (xs.length - 1 !== a) me.xs = tpEven(xs[0], xs[xs.length - 1], a);
      if (ys.length - 1 !== b) me.ys = tpEven(ys[0], ys[ys.length - 1], b);
      draw();
    };
    ['tpD', 'tpP', 'tpFlip'].forEach((id) => {
      gid(id).onchange = re;
    });
    gid('tpBack').onclick = openTtPhoto;
    gid('tpGo').onclick = tpRead;
    re();
    modalBody.scrollTop = 0;
  }
  // 1マスを切り出し、白地に黒文字へ整える。文字がなさそうなら null
  function tpCell(x0, y0, x1, y1) {
    const ix = (x1 - x0) * 0.035,
      iy = (y1 - y0) * 0.035,
      sw = x1 - x0 - ix * 2,
      sh = y1 - y0 - iy * 2,
      k = Math.max(1, Math.min(4, 520 / sw)),
      pad = 24,
      c = document.createElement('canvas');
    c.width = Math.round(sw * k) + pad * 2;
    c.height = Math.round(sh * k) + pad * 2;
    const q = c.getContext('2d', { willReadFrequently: true });
    q.imageSmoothingQuality = 'high';
    q.drawImage(tp.cv, x0 + ix, y0 + iy, sw, sh, pad, pad, c.width - pad * 2, c.height - pad * 2);
    const w = c.width - pad * 2,
      h = c.height - pad * 2,
      D = q.getImageData(pad, pad, w, h),
      a = D.data,
      H = new Uint32Array(256),
      n = w * h,
      L = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const v = Math.round(a[i * 4] * 0.3 + a[i * 4 + 1] * 0.59 + a[i * 4 + 2] * 0.11);
      L[i] = v;
      H[v]++;
    }
    const pc = (p) => {
      let s = 0;
      for (let i = 0; i < 256; i++) {
        s += H[i];
        if (s >= n * p) return i;
      }
      return 255;
    };
    let bg = 0;
    {
      let m = 0;
      for (let i = 2; i < 254; i++) {
        const s = H[i - 2] + H[i - 1] + H[i] + H[i + 1] + H[i + 2];
        if (s > m) {
          m = s;
          bg = i;
        }
      }
      if (H[255] + H[254] > m) bg = 255;
    }
    const lo = pc(0.008),
      hi = pc(0.992),
      inv = hi - bg > bg - lo,
      sp = inv ? hi - bg : bg - lo;
    if (sp < 45) return null;
    let ink = 0;
    for (let i = 0; i < n; i++) {
      const df = Math.max(0, inv ? L[i] - bg : bg - L[i]) / sp;
      if (df > 0.5) ink++;
      const v = 255 - Math.min(255, (Math.max(0, df - 0.12) / 0.7) * 255);
      a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = v;
      a[i * 4 + 3] = 255;
    }
    if (ink < n * 0.004) return null;
    q.fillStyle = '#fff';
    q.fillRect(0, 0, c.width, c.height);
    q.putImageData(D, pad, pad);
    return c;
  }
  function tpSplit(text) {
    const J = '[\\u3040-\\u30ff\\u3400-\\u9fff々ー]',
      room =
        /^(?:教室[:：]?\s*)?((?:[A-Za-z]{1,3}|[東西南北中]|\d{1,2}(?=\s*[-‐－―ー])|\d{1,2}号館|[東西南北中]?棟)?\s*[-‐－―ー]?\s*\d{2,4}[A-Za-z]?(?:教室|番教室|室)?|.*(?:教室|号館.*|[\u3400-\u9fff]館|ホール|オンライン|実習室|演習室|ラボ))$/,
      ls = String(text)
        .normalize('NFKC')
        .split('\n')
        .map((l) =>
          l
            .replace(/[|｜_~^`"“”]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
        )
        .filter(
          (l) =>
            /[A-Za-z0-9\u3040-\u9fff]/.test(l) &&
            !/^\d{5,}$/.test(l) &&
            (l.length > 1 || /[\u3400-\u9fff]/.test(l))
        );
    const jn = (l) => l.replace(new RegExp(`(${J}) +(?=${J})`, 'g'), '$1');
    let r = '',
      t = '';
    const nm = [];
    ls.forEach((l, i) => {
      const z = jn(l).trim();
      if (i && !r && room.test(z)) r = z.replace(/^教室[:：]?\s*/, '').replace(/\s+/g, '');
      else if (
        i &&
        !t &&
        (r ||
          /先生$|教授$|講師$/.test(z) ||
          /^[\u3400-\u9fff々]{1,4} [\u3400-\u9fff々\u3040-\u30ff]{1,4}$/.test(l))
      )
        t = z.replace(/(先生|教授|講師)$/, '');
      else nm.push(z);
    });
    return {
      name: nm.reduce((s, x) => s + (/[A-Za-z0-9]$/.test(s) && /^[A-Za-z]/.test(x) ? ' ' : '') + x, ''),
      room: r,
      teacher: t,
    };
  }
  const tpLib = () =>
    window.Tesseract
      ? Promise.resolve()
      : new Promise((ok, ng) => {
          const s = document.createElement('script');
          s.src = OCR_SRC;
          s.onload = ok;
          s.onerror = () => {
            s.remove();
            ng(new Error('lib'));
          };
          document.head.appendChild(s);
        });
  async function tpRead() {
    const me = tp,
      cells = [];
    for (let r = 0; r < me.ys.length - 1; r++)
      for (let c = 0; c < me.xs.length - 1; c++) {
        const cv = tpCell(me.xs[c], me.ys[r], me.xs[c + 1], me.ys[r + 1]);
        if (cv) {
          const th = document.createElement('canvas'),
            sw = me.xs[c + 1] - me.xs[c],
            sh = me.ys[r + 1] - me.ys[r];
          th.width = 240;
          th.height = Math.round((240 * sh) / sw);
          th.getContext('2d').drawImage(me.cv, me.xs[c], me.ys[r], sw, sh, 0, 0, th.width, th.height);
          cells.push({
            key: me.flip ? `${r + 1}_${c + 1}` : `${c + 1}_${r + 1}`,
            cv,
            img: th.toDataURL('image/jpeg', 0.8),
          });
        }
      }
    if (!cells.length) {
      toast('文字のあるマスが見つかりません。枠を合わせてください');
      return;
    }
    gid('tpRoot').innerHTML =
      `<div class="tp-prog"><b id="tpMsg">読み取りの準備をしています…</b><div class="progress-bg"><div class="progress-fill" id="tpFill" style="width:3%;background:var(--primary)"></div></div><p class="text-muted">初回は読み取り用データをダウンロードするため、時間がかかることがあります。</p></div>`;
    try {
      await tpLib();
      if (me.stop) return;
      me.worker = await window.Tesseract.createWorker('jpn', 1);
      if (me.stop) {
        me.worker.terminate();
        return;
      }
      await me.worker.setParameters({ tessedit_pageseg_mode: '6' });
      const out = [];
      for (let i = 0; i < cells.length; i++) {
        if (me.stop) return;
        if (gid('tpMsg')) {
          gid('tpMsg').textContent = `読み取り中… ${i + 1} / ${cells.length}`;
          gid('tpFill').style.width = ((i + 1) / cells.length) * 100 + '%';
        }
        const { data } = await me.worker.recognize(cells[i].cv),
          s = tpSplit(data.text);
        if (s.name || s.room)
          out.push({ ...s, key: cells[i].key, img: cells[i].img, low: Number(data.confidence) < 70 });
      }
      me.worker.terminate();
      me.worker = null;
      if (me.stop || !gid('tpRoot')) return;
      if (!out.length) throw new Error('empty');
      tpReview(out);
    } catch (e) {
      if (me.stop || !gid('tpRoot')) return;
      if (me.worker) {
        me.worker.terminate();
        me.worker = null;
      }
      gid('tpRoot').innerHTML =
        `<div class="tp-prog"><b>${e.message === 'empty' ? '授業名を読み取れませんでした' : '読み取りを始められませんでした'}</b><p class="text-muted">${e.message === 'empty' ? '枠を合わせ直すか、もっと大きく写った画像で試してください。' : '通信できる場所でもう一度試してください。'}AIアプリの答えを貼り付ける方法も使えます。</p><button class="btn btn-primary btn-block" id="tpRe">枠の調整にもどる</button><button class="btn btn-secondary btn-block" id="tpAlt" style="margin-top:8px">別の方法を使う</button></div>`;
      gid('tpRe').onclick = tpAdjust;
      gid('tpAlt').onclick = () => {
        openTtPhoto();
        gid('tpAi').open = true;
      };
    }
  }
  function tpReview(rows) {
    const nm = (k) => DOWN[k[0]] + k.slice(2) + '限';
    rows.sort((a, b) => a.key.localeCompare(b.key));
    rows.forEach((r) => {
      const o = state.timetable[r.key];
      if (o && o.name === r.name) {
        r.room = r.room || o.room || '';
        r.teacher = r.teacher || o.teacher || '';
      }
    });
    gid('tpRoot').innerHTML =
      `<p class="bento-panel-desc"><b>${rows.length}コマ見つかりました。</b>写真と見比べて、違うところを直してください。チェックを外したコマは登録しません。</p>${rows
        .map((r, i) => {
          const old = state.timetable[r.key];
          return `<div class="tp-row" data-r="${i}"><div class="tp-rh"><label><input type="checkbox" data-k="on" checked> <b>${nm(r.key)}</b></label>${r.low ? '<span class="wr">要確認</span>' : ''}${old && old.name ? `<span>今の「${esc(old.name)}」を書きかえ</span>` : ''}</div>${r.img ? `<img src="${r.img}" alt="${nm(r.key)}の写真">` : ''}<input class="form-control" data-k="name" value="${esc(r.name)}" placeholder="授業名" aria-label="${nm(r.key)}の授業名"><div class="te-2"><input class="form-control" data-k="room" value="${esc(r.room)}" placeholder="教室" aria-label="教室"><input class="form-control" data-k="teacher" value="${esc(r.teacher)}" placeholder="先生" aria-label="先生"></div></div>`;
        })
        .join('')}
      <p class="text-muted">写真になかったコマは、今のまま残ります。出欠やメモの記録も消えません。</p><div class="sm-bar"><div class="sm-btns"><button class="btn btn-secondary" id="tpBack">やり直す</button><button class="btn btn-primary" id="tpSave">時間割に登録</button></div></div>`;
    modalBody.scrollTop = 0;
    gid('tpBack').onclick = () => (tp && tp.cv ? tpAdjust() : openTtPhoto());
    gid('tpSave').onclick = () => {
      const T = state.timetable,
        col = {},
        used = Object.values(T)
          .filter((c) => c && c.name)
          .map((c) => {
            col[c.name] = c.color;
            return c.color;
          }),
        free = [
          '#3b82f6',
          '#10b981',
          '#8b5cf6',
          '#f97316',
          '#ec4899',
          '#14b8a6',
          '#6366f1',
          '#ef4444',
          '#06b6d4',
          '#64748b',
          '#f43f5e',
          '#eab308',
        ].sort((a, b) => used.includes(a) - used.includes(b));
      let n = 0,
        q = 0;
      document.querySelectorAll('#tpRoot .tp-row').forEach((el) => {
        const v = (k) => el.querySelector(`[data-k="${k}"]`),
          name = v('name').value.trim(),
          key = rows[Number(el.dataset.r)].key;
        if (!v('on').checked || !name) return;
        const d = { name, room: v('room').value.trim(), teacher: v('teacher').value.trim() };
        if (T[key] && T[key].name) Object.assign(T[key], d);
        else {
          const c = col[name] || (col[name] = free[q++ % free.length]);
          T[key] = { ...d, color: c, maxAbsences: 5, attendance: {}, todos: [], memos: [] };
        }
        if (key[0] === '6') state.settings.showSat = true;
        if (key.slice(2) === '6') state.settings.show6th = true;
        n++;
      });
      if (!n) {
        toast('登録するコマがありません');
        return;
      }
      saveState();
      tpStop();
      closeModal();
      renderTimetable();
      toast(`${n}コマを時間割に登録しました`);
    };
  }
  gid('ttPhotoBtn').addEventListener('click', openTtPhoto);

  // ===== 閲覧・書き出し（見るだけの画面／PDF・画像で保存） =====
  const PW = 794,
    PH = 1123,
    PM = 44,
    PF =
      '-apple-system, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans CJK JP", "Yu Gothic", sans-serif';
  const vw = {
    kind: 'cal',
    ym: '',
    year: 0,
    job: '',
    tt: '',
    opt: { jobs: true, money: false, done: true, draft: false },
    seq: 0,
    png: [],
    jpg: [],
    urls: [],
    name: '',
  };
  const vwDow = (ds) => {
    const d = new Date(ds + 'T00:00:00').getDay();
    return { d, c: d === 0 || isHoliday(ds) ? '#dc2626' : d === 6 ? '#2563eb' : '#111827' };
  };
  // A4の紙に書いていく小さな道具
  function paper(title, sub) {
    const pages = [];
    let c,
      y = 0;
    const P = {
      get y() {
        return y;
      },
      set y(v) {
        y = v;
      },
      get c() {
        return c;
      },
      bottom: PH - 56,
      L: PM,
      R: PW - PM,
      W: PW - PM * 2,
      pages,
      font(size, bold) {
        c.font = `${bold ? 700 : 400} ${size}px ${PF}`;
      },
      cut(s, max) {
        s = String(s ?? '');
        if (c.measureText(s).width <= max) return s;
        const a = Array.from(s);
        while (a.length && c.measureText(a.join('') + '…').width > max) a.pop();
        return a.join('') + '…';
      },
      t(s, x, yy, o = {}) {
        P.font(o.size || 17, o.bold);
        c.fillStyle = o.color || '#111827';
        c.textAlign = o.align || 'left';
        c.textBaseline = 'middle';
        c.fillText(o.max ? P.cut(s, o.max) : String(s ?? ''), x, yy);
        c.textAlign = 'left';
      },
      box(x, yy, w, h, fill, stroke, r = 0) {
        c.beginPath();
        if (r && c.roundRect) c.roundRect(x, yy, w, h, r);
        else c.rect(x, yy, w, h);
        if (fill) {
          c.fillStyle = fill;
          c.fill();
        }
        if (stroke) {
          c.strokeStyle = stroke;
          c.lineWidth = 1;
          c.stroke();
        }
      },
      line(yy, color = '#e5e7eb') {
        c.fillStyle = color;
        c.fillRect(P.L, yy, P.W, 1);
      },
      wrap(s, size, max) {
        P.font(size);
        const out = [];
        String(s ?? '')
          .split('\n')
          .forEach((l) => {
            let cur = '';
            for (const ch of l) {
              if (cur && c.measureText(cur + ch).width > max) {
                out.push(cur);
                cur = ch;
              } else cur += ch;
            }
            out.push(cur);
          });
        return out;
      },
      page() {
        const cv = document.createElement('canvas');
        cv.width = PW * 2;
        cv.height = PH * 2;
        c = cv.getContext('2d');
        c.scale(2, 2);
        c.fillStyle = '#fff';
        c.fillRect(0, 0, PW, PH);
        pages.push(cv);
        P.t(title, P.L, 62, { size: 30, bold: true, max: P.W });
        if (sub) P.t(sub, P.L, 96, { size: 16, color: '#4b5563', max: P.W });
        y = sub ? 122 : 98;
      },
      need(h) {
        if (y + h > P.bottom) {
          P.page();
          return true;
        }
        return false;
      },
      head(s, color = '#111827') {
        P.need(80);
        y += 10;
        P.box(P.L, y + 4, 5, 22, color);
        P.t(s, P.L + 14, y + 15, { size: 19, bold: true, color, max: P.W - 14 });
        y += 38;
      },
      empty(s) {
        P.t(s, PW / 2, y + 60, { size: 18, color: '#6b7280', align: 'center' });
        y += 120;
      },
      done() {
        const n = pages.length;
        pages.forEach((cv, i) => {
          c = cv.getContext('2d');
          P.t(`マイカレ　${todayStr().replace(/-/g, '/')} 作成`, P.L, PH - 28, {
            size: 12,
            color: '#6b7280',
          });
          if (n > 1) P.t(`${i + 1} / ${n}`, P.R, PH - 28, { size: 12, color: '#6b7280', align: 'right' });
        });
        return pages;
      },
    };
    P.page();
    return P;
  }
  const vwYm = () => {
    const [Y, M] = vw.ym.split('-').map(Number);
    return [Y, M];
  };
  function vwCal() {
    const [Y, M] = vwYm(),
      P = paper(`${Y}年${M}月`, 'カレンダー'),
      lead = new Date(Y, M - 1, 1).getDay(),
      dim = new Date(Y, M, 0).getDate(),
      rows = Math.ceil((lead + dim) / 7),
      cw = P.W / 7,
      top = P.y + 30,
      ch = Math.min(168, (P.bottom - top) / rows);
    DOWN.forEach((w, i) =>
      P.t(w, P.L + cw * (i + 0.5), P.y + 13, {
        size: 16,
        bold: true,
        align: 'center',
        color: i === 0 ? '#dc2626' : i === 6 ? '#2563eb' : '#374151',
      })
    );
    for (let i = 0; i < rows * 7; i++) {
      const x = P.L + cw * (i % 7),
        y = top + ch * Math.floor(i / 7),
        d = i - lead + 1,
        inM = d >= 1 && d <= dim;
      if (!inM) {
        P.box(x, y, cw, ch, '#f3f4f6', '#d1d5db');
        continue;
      }
      const ds = `${vw.ym}-${String(d).padStart(2, '0')}`,
        w = vwDow(ds),
        hn = window.mykaleHoliday ? window.mykaleHoliday(ds) : '';
      const vb = isShown('vac') ? vacBand(ds, i % 7) : null,
        vc =
          vb &&
          {
            'vac-sp': ['#fdf2f8', '#db2777'],
            'vac-su': ['#fffbeb', '#b45309'],
            'vac-wi': ['#eff6ff', '#2563eb'],
            'vac-ot': ['#f3f4f6', '#4b5563'],
          }[vb.cls];
      P.box(x, y, cw, ch, hn ? '#fef2f2' : vc ? vc[0] : '#fff', '#d1d5db');
      if (vb) {
        const nm = /&nbsp;/.test(vb.html) ? '' : vb.html.replace(/<[^>]+>/g, '');
        P.box(x + 1, y + ch - 17, cw - 1, 15, vc[1]);
        if (nm) P.t(nm, x + 6, y + ch - 9, { size: 11, bold: true, color: '#fff', max: cw - 10 });
      }
      P.t(d, x + 6, y + 14, { size: 17, bold: true, color: w.c });
      if (hn)
        P.t(hn, x + cw - 5, y + 14, { size: 11, bold: true, color: '#dc2626', align: 'right', max: cw - 34 });
      const ev = getEventsForDate(ds).filter((e) => vw.opt.jobs || !e.ev.jobId),
        room = ch - 30 - (vb ? 16 : 0),
        tall = ev.reduce((s, e) => s + (e.ev.startTime ? 37 : 22), 0) <= room,
        max = Math.floor(room / 22);
      let yy = y + 27;
      const show = tall ? ev : ev.slice(0, ev.length > max ? max - 1 : max);
      show.forEach(({ ev: e, isTarget }) => {
        const two = tall && e.startTime,
          h = two ? 34 : 19;
        P.box(x + 3, yy, cw - 6, h, e.color || '#64748b', null, 4);
        if (two)
          P.t(e.startTime + (e.endTime ? '〜' + e.endTime : ''), x + 7, yy + 10, {
            size: 11.5,
            color: inkOn(e.color || '#64748b'),
            bold: true,
            max: cw - 14,
          });
        P.t((isTarget ? '🎯' : '') + (e.cd || '') + e.title, x + 7, yy + (two ? 24 : 10), {
          size: 13,
          bold: true,
          color: inkOn(e.color || '#64748b'),
          max: cw - 14,
        });
        yy += h + 3;
      });
      if (show.length < ev.length)
        P.t(`ほか${ev.length - show.length}件`, x + 7, yy + 9, { size: 12, color: '#4b5563' });
    }
    return P.done();
  }
  function vwList() {
    const [Y, M] = vwYm(),
      P = paper(`${Y}年${M}月の予定・ToDo`, vw.opt.jobs ? 'バイトのシフトを含む' : 'バイトのシフトを除く'),
      dim = new Date(Y, M, 0).getDate();
    let n = 0;
    for (let d = 1; d <= dim; d++) {
      const ds = `${vw.ym}-${String(d).padStart(2, '0')}`,
        ev = getEventsForDate(ds).filter((e) => (vw.opt.jobs || !e.ev.jobId) && (vw.opt.done || !e.ev.done)),
        hn = window.mykaleHoliday ? window.mykaleHoliday(ds) : '';
      if (!ev.length) continue;
      const w = vwDow(ds);
      ev.forEach((x, i) => {
        n++;
        const np = P.need(36),
          e = x.ev;
        if (i === 0 || np) {
          P.line(P.y);
          P.t(`${d}日（${DOWN[w.d]}）`, P.L + 4, P.y + (hn ? 12 : 18), { size: 17, bold: true, color: w.c });
          if (hn) P.t(hn, P.L + 4, P.y + 28, { size: 10.5, color: '#dc2626', max: 92 });
        }
        P.box(P.L + 104, P.y + 8, 5, 20, e.color || '#64748b', null, 2);
        P.t(e.startTime ? e.startTime + (e.endTime ? '〜' + e.endTime : '') : '終日', P.L + 120, P.y + 18, {
          size: 15,
          color: '#4b5563',
        });
        P.t((e.done ? '✓ ' : '') + (x.isTarget ? '【目標】' : '') + e.title, P.L + 232, P.y + 18, {
          size: 17,
          bold: true,
          color: e.done ? '#6b7280' : '#111827',
          max: P.W - 340,
        });
        P.t(e.category || '', P.R - 4, P.y + 18, { size: 13, color: '#6b7280', align: 'right' });
        P.y += 36;
      });
    }
    if (!n) P.empty('この月の予定はありません');
    return P.done();
  }
  function vwShift() {
    const [Y, M] = vwYm(),
      one = jobById(vw.job),
      P = paper(`${Y}年${M}月 シフト表`, one ? one.name : 'すべての勤務先'),
      $ = vw.opt.money;
    const hit = (id) => jobById(id) && (!one || id === one.id),
      rows = state.events
        .filter((e) => hit(e.jobId) && e.startTime && e.endTime && e.date.slice(0, 7) === vw.ym)
        .map((e) => ({ date: e.date, s: e.startTime, e: e.endTime, j: jobById(e.jobId), c: e.color, ev: e }))
        .concat(
          vw.opt.draft
            ? (state.shiftDrafts || [])
                .filter((x) => hit(x.jobId) && x.date.slice(0, 7) === vw.ym)
                .map((x) => ({
                  date: x.date,
                  s: x.start,
                  e: x.end,
                  j: jobById(x.jobId),
                  c: draftColor(x),
                  draft: 1,
                }))
            : []
        )
        .sort((a, b) => (a.date + a.s).localeCompare(b.date + b.s));
    if (!rows.length) {
      P.empty('この月のシフトはありません');
      return P.done();
    }
    let h = 0,
      p = 0;
    rows.forEach((r) => {
      r.k = r.ev ? shiftPay(r.ev, r.j) : calcShiftPay(r.s, r.e, r.j, r.date);
      h += r.k.workHours;
      p += r.k.total;
    });
    P.box(P.L, P.y, P.W, 50, '#f3f4f6', null, 10);
    P.t(
      `${new Set(rows.map((r) => r.date)).size}日・${rows.length}回　実働 ${Math.round(h * 100) / 100}時間${$ ? `　見込み ${yen(p)}` : ''}`,
      P.L + 16,
      P.y + 25,
      { size: 19, bold: true, max: P.W - 32 }
    );
    P.y += 64;
    let last = '';
    rows.forEach((r) => {
      if (P.need(38)) last = '';
      const w = vwDow(r.date);
      P.line(P.y);
      if (last !== r.date)
        P.t(
          `${M}/${Number(r.date.slice(8))}（${DOWN[w.d]}${isHoliday(r.date) ? '・祝' : ''}）`,
          P.L + 4,
          P.y + 19,
          { size: 17, bold: true, color: w.c }
        );
      last = r.date;
      P.box(P.L + 126, P.y + 9, 5, 20, r.c || r.j.color || '#64748b', null, 2);
      P.t(`${r.s}〜${r.e}`, P.L + 142, P.y + 19, { size: 18, bold: true });
      P.t(r.j.name + (r.draft ? '（下書き）' : ''), P.L + 276, P.y + 19, { size: 16, max: $ ? 220 : 320 });
      P.t(`${Math.round(r.k.workHours * 100) / 100}h`, $ ? P.R - 104 : P.R - 4, P.y + 19, {
        size: 16,
        align: 'right',
        color: '#374151',
      });
      if ($) P.t(yen(r.k.total), P.R - 4, P.y + 19, { size: 17, bold: true, align: 'right' });
      P.y += 38;
    });
    P.line(P.y);
    return P.done();
  }
  function vwSheet() {
    const [Y, M] = vwYm(),
      j = jobById(vw.job) || activeJobs()[0],
      P = paper(`${Y}年${M}月 シフト希望`, j ? j.name : ''),
      ws = (j && j.wishSheet && j.wishSheet[vw.ym]) || {},
      dim = new Date(Y, M, 0).getDate();
    if (!Object.keys(ws).length) {
      P.empty('この月の希望表はまだ入力されていません');
      return P.done();
    }
    const h = Math.min(30, (P.bottom - P.y) / dim);
    for (let d = 1; d <= dim; d++) {
      const ds = `${vw.ym}-${String(d).padStart(2, '0')}`,
        w = vwDow(ds),
        x = ws[ds];
      P.box(P.L, P.y, P.W, h, x && x.s === 'ng' ? '#f3f4f6' : '#fff', '#d1d5db');
      P.t(`${M}/${d}（${DOWN[w.d]}${isHoliday(ds) ? '・祝' : ''}）`, P.L + 12, P.y + h / 2, {
        size: 16,
        bold: true,
        color: w.c,
      });
      P.t(
        !x ? '—' : x.s === 'ok' ? '○ 終日OK' : x.s === 'ng' ? '×' : `${x.from}〜${x.to}`,
        P.L + 190,
        P.y + h / 2,
        { size: 17, bold: !!x, color: !x ? '#6b7280' : x.s === 'ng' ? '#b91c1c' : '#111827' }
      );
      P.y += h;
    }
    return P.done();
  }
  function vwTt() {
    const [yr, tm] = vw.tt.split('-'),
      set = vw.tt === ttKey() ? state.timetable : (state.ttSets || {})[vw.tt] || {},
      P = paper('時間割', `${yr}年 ${tm === 'spring' ? '春学期' : '秋学期'}`),
      pt = state.settings.periodTimes || DEFAULT_PERIOD_TIMES,
      has = (f) => Object.keys(set).some((k) => set[k] && set[k].name && f(k));
    const days = state.settings.showSat || has((k) => k[0] === '6') ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5],
      n = state.settings.show6th || has((k) => k.slice(2) === '6') ? 6 : 5,
      lw = 82,
      cw = (P.W - lw) / days.length,
      top = P.y + 36,
      ch = Math.min(150, (P.bottom - top) / n);
    P.box(P.L, P.y, P.W, 36, '#f3f4f6', '#d1d5db');
    days.forEach((d, i) =>
      P.t(DOWN[d], P.L + lw + cw * (i + 0.5), P.y + 18, { size: 18, bold: true, align: 'center' })
    );
    for (let p = 1; p <= n; p++) {
      const y = top + ch * (p - 1);
      P.box(P.L, y, lw, ch, '#f3f4f6', '#d1d5db');
      P.t(p, P.L + lw / 2, y + ch / 2 - 12, { size: 22, bold: true, align: 'center' });
      P.t(pt[p] || '', P.L + lw / 2, y + ch / 2 + 14, {
        size: 12,
        align: 'center',
        color: '#4b5563',
        max: lw - 6,
      });
      days.forEach((d, i) => {
        const x = P.L + lw + cw * i,
          c = set[d + '_' + p];
        P.box(x, y, cw, ch, '#fff', '#d1d5db');
        if (!c || !c.name) return;
        P.box(x + 3, y + 3, cw - 6, ch - 6, tintHex(c.color), null, 12);
        P.font(17, true);
        P.c.font = `700 17px ${PF}`;
        const ls = P.wrap(c.name, 17.5, cw - 24);
        ls.slice(0, 4).forEach((l, k) =>
          P.t(k === 3 && ls.length > 4 ? l.slice(0, -1) + '…' : l, x + 12, y + 24 + k * 22, {
            size: 17,
            bold: true,
            max: cw - 22,
          })
        );
        if (c.room) {
          P.font(14, true);
          const rw = Math.min(cw - 20, P.c.measureText(c.room).width + 18);
          P.box(x + 10, y + ch - 32, rw, 23, '#fff', '#d1d5db', 11);
          P.t(c.room, x + 19, y + ch - 20, { size: 14, bold: true, max: rw - 16 });
        }
      });
    }
    return P.done();
  }
  function vwSalary() {
    const Y = vw.year,
      P = paper(`${Y}年 ${otherSum(Y).L.length ? '' : 'バイト'}収入`, '支給月ごとの見込み（1〜12月）'),
      oth = otherSum(Y),
      m = Array.from({ length: 13 }, () => ({ w: 0, t: 0, o: 0 }));
    oth.L.forEach((x) => {
      m[Number(x.date.slice(5, 7))][x.tx === 'wage' ? 'w' : 'o'] += oiNet(x);
    });
    payLedger(Y).forEach((x) => {
      m[x.month].w += x.uw;
      m[x.month].t += x.ut;
    });
    state.manualIncomes.forEach((x) => {
      if (Number(x.year) === Y) m[Number(x.month)].w += Number(x.amount || 0);
    });
    const w = m.reduce((s, x) => s + x.w, 0),
      t = m.reduce((s, x) => s + x.t, 0);
    P.box(P.L, P.y, P.W, 74, '#f3f4f6', null, 12);
    P.t('年間合計', P.L + 18, P.y + 37, { size: 18, bold: true });
    P.t(yen(w + t + oth.rest), P.R - 18, P.y + 37, { size: 32, bold: true, align: 'right' });
    P.y += 92;
    const ox = oth.L.some((x) => x.tx !== 'wage'),
      col = ox ? [P.L + 230, P.L + 370, P.L + 530, P.R - 6] : [P.L + 380, P.L + 540, P.R - 6];
    (ox ? ['給与', '交通費', 'バイト以外', '合計'] : ['給与', '交通費', '合計']).forEach((s, i) =>
      P.t(s, col[i], P.y + 14, { size: 15, bold: true, align: 'right', color: '#4b5563' })
    );
    P.y += 28;
    for (let i = 1; i <= 12; i++) {
      P.line(P.y);
      P.t(`${i}月`, P.L + 6, P.y + 18, { size: 17, bold: true });
      [m[i].w, m[i].t, ...(ox ? [m[i].o] : []), m[i].w + m[i].t + m[i].o].forEach((v, k) =>
        P.t(yen(v), col[k], P.y + 18, {
          size: 17,
          bold: k === col.length - 1,
          align: 'right',
          color: v ? '#111827' : '#6b7280',
        })
      );
      P.y += 36;
    }
    P.line(P.y);
    const defs = wallDefsForYear(Y);
    if (defs) {
      P.y += 12;
      P.head('年収の壁');
      defs
        .filter((d) => (state.settings.selectedWalls || []).includes(d.id))
        .forEach((d) => {
          P.need(56);
          const v = wallVal(d, Y, w, t, oth),
            left = d.amount - v;
          P.t(d.label, P.L, P.y + 12, { size: 16, bold: true, max: 380 });
          P.t(left >= 0 ? `あと ${yen(left)}` : `${yen(-left)} 超過`, P.R, P.y + 12, {
            size: 16,
            bold: true,
            align: 'right',
            color: left < 0 ? '#b91c1c' : '#111827',
          });
          P.box(P.L, P.y + 26, P.W, 9, '#e5e7eb', null, 5);
          if (v)
            P.box(
              P.L,
              P.y + 26,
              Math.max(6, P.W * Math.min(1, v / d.amount)),
              9,
              left < 0 ? '#dc2626' : v / d.amount > 0.85 ? '#d97706' : '#16a34a',
              null,
              5
            );
          P.y += 50;
        });
      P.t(
        '金額は登録したシフトからの目安です。扶養や税金は勤務先・自治体で確認してください。',
        P.L,
        P.y + 10,
        { size: 12.5, color: '#4b5563', max: P.W }
      );
    }
    return P.done();
  }
  const vwCheck = (P, done, title, right) => {
    const ls = P.wrap(title, 17, P.W - 200),
      h = Math.max(36, ls.length * 23 + 12);
    P.need(h);
    P.line(P.y);
    P.box(P.L + 4, P.y + 9, 18, 18, done ? '#16a34a' : '#fff', done ? '#16a34a' : '#6b7280', 4);
    if (done) P.t('✓', P.L + 13, P.y + 19, { size: 14, bold: true, color: '#fff', align: 'center' });
    ls.forEach((l, i) => P.t(l, P.L + 34, P.y + 18 + i * 23, { color: done ? '#6b7280' : '#111827' }));
    if (right) P.t(right, P.R - 4, P.y + 18, { size: 14, color: '#4b5563', align: 'right' });
    P.y += h;
  };
  function vwShop() {
    const P = paper('準備・買い物メモ', ''),
      l = state.shopping.filter((x) => vw.opt.done || !x.done);
    if (!l.length) P.empty('メモはありません');
    SHOP_CATS.forEach((c) => {
      const a = l
        .filter((x) => shopCat(x)[0] === c[0])
        .sort(
          (p, q) => (p.done ? 1 : 0) - (q.done ? 1 : 0) || (p.date || '9999').localeCompare(q.date || '9999')
        );
      if (!a.length) return;
      P.head(`${c[1]} ${c[2]}`);
      a.forEach((x) => vwCheck(P, x.done, x.title, x.date ? `期限 ${x.date.replace(/-/g, '/')}` : ''));
      P.y += 10;
    });
    return P.done();
  }
  function vwCustom(cp) {
    const lay = cp.layout || 'check',
      P = paper(cp.name, ''),
      it = cp.items || [],
      para = (s, x, size, color) =>
        P.wrap(s, size, P.R - x - 8).forEach((l) => {
          P.need(size + 8);
          P.t(l, x, P.y + (size + 8) / 2, { size, color });
          P.y += size + 8;
        });
    if (lay === 'commute') {
      const all = normTrips(cp),
        srt = (a) => a.sort((p, q) => tripKey(p) - tripKey(q)),
        put = (h, ts) => {
          if (!ts.length) return;
          P.head(h);
          ts.forEach((t) => {
            const c = calcTrip(t);
            P.need(66 + t.legs.length * 30);
            P.t(`${goalName(t)}${goalTime(t) ? ' ' + goalTime(t) : ''}`, P.L + 14, P.y + 16, {
              size: 19,
              bold: true,
              max: 330,
            });
            P.t(`起床 ${hm(c.wake)}　出発 ${hm(c.leave)}　到着 ${hm(c.end)}`, P.R - 4, P.y + 16, {
              size: 16,
              bold: true,
              align: 'right',
            });
            P.y += 36;
            t.legs.forEach((l, i) => {
              const m = MODES[l.mode];
              P.box(P.L + 16, P.y + 3, 5, 22, m.c, null, 2);
              P.t(
                `${hm(c.dep[i])} ${l.from || (i ? '' : '家')} → ${hm(c.arr[i])} ${l.to || t.goal.place || '目的地'}`,
                P.L + 32,
                P.y + 14,
                { size: 17, max: P.W - 290 }
              );
              P.t(l.line || `${m.n}${c.ride[i] != null ? ` ${c.ride[i]}分` : ''}`, P.R - 4, P.y + 14, {
                size: 14,
                color: '#4b5563',
                align: 'right',
                max: 240,
              });
              P.y += 30;
            });
            P.y += 14;
          });
        };
      CM_DAYS.forEach((d) =>
        put(DOWN[d] + '曜日', srt(all.filter((t) => !t.date && !t.link && t.days.includes(d))))
      );
      const lk = srt(all.filter((t) => !t.date && t.link));
      [...new Set(lk.map((t) => linkName(t.link)))].forEach((n) =>
        put(
          `${n}がある日`,
          lk.filter((t) => linkName(t.link) === n)
        )
      );
      [...new Set(all.filter((t) => t.date && t.date >= todayStr()).map((t) => t.date))]
        .sort()
        .forEach((ds) => put(dayLabel(ds), srt(all.filter((t) => t.date === ds))));
      if (!all.length) P.empty('行き方の登録はまだありません');
      return P.done();
    }
    if (!it.length && !cp.memo) {
      P.empty('項目がありません');
      return P.done();
    }
    if (lay === 'cards')
      it.forEach((x) => {
        P.need(60);
        P.line(P.y);
        P.y += 8;
        P.t(x.title, P.L, P.y + 14, { size: 18, bold: true, max: P.W - 170 });
        if (x.tag) P.t(x.tag, P.R - 4, P.y + 14, { size: 14, color: '#4b5563', align: 'right', max: 150 });
        P.y += 30;
        if (x.note) para(x.note, P.L, 15, '#374151');
        P.y += 8;
      });
    else if (lay === 'memo') {
      if (cp.memo && !it.length) para(cp.memo, P.L, 16);
      it.forEach((x) => {
        P.head(`${x.title}${x.date ? `　${x.date}` : ''}`);
        para(x.body || '', P.L + 14, 16);
        P.y += 12;
      });
    } else if (lay === 'progress')
      it.forEach((x) => {
        const p = Number(x.goal) > 0 ? Math.min(100, Math.round((Number(x.cur) / Number(x.goal)) * 100)) : 0;
        P.need(62);
        P.t(x.name, P.L, P.y + 14, { size: 18, bold: true, max: 420 });
        P.t(`${x.cur} / ${x.goal}${x.unit || ''}（${p}%）`, P.R, P.y + 14, { size: 16, align: 'right' });
        P.box(P.L, P.y + 32, P.W, 12, '#e5e7eb', null, 6);
        if (p) P.box(P.L, P.y + 32, Math.max(8, (P.W * p) / 100), 12, '#2563eb', null, 6);
        P.y += 62;
      });
    else if (lay === 'kanban')
      [
        ['todo', '未着手', '#475569'],
        ['doing', '進行中', '#2563eb'],
        ['done', '完了', '#15803d'],
      ].forEach(([k, l, c]) => {
        const a = it.filter((x) => (x.status || 'todo') === k);
        P.head(`${l}（${a.length}）`, c);
        a.forEach((x) =>
          vwCheck(P, k === 'done', x.title, x.date ? `期限 ${x.date.replace(/-/g, '/')}` : '')
        );
        P.y += 10;
      });
    else
      it.filter((x) => vw.opt.done || !x.done).forEach((x) =>
        vwCheck(P, x.done, x.title, x.date ? `期限 ${x.date.replace(/-/g, '/')}` : '')
      );
    return P.done();
  }
  const vwKinds = () =>
    [
      ['cal', '📅 カレンダー'],
      ['list', '☑️ 予定・ToDo一覧'],
      ['shift', '💼 シフト表'],
      ['sheet', '📝 シフト希望表'],
      ['tt', '🎓 時間割'],
      ['cr', '📘 単位'],
      ['salary', '💴 バイト・収入'],
      ['shop', '🛒 準備・買い物'],
    ].concat(
      state.customPages.map((c) => ['cp:' + c.id, `${LAYOUT_ICONS[c.layout || 'check'] || '📌'} ${c.name}`])
    );
  // 今見ている画面に合わせた内容で開く
  function openView() {
    const p = currentPage,
      now = todayStr().slice(0, 7);
    vw.ym = now;
    if (p === 'calendar') {
      vw.kind = 'cal';
      vw.ym = `${calYear}-${String(calMonth + 1).padStart(2, '0')}`;
    } else if (p === 'timetable') {
      vw.kind = 'tt';
      vw.tt = ttKey();
    } else if (p === 'credits') vw.kind = 'cr';
    else if (p === 'salary') {
      vw.kind = 'salary';
      vw.year = salaryYear;
    } else if (p === 'jobs') {
      vw.kind = jv.view === 'shifts' ? 'shift' : 'sheet';
      vw.job = jv.jobId;
      vw.ym = (jv.view === 'shifts' ? jv.ym : jv.sheetYm) || now;
    } else if (p === 'shopping') vw.kind = 'shop';
    else if (p === 'custom') vw.kind = 'cp:' + currentCustomPageId;
    else if (p === 'home') vw.kind = 'list';
    navigateTo('view');
    window.scrollTo(0, 0);
  }
  function renderViewPage() {
    const el = gid('viewArea'),
      ks = vwKinds();
    if (!ks.some((k) => k[0] === vw.kind)) vw.kind = 'cal';
    vw.ym = vw.ym || todayStr().slice(0, 7);
    vw.year = vw.year || new Date().getFullYear();
    vw.tt = vw.tt || ttKey();
    const k = vw.kind,
      js = state.jobs;
    if (k === 'sheet' && !jobById(vw.job)) vw.job = (activeJobs()[0] || {}).id || '';
    if (vw.job && !jobById(vw.job)) vw.job = '';
    const month = ['cal', 'list', 'shift', 'sheet'].includes(k),
      [Y, M] = vwYm(),
      cp = k.slice(0, 3) === 'cp:' ? state.customPages.find((c) => 'cp:' + c.id === k) : null;
    const opts =
        { cal: ['jobs'], list: ['jobs', 'done'], shift: ['money', 'draft'], shop: ['done'] }[k] ||
        (cp && (cp.layout || 'check') === 'check' ? ['done'] : []),
      OL = {
        jobs: 'バイトを含める',
        money: '金額をのせる',
        done: '完了済みを含める',
        draft: '下書きを含める',
      };
    el.innerHTML = `<div class="card"><label class="form-label" for="vwKind">見る内容</label><select id="vwKind" class="form-control">${ks.map((x) => `<option value="${x[0]}" ${x[0] === k ? 'selected' : ''}>${esc(x[1])}</option>`).join('')}</select>
      ${['shift', 'sheet'].includes(k) && js.length ? `<select id="vwJob" class="form-control" style="margin-top:8px" aria-label="勤務先">${k === 'shift' ? '<option value="">すべての勤務先</option>' : ''}${js.map((x) => `<option value="${x.id}" ${x.id === vw.job ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : ''}
      ${k === 'tt' ? `<select id="vwTt" class="form-control" style="margin-top:8px" aria-label="学年と学期">${[1, 2, 3, 4].map((y) => ['spring', 'autumn'].map((t) => `<option value="${y}-${t}" ${vw.tt === y + '-' + t ? 'selected' : ''}>${y}年 ${t === 'spring' ? '春学期' : '秋学期'}</option>`).join('')).join('')}</select>` : ''}
      ${month || k === 'salary' ? `<div class="sm-nav" style="margin-top:10px"><button type="button" data-v="-1" aria-label="前へ">◀</button><b>${month ? `${Y}年${M}月` : `${vw.year}年`}</b><button type="button" data-v="1" aria-label="次へ">▶</button></div>` : ''}
      ${opts.length ? `<div class="jv-chips" style="margin:10px 0 0">${opts.map((o) => `<button type="button" class="vw-o ${vw.opt[o] ? 'on' : ''}" data-o="${o}" aria-pressed="${vw.opt[o]}">${vw.opt[o] ? '✓ ' : ''}${OL[o]}</button>`).join('')}</div>` : ''}</div>
      <div class="vw-save"><button type="button" class="btn btn-primary" id="vwImg" disabled>🖼 写真で保存</button><button type="button" class="btn btn-secondary" id="vwPdf" disabled>📄 PDFで保存</button></div>
      <div id="vwPages" class="vw-pages"></div><p class="text-muted" style="text-align:center;margin-top:8px">見るだけの画面です。タップすると大きく表示します。</p>`;
    vwDraw(cp);
  }
  const vwBlob = (cv, type, q) =>
    new Promise((ok, ng) => cv.toBlob((b) => (b ? ok(b) : ng(new Error('blob'))), type, q));
  async function vwDraw(cp) {
    const seq = ++vw.seq,
      k = vw.kind,
      box = gid('vwPages');
    try {
      const pages = cp
          ? vwCustom(cp)
          : {
              cal: vwCal,
              list: vwList,
              shift: vwShift,
              sheet: vwSheet,
              tt: vwTt,
              cr: vwCredits,
              salary: vwSalary,
              shop: vwShop,
            }[k](),
        png = [],
        jpg = [];
      for (const cv of pages) {
        png.push(await vwBlob(cv, 'image/png'));
        jpg.push(await vwBlob(cv, 'image/jpeg', 0.92));
        cv.width = cv.height = 0;
      }
      const pdf = await vwMakePdf(jpg);
      if (seq !== vw.seq || currentPage !== 'view') return;
      const label = (vwKinds().find((x) => x[0] === k) || [0, ''])[1]
        .replace(/^\S+\s/, '')
        .replace(/[\\/:*?"<>|\s・]+/g, '_');
      vw.name =
        'マイカレ_' +
        label +
        (['cal', 'list', 'shift', 'sheet'].includes(k) ? '_' + vw.ym : k === 'salary' ? '_' + vw.year : '');
      vw.png = png.map(
        (b, i) =>
          new File([b], vw.name + (png.length > 1 ? '_' + (i + 1) : '') + '.png', { type: 'image/png' })
      );
      vw.pdf = new File([pdf], vw.name + '.pdf', { type: 'application/pdf' });
      vw.urls.forEach((u) => URL.revokeObjectURL(u));
      vw.urls = png.map((b) => URL.createObjectURL(b));
      box.innerHTML = vw.urls
        .map((u, i) => `<img src="${u}" alt="${esc(label)} ${i + 1}ページ目" data-z="${i}">`)
        .join('');
      gid('vwImg').disabled = gid('vwPdf').disabled = false;
    } catch (err) {
      if (seq === vw.seq)
        box.innerHTML = '<div class="empty-state">表示を作れませんでした。もう一度開いてください。</div>';
    }
  }
  // JPEGを1ページ1枚で並べたPDFを作る（外部ライブラリ不要・オフライン可）
  async function vwMakePdf(jpgs) {
    const enc = new TextEncoder(),
      parts = [],
      off = [];
    let len = 0;
    const put = (x) => {
        const b = typeof x === 'string' ? enc.encode(x) : x;
        parts.push(b);
        len += b.length;
      },
      obj = (n, f) => {
        off[n] = len;
        put(`${n} 0 obj\n`);
        f();
        put('\nendobj\n');
      },
      N = jpgs.length;
    put('%PDF-1.4\n');
    put(new Uint8Array([37, 226, 227, 207, 211, 10]));
    obj(1, () => put('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () =>
      put(`<< /Type /Pages /Count ${N} /Kids [${jpgs.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`)
    );
    for (let i = 0; i < N; i++) {
      const a = 3 + i * 3,
        d = new Uint8Array(await jpgs[i].arrayBuffer()),
        cs = 'q 595.28 0 0 841.89 0 0 cm /I Do Q';
      obj(a, () =>
        put(
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /I ${a + 1} 0 R >> >> /Contents ${a + 2} 0 R >>`
        )
      );
      obj(a + 1, () => {
        put(
          `<< /Type /XObject /Subtype /Image /Width ${PW * 2} /Height ${PH * 2} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${d.length} >>\nstream\n`
        );
        put(d);
        put('\nendstream');
      });
      obj(a + 2, () => put(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
    }
    const x = len,
      n = 3 + N * 3;
    put(`xref\n0 ${n}\n0000000000 65535 f \n`);
    for (let i = 1; i < n; i++) put(String(off[i]).padStart(10, '0') + ' 00000 n \n');
    put(`trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  function vwSave(files) {
    const down = () => {
      files.forEach((f, i) =>
        setTimeout(() => {
          const u = URL.createObjectURL(f),
            a = document.createElement('a');
          a.href = u;
          a.download = f.name;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(u), 60000);
        }, i * 400)
      );
      toast('保存しました');
    };
    // スマホは共有メニュー（画像を保存／ファイルに保存）、パソコンはそのままダウンロード
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files }))
      navigator.share({ files }).catch((e) => {
        if (e.name !== 'AbortError') down();
      });
    else down();
  }
  (function initView() {
    const el = gid('viewArea');
    el.addEventListener('change', (e) => {
      const t = e.target;
      if (t.id === 'vwKind') vw.kind = t.value;
      else if (t.id === 'vwJob') vw.job = t.value;
      else if (t.id === 'vwTt') vw.tt = t.value;
      else return;
      renderViewPage();
    });
    el.addEventListener('click', (e) => {
      const t = e.target.closest('button,img');
      if (!t) return;
      if (t.dataset.v) {
        const n = Number(t.dataset.v);
        if (vw.kind === 'salary') vw.year += n;
        else {
          const [Y, M] = vwYm();
          vw.ym = fmtDate(new Date(Y, M - 1 + n, 1)).slice(0, 7);
        }
        renderViewPage();
      } else if (t.dataset.o) {
        vw.opt[t.dataset.o] = !vw.opt[t.dataset.o];
        renderViewPage();
      } else if (t.id === 'vwImg') vwSave(vw.png);
      else if (t.id === 'vwPdf') vwSave([vw.pdf]);
      else if (t.dataset.z) {
        const z = document.createElement('div');
        z.className = 'vw-zoom';
        z.innerHTML = `<button type="button" aria-label="閉じる">✕ 閉じる</button><div><img src="${t.src}" alt="${esc(t.alt)}"></div>`;
        document.body.appendChild(z);
        z.querySelector('button').onclick = () => z.remove();
      }
    });
    gid('viewBtn').addEventListener('click', openView);
  })();

  // ===== 年収の壁チェック（ひとつの壁に絞って見る） =====
  function wallFocusData(year) {
    const M = Array.from({ length: 13 }, () => ({ pw: 0, pt: 0, sw: 0, st: 0, po: 0, so: 0 })),
      now = todayStr();
    payLedger(year).forEach((r) => {
      const m = M[r.month];
      if (r.act || r.pay <= now) {
        m.pw += r.uw;
        m.pt += r.ut;
      } else {
        m.sw += r.uw;
        m.st += r.ut;
      }
    });
    state.manualIncomes.forEach((mi) => {
      if (Number(mi.year) === year) M[Number(mi.month)].pw += Number(mi.amount || 0);
    });
    otherSum(year).L.forEach((x) => {
      if (x.tx === 'wage' || x.tx === 'misc')
        M[Number(x.date.slice(5, 7))][x.date <= now ? 'po' : 'so'] += oiNet(x);
    }); // ボーナスと、もうけ
    return M;
  }
  function renderWallFocus() {
    const el = gid('wallFocus');
    if (!el) return;
    const defs = wallDefsForYear(salaryYear),
      nav = `<div class="wf-nav"><button data-wf="prev">◀</button><b>${salaryYear}年</b><button data-wf="next">▶</button></div>`;
    if (!defs) {
      el.innerHTML =
        nav + '<div class="empty-state">この年の制度は未確認です。国税庁などでご確認ください</div>';
      wfBind(el);
      return;
    }
    let w =
      defs.find((x) => x.id === state.settings.focusWall) ||
      defs.find((x) => state.settings.selectedWalls.includes(x.id)) ||
      defs[1];
    const inT = state.settings.focusTrans === undefined ? w.basis === 'si' : !!state.settings.focusTrans,
      incl = state.settings.focusIncl || 'all';
    const M = wallFocusData(salaryYear),
      amt = (m) => m.pw + m.po + (inT ? m.pt : 0),
      sch = (m) => m.sw + m.so + (inT ? m.st : 0);
    let paid = 0,
      sc = 0;
    for (let m = 1; m <= 12; m++) {
      paid += amt(M[m]);
      sc += sch(M[m]);
    }
    const o = otherSum(salaryYear, incl === 'all' ? '' : todayStr()),
      tmp = w.basis === 'si' ? 0 : o.temp,
      total = paid + (incl === 'all' ? sc : 0) + tmp,
      cmp = (v) =>
        w.basis !== 'si' && o.misc + tmp > 0 ? Math.max(v, wageDed(salaryYear) + o.misc + tmp) : v,
      val = cmp(total),
      remain = w.amount - val,
      pct = Math.round((val / w.amount) * 100);
    const st =
      remain < 0
        ? ['over', '壁を超えています']
        : pct >= 85
          ? ['warn', '壁に近づいています']
          : ['ok', '壁の範囲内'];
    const curY = new Date().getFullYear(),
      el12 = salaryYear === curY ? new Date().getMonth() + 1 : 12,
      reg = M.reduce((a, m) => a + m.pw + (inT ? m.pt : 0), 0),
      avg = Math.round(reg / el12),
      one = M.reduce((a, m) => a + m.po + (incl === 'all' ? m.so : 0), 0) + tmp,
      yr = cmp(avg * 12 + one);
    el.innerHTML =
      nav +
      `<div class="wf-chipw"><button class="wf-chip" data-wf="pick">年収の壁 <b>${w.amount / 10000}万円</b> ▾</button></div>
      <div class="wf-tg"><div class="jv-segs"><button class="${!inT ? 'on' : ''}" data-wf="t0">交通費なし</button><button class="${inT ? 'on' : ''}" data-wf="t1">込み</button></div><div class="jv-segs"><button class="${incl === 'paid' ? 'on' : ''}" data-wf="i0">支給済み</button><button class="${incl === 'all' ? 'on' : ''}" data-wf="i1">予定含む</button></div></div>
      <div class="wf-top"><span>年収（交通費${inT ? '含む' : '含まない'}・${incl === 'all' ? '予定含む' : '支給済みのみ'}）</span><span class="wf-st ${st[0]}">${st[1]}</span></div>
      <div class="wf-big">${yen(total)}</div>
      <div class="progress-bg"><div class="progress-fill" style="width:${Math.min(100, pct)}%;background:${st[0] === 'over' ? '#ef4444' : st[0] === 'warn' ? '#f59e0b' : 'var(--primary)'}"></div></div>
      <div class="wall-sub"><span>${remain < 0 ? yen(-remain) + ' 超過' : 'あと ' + yen(remain)}</span><span>${pct}% ／ 壁 ${yen(w.amount)}</span></div>
      <p class="text-muted" style="margin:6px 0">${esc(w.desc)}。年収は支給日ベース（翌月払いの12月勤務は翌年分）です。</p>
      <div class="wf-pace"><div><b>今年の平均ペース</b><span class="wf-st ${yr > w.amount ? 'over' : 'ok'}">${yr > w.amount ? '見込みで超過' : '見込みで壁内'}</span></div><div><small>平均月収</small><b>${yen(avg)}</b></div><div><small>年換算${one ? '（ほかも込み）' : ''}</small><b>${yen(avg * 12 + one)}</b></div></div>
      ${val > total ? `<p class="text-muted" style="margin:6px 0">税金の計算では、給料から引ける${wageDed(salaryYear) / 10000}万円を、バイト以外の利益からは引けません。そのため、残りは年収の差より少なく出ます。</p>` : ''}<button type="button" class="sm-link" data-wf="months">月ごとの金額を見る ›</button>`;
    wfBind(el, defs, w);
  }
  function wfBind(el, defs, w) {
    el.onclick = (e) => {
      const t = e.target.closest('[data-wf]');
      if (!t) return;
      const k = t.dataset.wf,
        S = state.settings;
      if (k === 'months') {
        openIncome({});
        return;
      }
      if (k === 'prev' || k === 'next') {
        salaryYear += k === 'next' ? 1 : -1;
        renderSalaryPage();
        return;
      }
      if (k === 't0' || k === 't1') S.focusTrans = k === 't1';
      else if (k === 'i0' || k === 'i1') S.focusIncl = k === 'i1' ? 'all' : 'paid';
      else if (k === 'pick') {
        let sel = w.id;
        const draw = () => {
          const x = defs.find((d) => d.id === sel);
          modalBody.innerHTML = `<p class="text-muted">気にしたい「年収の壁」を選んでください。制度は法改正で変わることがあります。</p><div class="jv-chips" style="flex-wrap:wrap">${defs.map((d) => `<button style="${d.id === sel ? 'background:var(--primary);color:#fff;border-color:var(--primary)' : ''}" data-pk="${d.id}">${d.amount / 10000}万${d.id === 'w130' || d.id === 'w150' ? '（社保）' : ''}</button>`).join('')}</div>
            <div class="jv-est"><b>${x.label}</b><small>${esc(x.desc)}<br>判定：${x.basis === 'si' ? '交通費込み' : '交通費を除く給与'}で比べます</small></div><button class="btn btn-primary btn-block" id="pkOk">設定する</button>`;
          modalBody.querySelectorAll('[data-pk]').forEach(
            (b) =>
              (b.onclick = () => {
                sel = b.dataset.pk;
                draw();
              })
          );
          gid('pkOk').onclick = () => {
            S.focusWall = sel;
            S.focusTrans = x.basis === 'si';
            saveState();
            closeModal();
            renderSalaryPage();
          };
        };
        openModal('年収の壁の設定', '');
        draw();
        return;
      }
      saveState();
      renderWallFocus();
    };
  }

  // ===== 着せ替え =====
  const THEMES = {
    default: { n: '標準', e: '📅', v: {} },
    spring: {
      n: '春・桜',
      e: '🌸',
      v: {
        '--primary': '#ec6b9a',
        '--primary-light': '#fdeef4',
        '--bg': '#fff7f9',
        '--bg-top': '#ffe3ee',
        '--border': '#f6d5e0',
        '--deco': '"🌸"',
      },
    },
    summer: {
      n: '夏・海',
      e: '🌊',
      v: {
        '--primary': '#0891b2',
        '--primary-light': '#e0f7fb',
        '--bg': '#f2fbfd',
        '--bg-top': '#bdeefa',
        '--border': '#cfeaf1',
        '--deco': '"🌻"',
      },
    },
    autumn: {
      n: '秋・紅葉',
      e: '🍁',
      v: {
        '--primary': '#d9622b',
        '--primary-light': '#fdf0e6',
        '--bg': '#fbf6ef',
        '--bg-top': '#fbdcb8',
        '--border': '#ecdcc8',
        '--deco': '"🍁"',
      },
    },
    winter: {
      n: '冬・雪',
      e: '⛄',
      v: {
        '--primary': '#4f7cc7',
        '--primary-light': '#e9f0fb',
        '--bg': '#f4f7fc',
        '--bg-top': '#d6e4f7',
        '--border': '#dbe4f0',
        '--deco': '"❄️"',
      },
    },
    forest: {
      n: '森・抹茶',
      e: '🍃',
      v: {
        '--primary': '#4d8f5b',
        '--primary-light': '#e8f4ea',
        '--bg': '#f5f9f4',
        '--bg-top': '#d3ecd5',
        '--border': '#d9e8da',
        '--deco': '"🍃"',
      },
    },
    night: {
      n: '夜・ダーク',
      e: '🌙',
      v: {
        '--primary': '#7aa2ff',
        '--primary-light': '#242c45',
        '--bg': '#10131c',
        '--bg-top': '#1b2236',
        '--card': '#1a1f2c',
        '--soft': '#222838',
        '--header-bg': 'rgba(16,19,28,0.92)',
        '--text': '#e8ecf5',
        '--text-sub': '#9aa4ba',
        '--border': '#2b3244',
        '--deco': '"🌙"',
      },
    },
  };
  const TH_VARS = [
    '--soft',
    '--header-bg',
    '--primary',
    '--primary-light',
    '--bg',
    '--bg-top',
    '--card',
    '--text',
    '--text-sub',
    '--border',
    '--deco',
  ];
  function seasonTheme() {
    const m = new Date().getMonth() + 1;
    return m >= 3 && m <= 5
      ? 'spring'
      : m >= 6 && m <= 8
        ? 'summer'
        : m >= 9 && m <= 11
          ? 'autumn'
          : 'winter';
  }
  function applySkin(id) {
    id = id || state.settings.skin || 'default';
    const real = id === 'auto' ? seasonTheme() : id,
      t = THEMES[real] || THEMES.default,
      st = document.documentElement.style;
    TH_VARS.forEach((k) => st.removeProperty(k));
    document.documentElement.dataset.skin = real;
    Object.keys(t.v).forEach((k) => st.setProperty(k, t.v[k]));
    let m = document.querySelector('meta[name="theme-color"]');
    if (!m) {
      m = document.createElement('meta');
      m.name = 'theme-color';
      document.head.appendChild(m);
    }
    m.content = t.v['--bg'] || '#f3f4f6';
  }
  function renderThemeGrid() {
    const g = gid('themeGrid');
    if (!g) return;
    const cur = state.settings.skin || 'default';
    const all = [['auto', { n: '季節おまかせ', e: '🗓️', v: THEMES[seasonTheme()].v }]].concat(
      Object.entries(THEMES)
    );
    g.innerHTML = all
      .map(
        ([id, t]) =>
          `<button class="th-sw ${cur === id ? 'on' : ''}" data-th="${id}"><div class="th-pv" style="background:${t.v['--bg'] || '#f3f4f6'};border:1px solid ${t.v['--border'] || '#e5e7eb'}"><b>${t.e}</b><i style="background:${t.v['--primary'] || '#3b82f6'}"></i></div>${t.n}</button>`
      )
      .join('');
    g.onclick = (e) => {
      const b = e.target.closest('[data-th]');
      if (!b) return;
      state.settings.skin = b.dataset.th;
      state.settings.accentOn = false;
      saveState();
      applyTheme();
      renderThemeGrid();
    };
  }
  if (state.settings.accentOn === undefined)
    state.settings.accentOn = (state.settings.themeColor || '#3b82f6').toLowerCase() !== '#3b82f6';
  applyTheme();
  renderThemeGrid();
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  } catch {}
  applyTheme();
  initLock();
  applyMenu();
  renderCurrentPage();
  if (loadBroken)
    alert(
      '保存データを読みこめませんでした。読めなかったデータは消さずに残してあります。設定の「データ移行」から、バックアップで復元するか、そのデータを書き出してください。'
    );
  else if (!checkShareLink() && FIRST_RUN) openSetup(true);
  npLater();

  // アプリを開いたまま日付が変わったら、「今日」を進める（前の日のまま予定を入れてしまうのを防ぐ）
  let dayNow = todayStr();
  function checkDay() {
    const t = todayStr();
    if (t === dayNow || document.hidden) return;
    const old = dayNow;
    dayNow = t;
    if (selectedDate === old && !modalBackdrop.classList.contains('open')) selectedDate = t;
    if (calYear === Number(old.slice(0, 4)) && calMonth === Number(old.slice(5, 7)) - 1) {
      calYear = Number(t.slice(0, 4));
      calMonth = Number(t.slice(5, 7)) - 1;
    }
    if (['home', 'routine', 'calendar'].includes(currentPage)) renderCurrentPage();
  }
  setInterval(checkDay, 20000);
  document.addEventListener('visibilitychange', checkDay);
})();

// 最後まで読みこめた印（index.html が確認する）
window.mycaleOK = true;
