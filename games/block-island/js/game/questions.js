/* 方块岛大冒险 · 题库（单一真源）
 * 对齐：AEIS P4/5（词汇14 语法14 完形12 阅读10 作文）+ 剑桥 PET B1
 * 全部原创题目。经典 script 加载（浏览器）与 Node require（测试）双兼容。
 */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  /* ---------------- 完形语篇（砖墙用） ---------------- */
  var CLOZE_PASSAGES = [
    {
      id: 'bridge',
      title: 'The Old Bridge',
      wallName: '石墙 · 第一章',
      text: 'The old bridge |1| built many years ago by the |2| of the island. Every day, villagers cross it to |3| water from the river. Last winter, a big storm |4| two wooden bricks away. Since then, people walk a |5| way around the mountain. The village chief asked everyone to |6| ideas. A young girl said, “We can |7| the bridge together if everyone brings one brick.” The villagers thought her idea was |8| , so they started the next morning. |9| worked hard all day, and by evening the bridge was |10| again. Now the |11| to the river is short and safe. The girl became a |12| in the village.'
    },
    {
      id: 'letter',
      title: 'A Letter from Grandpa',
      wallName: '石墙 · 第二章',
      text: 'Dear Ben, I am writing this letter |1| the mountains, where I |2| as a young man. Life |3| very hard then. We got up |4| sunrise and worked until the sky |5| dark. There |6| no school in my village, so my mother taught |7| at home. I learned to read |8| the light of an oil lamp. In winter, the wind was |9| that we kept the fire burning all night. I have |10| forgotten those days. When you visit me next summer, I will |11| you the old lamp and |12| you the stories of my youth. Love, Grandpa.'
    }
  ];

  /* ---------------- 阅读语篇 ---------------- */
  var READING_PASSAGES = [
    {
      id: 'firefly',
      title: 'The Firefly Festival',
      text: 'Once a year, on the first warm night of summer, the people of Star Island hold the Firefly Festival. Children run through the fields with glass jars, catching fireflies to light their way home. The oldest person in the village then tells a story about a young girl who once guided a lost ship to safety using a jar of fireflies. At the end of the night, everyone opens their jars and lets the fireflies go, because the islanders believe that keeping a firefly for more than one night brings bad luck.'
    },
    {
      id: 'cave',
      title: 'The Cave Paintings',
      text: 'A group of students was exploring a cave on the north side of Block Island when they found paintings on the wall. The paintings showed animals, boats, and people holding spears. Scientists say the paintings are more than two thousand years old. The students also found pieces of old pots on the ground. Today the cave is closed to visitors because the paintings are easily damaged by heat and light. Only scientists with special permission may enter.'
    }
  ];

  /* ---------------- 题目 ----------------
   * type: grammar | vocab | cloze | reading | spelling | listening | custom
   * answer: 正确选项下标（0-3）；spelling 无 options（word/meaning）
   */
  var QUESTIONS = [
    /* ===== 语法 24 ===== */
    { id: 'g-01', type: 'grammar', zone: 'forest', prompt: 'Every night the creeper ___ closer to our village.', options: ['walk', 'walks', 'walking', 'walked'], answer: 1, explain: '主语 the creeper 是第三人称单数，一般现在时动词要加 s。' },
    { id: 'g-02', type: 'grammar', zone: 'forest', prompt: 'Last week we ___ a strange map in the old library.', options: ['find', 'founds', 'found', 'finding'], answer: 2, explain: 'Last week 表过去，用过去式 found。' },
    { id: 'g-03', type: 'grammar', zone: 'forest', prompt: 'There ___ two bridges across the river.', options: ['is', 'are', 'was', 'be'], answer: 1, explain: 'two bridges 是复数，there be 用 are。' },
    { id: 'g-04', type: 'grammar', zone: 'forest', prompt: 'My sister ___ her homework before dinner every day.', options: ['do', 'does', 'doing', 'did'], answer: 1, explain: 'every day 一般现在时，my sister 三单用 does。' },
    { id: 'g-05', type: 'grammar', zone: 'forest', prompt: 'We ___ to the cave tomorrow morning.', options: ['go', 'went', 'will go', 'going'], answer: 2, explain: 'tomorrow 是将来时间，用 will go。' },
    { id: 'g-06', type: 'grammar', zone: 'forest', prompt: 'The villagers ___ building the wall when the storm came.', options: ['was', 'were', 'is', 'are'], answer: 1, explain: 'the villagers 是复数，过去进行时用 were building。' },
    { id: 'g-07', type: 'grammar', zone: 'forest', prompt: 'I have lived on this island ___ 2020.', options: ['since', 'for', 'at', 'from'], answer: 0, explain: '现在完成时 + 时间点用 since；时间段用 for。' },
    { id: 'g-08', type: 'grammar', zone: 'forest', prompt: 'Look! The dragon ___ towards the tower!', options: ['fly', 'flies', 'is flying', 'flew'], answer: 2, explain: 'Look! 表示正在发生，用现在进行时 is flying。' },
    { id: 'g-09', type: 'grammar', zone: 'forest', prompt: 'This is the ___ island I have ever seen.', options: ['beautiful', 'more beautiful', 'most beautiful', 'beautifuller'], answer: 2, explain: 'I have ever seen 提示最高级，the most beautiful。' },
    { id: 'g-10', type: 'grammar', zone: 'forest', prompt: 'You ___ drink water from the river; it is not clean.', options: ['must', "mustn't", 'can', 'should'], answer: 1, explain: '河水不干净，禁止喝用 mustn\'t。' },
    { id: 'g-11', type: 'grammar', zone: 'forest', prompt: 'The treasure box was ___ under the sand.', options: ['hide', 'hid', 'hidden', 'hiding'], answer: 2, explain: '被动语态用过去分词 hidden。' },
    { id: 'g-12', type: 'grammar', zone: 'forest', prompt: 'She is good ___ climbing trees.', options: ['at', 'on', 'in', 'for'], answer: 0, explain: 'be good at doing sth 固定搭配。' },
    { id: 'g-13', type: 'grammar', zone: 'forest', prompt: '___ sun rises in the east.', options: ['A', 'An', 'The', 'Some'], answer: 2, explain: '世界上独一无二的事物（太阳）前加 the。' },
    { id: 'g-14', type: 'grammar', zone: 'forest', prompt: 'I want ___ apple, please.', options: ['a', 'an', 'some', 'any'], answer: 1, explain: 'apple 以元音音素开头，用 an。' },
    { id: 'g-15', type: 'grammar', zone: 'forest', prompt: "There isn't ___ milk left in the bottle.", options: ['some', 'many', 'much', 'any'], answer: 3, explain: '否定句中用 any；milk 不可数不用 many。' },
    { id: 'g-16', type: 'grammar', zone: 'forest', prompt: 'He is taller ___ his brother.', options: ['then', 'than', 'as', 'that'], answer: 1, explain: '比较级后用 than。' },
    { id: 'g-17', type: 'grammar', zone: 'forest', prompt: 'We took an umbrella ___ it was raining.', options: ['so', 'because', 'but', 'or'], answer: 1, explain: '下雨是带伞的原因，用 because。' },
    { id: 'g-18', type: 'grammar', zone: 'forest', prompt: 'If it rains tomorrow, we ___ inside.', options: ['stay', 'stayed', 'will stay', 'staying'], answer: 2, explain: '主将从现：if 从句用一般现在时，主句用 will。' },
    { id: 'g-19', type: 'grammar', zone: 'forest', prompt: 'The letter ___ by the postman every morning.', options: ['delivers', 'is delivered', 'delivered', 'delivering'], answer: 1, explain: '信被递送，一般现在时被动 is delivered。' },
    { id: 'g-20', type: 'grammar', zone: 'forest', prompt: '___ you help me carry these bricks?', options: ['May', 'Should', 'Could', 'Must'], answer: 2, explain: '请求帮忙用 Could you...?（May 不用于请求对方做事）。' },
    { id: 'g-21', type: 'grammar', zone: 'forest', prompt: 'I was reading ___ my brother was drawing.', options: ['while', 'so', 'but', 'because'], answer: 0, explain: '两个同时进行的过去动作用 while 连接。' },
    { id: 'g-22', type: 'grammar', zone: 'forest', prompt: 'She has ___ finished her letter.', options: ['yet', 'already', 'still', 'ever'], answer: 1, explain: '肯定句中"已经"用 already；yet 用于否定和疑问。' },
    { id: 'g-23', type: 'grammar', zone: 'forest', prompt: 'How ___ sugar do you need?', options: ['many', 'much', 'long', 'often'], answer: 1, explain: 'sugar 不可数，用 how much。' },
    { id: 'g-24', type: 'grammar', zone: 'forest', prompt: 'We should hurry up, ___ we will miss the boat.', options: ['and', 'but', 'or', 'so'], answer: 2, explain: '否则/不然用 or（祈使句, or + 结果）。' },
    { id: 'g-25', type: 'grammar', zone: 'forest', prompt: 'The children ___ playing on the beach now.', options: ['is', 'am', 'are', 'be'], answer: 2, explain: 'children 是复数，现在进行时用 are playing。' },
    { id: 'g-26', type: 'grammar', zone: 'forest', prompt: 'She ___ not swim when she was five.', options: ['can', 'could', 'may', 'must'], answer: 1, explain: '过去的能力用 could；can 不能用于过去。' },
    { id: 'g-27', type: 'grammar', zone: 'forest', prompt: 'I have two brothers. One is a doctor and ___ is a teacher.', options: ['other', 'the other', 'another', 'others'], answer: 1, explain: '两者中的另一个用 the other。' },
    { id: 'g-28', type: 'grammar', zone: 'forest', prompt: 'This box is ___ heavier than that one.', options: ['very', 'much', 'so', 'too'], answer: 1, explain: 'much/far 修饰比较级：much heavier。' },
    { id: 'g-29', type: 'grammar', zone: 'forest', prompt: 'Do you enjoy ___ pictures?', options: ['draw', 'drawing', 'to draw', 'drew'], answer: 1, explain: 'enjoy 后接动名词 enjoy doing。' },
    { id: 'g-30', type: 'grammar', zone: 'forest', prompt: 'We had better ___ home before dark.', options: ['go', 'to go', 'going', 'went'], answer: 0, explain: 'had better 后接动词原形。' },
    { id: 'g-31', type: 'grammar', zone: 'forest', prompt: 'The story happened ___ a cold winter night.', options: ['in', 'on', 'at', 'by'], answer: 1, explain: '具体某天夜里用 on a cold winter night。' },
    { id: 'g-32', type: 'grammar', zone: 'forest', prompt: 'Neither of the boys ___ finished the work yet.', options: ['have', 'has', 'are', 'is'], answer: 1, explain: 'neither of + 复数名词，谓语用单数 has。' },
    { id: 'g-33', type: 'grammar', zone: 'forest', prompt: 'Your idea sounds ___.', options: ['beautifully', 'well', 'great', 'badly'], answer: 2, explain: 'sound 是系动词，后接形容词 great。' },
    { id: 'g-34', type: 'grammar', zone: 'forest', prompt: 'He asked me ___ I had seen the map.', options: ['that', 'what', 'if', 'which'], answer: 2, explain: '一般疑问句变宾语从句用 if/whether 引导。' },
    { id: 'g-35', type: 'grammar', zone: 'forest', prompt: 'The island is famous ___ its beautiful beaches.', options: ['as', 'for', 'of', 'with'], answer: 1, explain: 'be famous for 因……而出名。' },
    { id: 'g-36', type: 'grammar', zone: 'forest', prompt: 'By the time we arrived, the ship ___.', options: ['left', 'has left', 'had left', 'was leaving'], answer: 2, explain: '到达之前船已开走：过去完成时 had left。' },
    { id: 'g-37', type: 'grammar', zone: 'forest', prompt: '___ useful the lantern is at night!', options: ['What', 'What a', 'How', 'How a'], answer: 2, explain: '感叹形容词用 How + adj.（useful 是形容词）。' },
    { id: 'g-38', type: 'grammar', zone: 'forest', prompt: 'There is ___ milk in the glass, is there?', options: ['few', 'a few', 'little', 'a little'], answer: 2, explain: '反义疑问句前否定后肯定；milk 不可数用 little（几乎没有）。' },
    { id: 'g-39', type: 'grammar', zone: 'forest', prompt: 'The twins look alike. I can hardly tell one from ___.', options: ['another', 'the other', 'other', 'others'], answer: 1, explain: '两者（双胞胎）之间：one from the other。' },
    { id: 'g-40', type: 'grammar', zone: 'forest', prompt: 'He will write to us as soon as he ___ there.', options: ['gets', 'will get', 'got', 'is getting'], answer: 0, explain: 'as soon as 时间状语从句：主将来从现在，用 gets。' },

    /* ===== 词汇 24 ===== */
    { id: 'v-01', type: 'vocab', zone: 'snow', prompt: 'huge', options: ['tiny', 'enormous', 'round', 'quiet'], answer: 1, explain: 'huge 巨大的 = enormous。' },
    { id: 'v-02', type: 'vocab', zone: 'snow', prompt: 'ancient', options: ['modern', 'very old', 'shiny', 'strong'], answer: 1, explain: 'ancient 古老的 = very old。' },
    { id: 'v-03', type: 'vocab', zone: 'snow', prompt: 'brave', options: ['cruel', 'careful', 'courageous', 'lazy'], answer: 2, explain: 'brave 勇敢的 = courageous。' },
    { id: 'v-04', type: 'vocab', zone: 'snow', prompt: 'quiet', options: ['silent', 'huge', 'fast', 'bright'], answer: 0, explain: 'quiet 安静的 = silent。' },
    { id: 'v-05', type: 'vocab', zone: 'snow', prompt: 'difficult', options: ['simple', 'easy', 'hard', 'soft'], answer: 2, explain: 'difficult 困难的 = hard。' },
    { id: 'v-06', type: 'vocab', zone: 'snow', prompt: 'quickly', options: ['slowly', 'quietly', 'rapidly', 'carefully'], answer: 2, explain: 'quickly 快速地 = rapidly。' },
    { id: 'v-07', type: 'vocab', zone: 'snow', prompt: 'frightened', options: ['brave', 'scared', 'happy', 'strong'], answer: 1, explain: 'frightened 害怕的 = scared。' },
    { id: 'v-08', type: 'vocab', zone: 'snow', prompt: 'assist', options: ['help', 'leave', 'break', 'watch'], answer: 0, explain: 'assist 协助 = help。' },
    { id: 'v-09', type: 'vocab', zone: 'snow', prompt: 'repair', options: ['break', 'build', 'fix', 'clean'], answer: 2, explain: 'repair 修理 = fix。' },
    { id: 'v-10', type: 'vocab', zone: 'snow', prompt: 'shining', options: ['glowing', 'wet', 'heavy', 'dark'], answer: 0, explain: 'shining 发光的 = glowing。' },
    { id: 'v-11', type: 'vocab', zone: 'snow', prompt: 'strange', options: ['usual', 'unusual', 'loud', 'kind'], answer: 1, explain: 'strange 奇怪的 = unusual。' },
    { id: 'v-12', type: 'vocab', zone: 'snow', prompt: 'delighted', options: ['sad', 'tired', 'pleased', 'angry'], answer: 2, explain: 'delighted 高兴的 = pleased。' },
    { id: 'v-13', type: 'vocab', zone: 'snow', prompt: 'exhausted', options: ['energetic', 'very tired', 'hungry', 'proud'], answer: 1, explain: 'exhausted 筋疲力尽的 = very tired。' },
    { id: 'v-14', type: 'vocab', zone: 'snow', prompt: 'arrive', options: ['leave', 'reach a place', 'return', 'wait'], answer: 1, explain: 'arrive 到达 = reach a place。' },
    { id: 'v-15', type: 'vocab', zone: 'snow', prompt: 'depart', options: ['stay', 'arrive', 'leave', 'rest'], answer: 2, explain: 'depart 离开 = leave。' },
    { id: 'v-16', type: 'vocab', zone: 'snow', prompt: 'clever', options: ['foolish', 'smart', 'kind', 'tall'], answer: 1, explain: 'clever 聪明的 = smart。' },
    { id: 'v-17', type: 'vocab', zone: 'snow', prompt: 'precious', options: ['cheap', 'heavy', 'valuable', 'plain'], answer: 2, explain: 'precious 珍贵的 = valuable。' },
    { id: 'v-18', type: 'vocab', zone: 'snow', prompt: 'gather', options: ['scatter', 'collect', 'hide', 'run'], answer: 1, explain: 'gather 收集/聚集 = collect。' },
    { id: 'v-19', type: 'vocab', zone: 'snow', prompt: 'examine', options: ['ignore', 'inspect', 'guess', 'destroy'], answer: 1, explain: 'examine 检查 = inspect。' },
    { id: 'v-20', type: 'vocab', zone: 'snow', prompt: 'guard', options: ['attack', 'protect', 'follow', 'feed'], answer: 1, explain: 'guard 守卫 = protect。' },
    { id: 'v-21', type: 'vocab', zone: 'snow', prompt: 'rarely', options: ['always', 'never', 'seldom', 'usually'], answer: 2, explain: 'rarely 很少 = seldom。' },
    { id: 'v-22', type: 'vocab', zone: 'snow', prompt: 'summit', options: ['valley', 'peak', 'river', 'forest'], answer: 1, explain: 'summit 顶峰 = peak。' },
    { id: 'v-23', type: 'vocab', zone: 'snow', prompt: 'voyage', options: ['a long trip', 'a short walk', 'a new ship', 'an old map'], answer: 0, explain: 'voyage 航程/长途旅行 = a long trip。' },
    { id: 'v-24', type: 'vocab', zone: 'snow', prompt: 'reveal', options: ['hide', 'show', 'close', 'forget'], answer: 1, explain: 'reveal 揭示 = show。' },
    { id: 'v-25', type: 'vocab', zone: 'snow', prompt: 'sudden', options: ['slow', 'quick and unexpected', 'loud', 'gentle'], answer: 1, explain: 'sudden 突然的 = quick and unexpected。' },
    { id: 'v-26', type: 'vocab', zone: 'snow', prompt: 'polite', options: ['rude', 'well-mannered', 'shy', 'strong'], answer: 1, explain: 'polite 有礼貌的 = well-mannered。' },
    { id: 'v-27', type: 'vocab', zone: 'snow', prompt: 'generous', options: ['stingy', 'willing to give', 'angry', 'quiet'], answer: 1, explain: 'generous 慷慨的 = willing to give。' },
    { id: 'v-28', type: 'vocab', zone: 'snow', prompt: 'curious', options: ['eager to know', 'bored', 'sleepy', 'careless'], answer: 0, explain: 'curious 好奇的 = eager to know。' },
    { id: 'v-29', type: 'vocab', zone: 'snow', prompt: 'patient', options: ['able to wait calmly', 'hurried', 'strict', 'lazy'], answer: 0, explain: 'patient 有耐心的 = able to wait calmly。' },
    { id: 'v-30', type: 'vocab', zone: 'snow', prompt: 'confident', options: ['sure of yourself', 'afraid', 'shy', 'tired'], answer: 0, explain: 'confident 自信的 = sure of yourself。' },
    { id: 'v-31', type: 'vocab', zone: 'snow', prompt: 'fragile', options: ['strong', 'easily broken', 'heavy', 'smooth'], answer: 1, explain: 'fragile 易碎的 = easily broken。' },
    { id: 'v-32', type: 'vocab', zone: 'snow', prompt: 'delicious', options: ['tasty', 'bitter', 'raw', 'burnt'], answer: 0, explain: 'delicious 美味的 = tasty。' },
    { id: 'v-33', type: 'vocab', zone: 'snow', prompt: 'gigantic', options: ['tiny', 'huge', 'thin', 'light'], answer: 1, explain: 'gigantic 巨大的 = huge。' },
    { id: 'v-34', type: 'vocab', zone: 'snow', prompt: 'calm', options: ['peaceful', 'stormy', 'noisy', 'fast'], answer: 0, explain: 'calm 平静的 = peaceful。' },
    { id: 'v-35', type: 'vocab', zone: 'snow', prompt: 'rescue', options: ['abandon', 'save', 'attack', 'sell'], answer: 1, explain: 'rescue 营救 = save。' },
    { id: 'v-36', type: 'vocab', zone: 'snow', prompt: 'succeed', options: ['fail', 'manage to do it', 'try', 'wait'], answer: 1, explain: 'succeed 成功 = manage to do it。' },
    { id: 'v-37', type: 'vocab', zone: 'snow', prompt: 'sensitive', options: ['easily hurt or affected', 'thick', 'strong', 'cold'], answer: 0, explain: 'sensitive 敏感的 = easily affected。' },
    { id: 'v-38', type: 'vocab', zone: 'snow', prompt: 'improve', options: ['make better', 'make worse', 'destroy', 'ignore'], answer: 0, explain: 'improve 改进 = make better。' },
    { id: 'v-39', type: 'vocab', zone: 'snow', prompt: 'frequent', options: ['rare', 'happening often', 'never', 'once'], answer: 1, explain: 'frequent 频繁的 = happening often。' },
    { id: 'v-40', type: 'vocab', zone: 'snow', prompt: 'accurate', options: ['wrong', 'exact and correct', 'quick', 'loud'], answer: 1, explain: 'accurate 准确的 = exact and correct。' },

    /* ===== 完形 2×12（语篇见 CLOZE_PASSAGES） ===== */
    { id: 'c-b1', type: 'cloze', zone: 'village', passageId: 'bridge', blank: 1, options: ['is', 'was', 'were', 'be'], answer: 1, explain: 'many years ago 表过去，桥"被建"用 was built。' },
    { id: 'c-b2', type: 'cloze', zone: 'village', passageId: 'bridge', blank: 2, options: ['people', 'person', 'child', 'animals'], answer: 0, explain: 'of the island 的岛民，复数 people。' },
    { id: 'c-b3', type: 'cloze', zone: 'village', passageId: 'bridge', blank: 3, options: ['fetch', 'eat', 'plant', 'burn'], answer: 0, explain: 'fetch water 取水是固定搭配。' },
    { id: 'c-b4', type: 'cloze', zone: 'village', passageId: 'bridge', blank: 4, options: ['blow', 'blew', 'blows', 'blowing'], answer: 1, explain: 'Last winter 过去时，storm 是主语，blew away 吹走。' },
    { id: 'c-b5', type: 'cloze', zone: 'village', passageId: 'bridge', blank: 5, options: ['short', 'long', 'wide', 'high'], answer: 1, explain: '桥坏了要绕山走，是"a long way"很远的路。' },
    { id: 'c-b6', type: 'cloze', zone: 'village', passageId: 'bridge', blank: 6, options: ['share', 'eat', 'hide', 'sell'], answer: 0, explain: 'share ideas 分享想法。' },
    { id: 'c-b7', type: 'cloze', zone: 'village', passageId: 'bridge', blank: 7, options: ['break', 'rebuild', 'draw', 'describe'], answer: 1, explain: '大家一起修桥 = rebuild the bridge。' },
    { id: 'c-b8', type: 'cloze', zone: 'village', passageId: 'bridge', blank: 8, options: ['clever', 'terrible', 'noisy', 'wet'], answer: 0, explain: '大家采纳了她的主意，说明主意 clever（聪明）。' },
    { id: 'c-b9', type: 'cloze', zone: 'village', passageId: 'bridge', blank: 9, options: ['Everyone', 'Nothing', 'Nobody', 'Anywhere'], answer: 0, explain: 'Everyone worked hard 大家都努力干活。' },
    { id: 'c-b10', type: 'cloze', zone: 'village', passageId: 'bridge', blank: 10, options: ['strong', 'weak', 'empty', 'cold'], answer: 0, explain: '修好了，桥又结实了 = strong。' },
    { id: 'c-b11', type: 'cloze', zone: 'village', passageId: 'bridge', blank: 11, options: ['river', 'path', 'wall', 'moon'], answer: 1, explain: '去河边近且安全的是"路" path。' },
    { id: 'c-b12', type: 'cloze', zone: 'village', passageId: 'bridge', blank: 12, options: ['hero', 'baker', 'stranger', 'visitor'], answer: 0, explain: '想出好主意的女孩成了村里的 hero（英雄）。' },
    { id: 'c-l1', type: 'cloze', zone: 'village', passageId: 'letter', blank: 1, options: ['from', 'on', 'under', 'between'], answer: 0, explain: 'writing from the mountains 从山里写信。' },
    { id: 'c-l2', type: 'cloze', zone: 'village', passageId: 'letter', blank: 2, options: ['grow up', 'grew up', 'growing up', 'grown up'], answer: 1, explain: '年轻时长大 = 过去时 grew up。' },
    { id: 'c-l3', type: 'cloze', zone: 'village', passageId: 'letter', blank: 3, options: ['is', 'was', 'were', 'are'], answer: 1, explain: '那时生活很难，过去时 was。' },
    { id: 'c-l4', type: 'cloze', zone: 'village', passageId: 'letter', blank: 4, options: ['in', 'at', 'on', 'by'], answer: 1, explain: 'at sunrise 日出时分是固定搭配。' },
    { id: 'c-l5', type: 'cloze', zone: 'village', passageId: 'letter', blank: 5, options: ['turned', 'painted', 'sang', 'flew'], answer: 0, explain: '天色变暗 = the sky turned dark。' },
    { id: 'c-l6', type: 'cloze', zone: 'village', passageId: 'letter', blank: 6, options: ['was', 'were', 'is', 'had'], answer: 1, explain: 'no school 单数概念但 there be 倒装看真实主语…no school 是单数？"There ___ no school"：school 单数，但此处习惯用 there was no school；这里选项有 was/were——正确是 was。' },
    { id: 'c-l7', type: 'cloze', zone: 'village', passageId: 'letter', blank: 7, options: ['me', 'my', 'I', 'us'], answer: 0, explain: 'taught 后接宾格：taught me at home。' },
    { id: 'c-l8', type: 'cloze', zone: 'village', passageId: 'letter', blank: 8, options: ['by', 'with', 'under', 'for'], answer: 0, explain: 'by the light of 借着……的光。' },
    { id: 'c-l9', type: 'cloze', zone: 'village', passageId: 'letter', blank: 9, options: ['so strong', 'very strong', 'too strong', 'such strong'], answer: 0, explain: 'so...that... 如此……以至于……' },
    { id: 'c-l10', type: 'cloze', zone: 'village', passageId: 'letter', blank: 10, options: ['never', 'ever', 'always', 'often'], answer: 0, explain: '我从未忘记那些日子 = have never forgotten。' },
    { id: 'c-l11', type: 'cloze', zone: 'village', passageId: 'letter', blank: 11, options: ['show', 'tell', 'hide', 'lend'], answer: 0, explain: 'show you the old lamp 给你看那盏旧灯。' },
    { id: 'c-l12', type: 'cloze', zone: 'village', passageId: 'letter', blank: 12, options: ['show', 'tell', 'teach', 'give'], answer: 1, explain: 'tell you the stories 给你讲故事（搭配 tell stories）。' },

    /* ===== 阅读 2×5（语篇见 READING_PASSAGES） ===== */
    { id: 'r-01', type: 'reading', zone: 'volcano', passageId: 'firefly', prompt: 'When does the festival take place?', options: ['On the first warm night of summer', 'In the middle of winter', 'On a ship at sea', 'Every single night'], answer: 0, explain: '第一句：on the first warm night of summer。' },
    { id: 'r-02', type: 'reading', zone: 'volcano', passageId: 'firefly', prompt: 'What do children use the jars for?', options: ['To drink water', 'To catch fireflies', 'To store coins', 'To plant flowers'], answer: 1, explain: 'catching fireflies to light their way home。' },
    { id: 'r-03', type: 'reading', zone: 'volcano', passageId: 'firefly', prompt: 'Who tells a story at the festival?', options: ['A young girl', 'The oldest person', 'A sea captain', 'The children'], answer: 1, explain: 'The oldest person in the village then tells a story。' },
    { id: 'r-04', type: 'reading', zone: 'volcano', passageId: 'firefly', prompt: 'Why do people let the fireflies go?', options: ['The jars are too heavy', 'Fireflies make noise at night', 'Keeping them long is believed to bring bad luck', 'The fireflies are hungry'], answer: 2, explain: 'keeping a firefly for more than one night brings bad luck。' },
    { id: 'r-05', type: 'reading', zone: 'volcano', passageId: 'firefly', prompt: 'What is the story in the passage about?', options: ['A girl who guided a lost ship to safety', 'A fire that burned a village', 'A jar full of gold', 'A ship that never returned'], answer: 0, explain: 'a young girl who once guided a lost ship to safety。' },
    { id: 'r-06', type: 'reading', zone: 'volcano', passageId: 'cave', prompt: 'Who found the paintings?', options: ['Scientists', 'A group of students', 'Farmers', 'Fishermen'], answer: 1, explain: 'a group of students was exploring…when they found paintings。' },
    { id: 'r-07', type: 'reading', zone: 'volcano', passageId: 'cave', prompt: 'What did the paintings NOT show?', options: ['Animals', 'Boats', 'People with spears', 'Trees'], answer: 3, explain: 'showed animals, boats, and people holding spears——没有树。' },
    { id: 'r-08', type: 'reading', zone: 'volcano', passageId: 'cave', prompt: 'How old are the paintings?', options: ['About 200 years old', 'More than 2,000 years old', 'About 20,000 years old', 'Less than 100 years old'], answer: 1, explain: 'more than two thousand years old。' },
    { id: 'r-09', type: 'reading', zone: 'volcano', passageId: 'cave', prompt: 'Why is the cave closed to visitors?', options: ['The paintings are easily damaged', 'There are wild animals inside', 'The cave is too dark', 'Students broke the pots'], answer: 0, explain: 'easily damaged by heat and light。' },
    { id: 'r-10', type: 'reading', zone: 'volcano', passageId: 'cave', prompt: 'Who may enter the cave today?', options: ['Anyone who buys a ticket', 'Tourists on weekends', 'Only scientists with special permission', 'The students who found it'], answer: 2, explain: 'Only scientists with special permission may enter。' },

    /* ===== 拼写 12（字母乱序玩法） ===== */
    { id: 's-01', type: 'spelling', zone: 'cave', word: 'dangerous', meaning: '危险的' },
    { id: 's-02', type: 'spelling', zone: 'cave', word: 'mountain', meaning: '山' },
    { id: 's-03', type: 'spelling', zone: 'cave', word: 'village', meaning: '村庄' },
    { id: 's-04', type: 'spelling', zone: 'cave', word: 'treasure', meaning: '宝藏' },
    { id: 's-05', type: 'spelling', zone: 'cave', word: 'forest', meaning: '森林' },
    { id: 's-06', type: 'spelling', zone: 'cave', word: 'harvest', meaning: '收获' },
    { id: 's-07', type: 'spelling', zone: 'cave', word: 'journey', meaning: '旅行' },
    { id: 's-08', type: 'spelling', zone: 'cave', word: 'courage', meaning: '勇气' },
    { id: 's-09', type: 'spelling', zone: 'cave', word: 'island', meaning: '岛屿' },
    { id: 's-10', type: 'spelling', zone: 'cave', word: 'bright', meaning: '明亮的' },
    { id: 's-11', type: 'spelling', zone: 'cave', word: 'adventure', meaning: '冒险' },
    { id: 's-12', type: 'spelling', zone: 'cave', word: 'storm', meaning: '风暴' },
    { id: 's-13', type: 'spelling', zone: 'cave', word: 'compass', meaning: '指南针' },
    { id: 's-14', type: 'spelling', zone: 'cave', word: 'horizon', meaning: '地平线' },
    { id: 's-15', type: 'spelling', zone: 'cave', word: 'shelter', meaning: '避难所' },
    { id: 's-16', type: 'spelling', zone: 'cave', word: 'capture', meaning: '捕获' },
    { id: 's-17', type: 'spelling', zone: 'cave', word: 'freedom', meaning: '自由' },
    { id: 's-18', type: 'spelling', zone: 'cave', word: 'whisper', meaning: '低语' },
    { id: 's-19', type: 'spelling', zone: 'cave', word: 'sunrise', meaning: '日出' },
    { id: 's-20', type: 'spelling', zone: 'cave', word: 'lantern', meaning: '灯笼' },

    /* ===== 听力 8（TTS 朗读 → 选意思） ===== */
    { id: 'l-01', type: 'listening', zone: 'beach', say: 'bridge', prompt: '（听发音）它是什么意思？', options: ['a path over a river', 'a kind of food', 'a loud noise', 'a small animal'], answer: 0, explain: 'bridge 桥。' },
    { id: 'l-02', type: 'listening', zone: 'beach', say: 'lantern', prompt: '（听发音）它是什么意思？', options: ['a kind of boat', 'a lamp in a case', 'a tall tree', 'a heavy rain'], answer: 1, explain: 'lantern 灯笼。' },
    { id: 'l-03', type: 'listening', zone: 'beach', say: 'market', prompt: '（听发音）它是什么意思？', options: ['a place to buy and sell', 'a mountain top', 'a deep hole', 'a fast horse'], answer: 0, explain: 'market 市场。' },
    { id: 'l-04', type: 'listening', zone: 'beach', say: 'harvest', prompt: '（听发音）它是什么意思？', options: ['a winter storm', 'the act of gathering crops', 'a kind of song', 'a small house'], answer: 1, explain: 'harvest 收获。' },
    { id: 'l-05', type: 'listening', zone: 'beach', say: 'voyage', prompt: '（听发音）它是什么意思？', options: ['a long trip by sea', 'a short sleep', 'a piece of paper', 'a group of birds'], answer: 0, explain: 'voyage 航海旅行。' },
    { id: 'l-06', type: 'listening', zone: 'beach', say: 'tide', prompt: '（听发音）它是什么意思？', options: ['a type of fish', 'the rise and fall of the sea', 'a dry season', 'a sailing boat'], answer: 1, explain: 'tide 潮汐。' },
    { id: 'l-07', type: 'listening', zone: 'beach', say: 'cave', prompt: '（听发音）它是什么意思？', options: ['a large open field', 'a hole in a mountain', 'a city street', 'a wooden bridge'], answer: 1, explain: 'cave 洞穴。' },
    { id: 'l-08', type: 'listening', zone: 'beach', say: 'anchor', prompt: '（听发音）它是什么意思？', options: ['a sea bird', 'a tool that stops a boat', 'a strong wind', 'a treasure map'], answer: 1, explain: 'anchor 锚。' },
    { id: 'l-09', type: 'listening', zone: 'beach', say: 'compass', prompt: '（听发音）它是什么意思？', options: ['a tool that shows direction', 'a kind of fruit', 'a piece of cloth', 'a deep hole'], answer: 0, explain: 'compass 指南针。' },
    { id: 'l-10', type: 'listening', zone: 'beach', say: 'shore', prompt: '（听发音）它是什么意思？', options: ['the land beside the sea', 'a tall mountain', 'a group of fish', 'a wooden boat'], answer: 0, explain: 'shore 海岸。' },
    { id: 'l-11', type: 'listening', zone: 'beach', say: 'rescue', prompt: '（听发音）它是什么意思？', options: ['to make something new', 'to save someone from danger', 'to cook a meal', 'to sing a song'], answer: 1, explain: 'rescue 营救。' },
    { id: 'l-12', type: 'listening', zone: 'beach', say: 'treasure', prompt: '（听发音）它是什么意思？', options: ['a box of gold and jewels', 'a heavy storm', 'a sea monster', 'an old sailor'], answer: 0, explain: 'treasure 宝藏。' },

    /* ===== 科学 20（Lab 科学实验室区，关键词中英双语） ===== */
    { id: 'sci-01', type: 'science', zone: 'lab', prompt: 'Water turns into vapour when it is heated. 水受热会变成 ___（蒸汽）？', options: ['vapour 蒸汽', 'ice 冰', 'snow 雪', 'wind 风'], answer: 0, explain: 'vapour 蒸汽：水受热蒸发（evaporate）。' },
    { id: 'sci-02', type: 'science', zone: 'lab', prompt: 'Ice melts and becomes ___. 冰融化会变成 ___（水）？', options: ['water 水', 'steam 蒸汽', 'air 空气', 'sand 沙'], answer: 0, explain: 'melt 融化：ice → water。' },
    { id: 'sci-03', type: 'science', zone: 'lab', prompt: 'Plants make food using ___ 植物用 ___ 制造养分。', options: ['sunlight 阳光', 'moonlight 月光', 'wind 风', 'soil 泥土'], answer: 0, explain: 'sunlight 阳光：光合作用（photosynthesis）。' },
    { id: 'sci-04', type: 'science', zone: 'lab', prompt: 'Things fall down because of ___. 物体下落是因为 ___。', options: ['gravity 重力', 'magnet 磁铁', 'wind 风', 'sound 声音'], answer: 0, explain: 'gravity 重力。' },
    { id: 'sci-05', type: 'science', zone: 'lab', prompt: 'The Sun is a ___. 太阳是一颗 ___。', options: ['star 恒星', 'planet 行星', 'moon 月亮', 'cloud 云'], answer: 0, explain: 'star 恒星：太阳是离我们最近的恒星。' },
    { id: 'sci-06', type: 'science', zone: 'lab', prompt: 'The Moon goes around the ___. 月球绕着 ___ 转。', options: ['Earth 地球', 'Sun 太阳', 'Mars 火星', 'sky 天空'], answer: 0, explain: 'Earth 地球：月球是地球的卫星（satellite）。' },
    { id: 'sci-07', type: 'science', zone: 'lab', prompt: 'Humans breathe in ___ to live. 人类呼吸吸入 ___。', options: ['oxygen 氧气', 'carbon dioxide 二氧化碳', 'hydrogen 氢气', 'smoke 烟'], answer: 0, explain: 'oxygen 氧气：呼出 carbon dioxide 二氧化碳。' },
    { id: 'sci-08', type: 'science', zone: 'lab', prompt: 'A caterpillar grows into a ___. 毛毛虫会变成 ___。', options: ['butterfly 蝴蝶', 'bee 蜜蜂', 'bird 鸟', 'frog 青蛙'], answer: 0, explain: 'butterfly 蝴蝶：完全变态（metamorphosis）。' },
    { id: 'sci-09', type: 'science', zone: 'lab', prompt: 'Magnets attract ___. 磁铁吸引 ___。', options: ['iron 铁', 'wood 木头', 'glass 玻璃', 'paper 纸'], answer: 0, explain: 'iron 铁：magnet 磁铁。' },
    { id: 'sci-10', type: 'science', zone: 'lab', prompt: 'Solid, liquid and gas are states of ___. 固体、液体、气体是 ___ 的三种状态。', options: ['matter 物质', 'energy 能量', 'light 光', 'heat 热'], answer: 0, explain: 'matter 物质：solid 固体 / liquid 液体 / gas 气体。' },
    { id: 'sci-11', type: 'science', zone: 'lab', prompt: 'A seed grows into a ___. 种子会长成 ___。', options: ['plant 植物', 'rock 岩石', 'cloud 云', 'fish 鱼'], answer: 0, explain: 'plant 植物：seed 种子发芽（germinate）。' },
    { id: 'sci-12', type: 'science', zone: 'lab', prompt: 'A shark is a kind of ___. 鲨鱼是一种 ___。', options: ['fish 鱼', 'mammal 哺乳动物', 'bird 鸟', 'reptile 爬行动物'], answer: 0, explain: 'fish 鱼类：鲨鱼用鳃（gills）呼吸。' },
    { id: 'sci-13', type: 'science', zone: 'lab', prompt: 'Clouds give us ___. 云给我们带来 ___。', options: ['rain 雨', 'snow only 只有雪', 'lightning only 只有闪电', 'wind only 只有风'], answer: 0, explain: 'rain 雨：云由小水滴（water drops）组成。' },
    { id: 'sci-14', type: 'science', zone: 'lab', prompt: 'Fire needs ___ to burn. 火燃烧需要 ___。', options: ['oxygen 氧气', 'water 水', 'sand 沙', 'ice 冰'], answer: 0, explain: 'oxygen 氧气：燃烧三要素之一。' },
    { id: 'sci-15', type: 'science', zone: 'lab', prompt: 'The Earth goes around the ___. 地球绕着 ___ 转。', options: ['Sun 太阳', 'Moon 月亮', 'Mars 火星', 'star 恒星'], answer: 0, explain: 'Sun 太阳：公转（revolution）一圈约 365 天。' },
    { id: 'sci-16', type: 'science', zone: 'lab', prompt: 'Salt ___ in water. 盐在水中会 ___。', options: ['dissolve 溶解', 'melt 熔化', 'burn 燃烧', 'freeze 结冰'], answer: 0, explain: 'dissolve 溶解：盐化成肉眼看不见的小颗粒。' },
    { id: 'sci-17', type: 'science', zone: 'lab', prompt: 'Which one is a mammal 哪一个是哺乳动物？', options: ['dolphin 海豚', 'shark 鲨鱼', 'frog 青蛙', 'snake 蛇'], answer: 0, explain: 'dolphin 海豚：哺乳动物用肺呼吸、喂奶。' },
    { id: 'sci-18', type: 'science', zone: 'lab', prompt: 'We hear sound through our ___. 我们用 ___ 听到声音。', options: ['ears 耳朵', 'eyes 眼睛', 'nose 鼻子', 'hands 手'], answer: 0, explain: 'ears 耳朵：声音通过空气（air）传播。' },
    { id: 'sci-19', type: 'science', zone: 'lab', prompt: 'Which animal lays eggs 哪一种动物会下蛋？', options: ['hen 母鸡', 'cow 奶牛', 'dog 狗', 'cat 猫'], answer: 0, explain: 'hen 母鸡：卵生（lay eggs）；哺乳动物胎生。' },
    { id: 'sci-20', type: 'science', zone: 'lab', prompt: 'Rainbows appear after ___. 彩虹通常出现在 ___ 之后。', options: ['rain 雨', 'snow 雪', 'wind 风', 'fog 雾'], answer: 0, explain: 'rain 雨：阳光折射（refract）水滴形成彩虹。' }
  ];

  /* 自定义词表 distractor 意义池（家长注入单词不足 4 个时补齐干扰项） */
  var MEANING_POOL = ['a kind of food', 'a loud noise', 'a small animal', 'a tall tree', 'a heavy rain', 'a fast horse', 'a deep hole', 'a piece of paper', 'a winter storm', 'a small house', 'a group of birds', 'a dry season'];

  function byType(type, includeCustom) {
    var list = QUESTIONS.filter(function (q) { return q.type === type; });
    if (includeCustom && root.GB && root.GB.customQuestions) {
      list = list.concat(root.GB.customQuestions.filter(function (q) { return q.type === type; }));
    }
    return list;
  }
  function byZone(zone) { return QUESTIONS.filter(function (q) { return q.zone === zone; }); }
  function byId(id) { return QUESTIONS.find(function (q) { return q.id === id; }); }
  function clozeFor(passageId) {
    return QUESTIONS.filter(function (q) { return q.type === 'cloze' && q.passageId === passageId; })
      .sort(function (a, b) { return a.blank - b.blank; });
  }

  /* 家长自定义词注入：[{word, meaning}] → 词汇题 */
  function makeCustomQuestions(words) {
    var out = [];
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (!w || !w.word || !w.meaning) continue;
      var opts = [w.meaning];
      var pool = MEANING_POOL.slice();
      while (opts.length < 4 && pool.length) {
        var j = Math.floor(Math.random() * pool.length);
        var cand = pool.splice(j, 1)[0];
        if (opts.indexOf(cand) === -1) opts.push(cand);
      }
      // 正确项随机位置
      var idx = Math.floor(Math.random() * 4);
      var correct = opts[0];
      var shuffled = opts.slice(1);
      shuffled.splice(idx, 0, correct);
      out.push({
        id: 'x-' + i + '-' + w.word, type: 'vocab', zone: 'snow', custom: true,
        prompt: w.word, options: shuffled, answer: shuffled.indexOf(correct),
        explain: w.word + ' = ' + w.meaning
      });
    }
    return out;
  }

  /* 题库完整性校验（测试用，也供启动自检） */
  function validate() {
    var errors = [];
    var ids = {};
    QUESTIONS.forEach(function (q) {
      if (!q.id) { errors.push('missing id'); return; }
      if (ids[q.id]) errors.push('duplicate id ' + q.id);
      ids[q.id] = true;
      if (q.type === 'spelling') {
        if (!q.word || !/^[a-zA-Z]{4,12}$/.test(q.word)) errors.push(q.id + ' bad word');
        if (!q.meaning) errors.push(q.id + ' missing meaning');
      } else {
        if (!Array.isArray(q.options) || q.options.length !== 4) errors.push(q.id + ' options != 4');
        if (typeof q.answer !== 'number' || q.answer < 0 || q.answer > 3) errors.push(q.id + ' bad answer index');
        else {
          var uniq = q.options.slice().sort().join('|');
          if (new Set(q.options).size !== 4) errors.push(q.id + ' duplicate options');
          if (uniq.length < 0) errors.push('unreachable');
        }
        if (!q.prompt && q.type !== 'cloze') errors.push(q.id + ' missing prompt');
      }
    });
    // 完形：语篇空位数与题目数一致
    CLOZE_PASSAGES.forEach(function (p) {
      var blanks = (p.text.match(/\|\d+\|/g) || []).length;
      var qs = QUESTIONS.filter(function (q) { return q.passageId === p.id; });
      if (qs.length !== blanks) errors.push('cloze ' + p.id + ': blanks=' + blanks + ' questions=' + qs.length);
      qs.forEach(function (q) {
        if (!q.options || q.options.length !== 4) errors.push(q.id + ' options');
      });
    });
    // 阅读：语篇存在
    QUESTIONS.filter(function (q) { return q.type === 'reading'; }).forEach(function (q) {
      if (!READING_PASSAGES.find(function (p) { return p.id === q.passageId; })) errors.push(q.id + ' unknown passage');
    });
    return errors;
  }

  GB.questions = {
    QUESTIONS: QUESTIONS,
    CLOZE_PASSAGES: CLOZE_PASSAGES,
    READING_PASSAGES: READING_PASSAGES,
    byType: byType, byZone: byZone, byId: byId, clozeFor: clozeFor,
    makeCustomQuestions: makeCustomQuestions, validate: validate
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
