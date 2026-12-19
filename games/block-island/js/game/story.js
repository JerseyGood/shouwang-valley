/* 方块岛大冒险 · 故事背景（词语风暴）
 * 用途：开场三幕引导 + 长者台词 + 每个区域的世界观小故事（首次进入时展示一次）
 * 设计原则：故事只为"玩"服务——不打断、可跳过、每段一句话；不出现考题。
 */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  var STORY = {
    title: '方块岛：词语风暴',
    subtitle: 'Block Island: The Word Storm',
    intro: [
      {
        icon: '📦',
        title: '很久以前……',
        lines: [
          '方块岛上的每一个词语，都住在会发光的石头里。',
          '岛上的人一说话，石头就会亮起来。'
        ]
      },
      {
        icon: '🌪',
        title: '然后，词语风暴来了',
        lines: [
          '一阵风暴撕碎了所有的词。词成了碎片，变成了游荡的「词兽」。',
          '岛上的光暗了，人们不再开口说话。'
        ]
      },
      {
        icon: '⚓',
        title: '你被海浪冲上了岸',
        lines: [
          '你是一个小小探险家。岛上的长者还守着最后一座词塔。',
          '捡起词之币，唤醒你的武器——让这座岛重新开口说话。'
        ]
      }
    ],
    elder: {
      first: '欢迎你，孩子。这座岛曾经会说很多种语言……现在，它只等你一个人。',
      more: [
        '词兽不是坏东西——它们只是迷路的词。答对它们，它们就会把词还给你。',
        '去森林、海滩、雪原看看吧。每救回一个词，岛就会亮一点。'
      ]
    },
    zones: {
      village: '岛上最后的炉火在这里。长者说：火不能灭。',
      forest: '语法爬行者在这里游荡——它们说的句子，总是缺一块。',
      beach: '潮水带来远方的词。有村民在等一句能听懂的话。',
      cave: '拼写守卫把字母藏进石头缝里，只肯把它们交给专心的人。',
      snow: '冰封的动词在雪下做梦，等一个能唤醒它们的人。',
      volcano: '愤怒的副词在岩浆里吼叫：too、very、always——它们需要被驯服。',
      lab: '科学火花在烧瓶里跳舞。它们只把答案讲给细心的孩子。',
      tower: '塔顶住着「词语之心」。它记得这座岛所有的名字。'
    },
    tower: {
      intro: '词语之心就在塔顶。它记得这座岛所有的名字——去把它叫醒。'
    }
  };

  function ensure(state) {
    if (!state.story) state.story = { introSeen: false, lore: {} };
    if (!state.story.lore) state.story.lore = {};
    return state.story;
  }

  function injectCSS() {
    if (document.getElementById('bia-story-css')) return;
    var st = document.createElement('style');
    st.id = 'bia-story-css';
    st.textContent = [
      '.bia-story-overlay{position:absolute;inset:0;z-index:95;display:flex;align-items:center;justify-content:center;',
      'background:rgba(12,12,20,.72);pointer-events:none;animation:biaFadeIn .35s}',
      '.bia-story-card{pointer-events:auto;max-width:560px;width:86%;background:#F7EDD3;border:4px solid #2C2C2C;',
      'border-radius:10px;box-shadow:8px 8px 0 rgba(0,0,0,.45);padding:26px 30px;font-family:"PingFang SC",sans-serif;',
      'animation:biaStoryIn .4s cubic-bezier(.2,1.4,.4,1)}',
      '.bia-story-icon{font-size:44px;text-align:center;margin-bottom:6px}',
      '.bia-story-title{font-size:24px;font-weight:800;color:#2C2C2C;text-align:center;margin-bottom:14px;letter-spacing:1px}',
      '.bia-story-line{font-size:16.5px;line-height:1.75;color:#3a3226;margin:8px 0;font-weight:600}',
      '.bia-story-sub{font-size:13px;color:#8a7a5a;text-align:center;margin-top:2px;letter-spacing:1px}',
      '.bia-story-actions{display:flex;justify-content:space-between;align-items:center;margin-top:22px;gap:10px}',
      '.bia-story-skip{background:#fff;border:3px solid #2C2C2C;border-radius:8px;color:#4a4438;font-size:14px;',
      'cursor:pointer;font-weight:700;min-height:48px;padding:10px 18px;box-shadow:3px 3px 0 #2C2C2C}',
      '.bia-story-skip:active{transform:translate(2px,2px);box-shadow:none}',
      '.bia-story-next{font-family:"Fredoka",sans-serif;font-weight:700;font-size:17px;padding:10px 22px;',
      'background:#E8871E;color:#fff;border:3px solid #2C2C2C;border-radius:8px;box-shadow:4px 4px 0 #2C2C2C;cursor:pointer}',
      '.bia-story-next:active{transform:translate(3px,3px);box-shadow:none}',
      '@keyframes biaStoryIn{from{transform:translateY(24px) scale(.94);opacity:0}to{transform:none;opacity:1}}',
      '@keyframes biaFadeIn{from{opacity:0}to{opacity:1}}'
    ].join('');
    document.head.appendChild(st);
  }

  /* 开场三幕：可跳过、不阻塞游戏（overlay pointer-events 仅卡片可点） */
  function maybeShowIntro(app) {
    var story = ensure(app.state);
    if (story.introSeen) return false;
    return playIntro(app);
  }

  /* 强制播放开场故事（开始界面/家长面板"重看"用） */
  function playIntro(app, container) {
    // 防重复：已有故事层时不再叠加（否则点"故事背景"会同时出现两层）
    if (root.document && root.document.querySelector('.bia-story-overlay')) return false;
    var state = app.state;
    var story = ensure(state);
    injectCSS();
    var idx = 0;
    var container = container || app.container;
    var overlay = document.createElement('div');
    overlay.className = 'bia-story-overlay';
    container.appendChild(overlay);
    var closed = false;

    function close(skip) {
      if (closed) return;
      closed = true;
      overlay.style.transition = 'opacity .3s';
      overlay.style.opacity = '0';
      setTimeout(function () { overlay.remove(); }, 320);
      if (skip) {
        story.introSeen = true;
        GB.save && GB.save.save(state);
      }
      document.removeEventListener('keydown', onKey, true);
    }

    function onKey(e) {
      if (e.key === 'Escape') { close(true); }
      else if (e.key === 'Enter' || e.key === ' ') { next(); }
    }

    function next() {
      idx++;
      if (idx >= STORY.intro.length) {
        story.introSeen = true;
        GB.save && GB.save.save(state);
        close(false);
        if (GB.app && GB.app._afterIntro) GB.app._afterIntro();
        return;
      }
      render();
    }

    function render() {
      var p = STORY.intro[idx];
      overlay.innerHTML =
        '<div class="bia-story-card">' +
        '<div class="bia-story-icon">' + p.icon + '</div>' +
        '<div class="bia-story-title">' + p.title + '</div>' +
        p.lines.map(function (l) { return '<div class="bia-story-line">' + l + '</div>'; }).join('') +
        '<div class="bia-story-sub">' + (idx === 0 ? STORY.title + ' · ' + STORY.subtitle : '') + '</div>' +
        '<div class="bia-story-actions">' +
        '<button class="bia-story-skip">跳过 ▶▶</button>' +
        '<button class="bia-story-next">' + (idx === STORY.intro.length - 1 ? '开始冒险 ⚓' : '继续 →') + '</button>' +
        '</div></div>';
      overlay.querySelector('.bia-story-skip').onclick = function () { close(true); };
      overlay.querySelector('.bia-story-next').onclick = next;
    }

    render();
    document.addEventListener('keydown', onKey, true);
    return true;
  }

  /* 区域首次进入的世界观小故事（一句话，不打断） */
  function zoneLore(state, zoneId) {
    var story = ensure(state);
    if (story.lore[zoneId]) return null;
    var line = STORY.zones[zoneId];
    if (!line) return null;
    story.lore[zoneId] = true;
    return line;
  }

  GB.story = {
    STORY: STORY,
    ensure: ensure,
    maybeShowIntro: maybeShowIntro,
    playIntro: playIntro,
    zoneLore: zoneLore
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
