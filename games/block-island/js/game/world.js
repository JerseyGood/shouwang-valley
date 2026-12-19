/* 方块岛大冒险 · 2D 等距伪 3D 世界（Canvas 2D）
 * v2 重写：放弃 WebGL（第 10/11 轮两次渲染灾难），改用等距钻石瓦片 + 预渲染地形。
 * - 地形静态部分一次性烘焙到离屏画布（零逐帧 draw call 压力）
 * - 动态实体（玩家/词兽/方块/船/树/房/墙）按 (x+z) 深度排序绘制
 * - 对外 API 与旧 3D 版兼容：World/findGroundY/terrain.heightAt/pause/resume/_testStep/
 *   addBeastMesh/removeBeastMesh/scene(add/remove)/player/opts
 */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  var TW2 = 32;  // 等距瓦片半宽（64×32 菱形）
  var TH2 = 16;  // 等距瓦片半高
  var ELEV = 14; // 每 1 格高度的像素抬升

  /* ---------- 地形数据（高度图算法与 v1 一致，seed 不变） ---------- */
  function makeTerrain(w, d) {
    var seed = 12345;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var grid = [];
    var x0 = -w / 2, z0 = -d / 2;
    for (var x = 0; x <= w; x++) { grid[x] = []; for (var z = 0; z <= d; z++) {
      var cx = (x - w / 2) / (w / 2), cz = (z - d / 2) / (d / 2);
      var dist = Math.sqrt(cx * cx + cz * cz);
      grid[x][z] = (1 - dist * 1.05) * 7 + rnd() * 2.2 - 0.6;
    } }
    function heightAt(x, z) {
      var xi = Math.max(0, Math.min(w, Math.round(x - x0)));
      var zi = Math.max(0, Math.min(d, Math.round(z - z0)));
      return grid[xi][zi];
    }
    function topColor(h) {
      if (h < 0.4) return '#3F8CC9';
      if (h < 0.9) return '#D9C97E';
      if (h < 4.2) return '#6DBE45';
      if (h < 5.6) return '#8B8B8B';
      return '#EAF4FA';
    }
    return { grid: grid, x0: x0, z0: z0, heightAt: heightAt, topColor: topColor, w: w, d: d };
  }

  /* ---------- 等距投影 ---------- */
  function isoSX(wx, wz) { return (wx - wz) * TW2; }
  function isoSY(wx, wz, elev) { return (wx + wz) * TH2 - (elev || 0) * ELEV; }

  /* 颜色加深/提亮（侧面用） */
  function shade(color, f) {
    color = String(color);
    var r, g, b;
    if (color.slice(0, 4) === 'rgb(') {
      var p = color.slice(4, -1).split(',');
      r = +p[0]; g = +p[1]; b = +p[2];
    } else if (color.slice(0, 5) === 'rgba(') {
      var q = color.slice(5, -1).split(',');
      r = +q[0]; g = +q[1]; b = +q[2];
    } else if (color.charAt(0) === '#') {
      r = parseInt(color.slice(1, 3), 16);
      g = parseInt(color.slice(3, 5), 16);
      b = parseInt(color.slice(5, 7), 16);
    } else {
      return color; // 未知格式原样返回（防御）
    }
    if (isNaN(r) || isNaN(g) || isNaN(b)) return color;
    return 'rgb(' + Math.round(r * f) + ',' + Math.round(g * f) + ',' + Math.round(b * f) + ')';
  }

  /* ---------- 地形预渲染（一次性烘焙整座岛） ---------- */
  /* 背景：渐变天空 + 远山剪影 + 云 + 阳光光晕 */
  function drawBackdrop(ctx, w, h, tMs, theme) {
    var t = timeSec(tMs); // 循环传入毫秒时间戳 → 转秒（否则云/粒子快 1000 倍）
    var sky = theme && theme.sky || ['#9ED2EA', '#CFEBF4', '#F2F7EC'];
    var grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, sky[0]); grad.addColorStop(0.5, sky[1]); grad.addColorStop(1, sky[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // 远山两层
    ctx.fillStyle = 'rgba(150,185,185,0.5)';
    ctx.beginPath();
    ctx.moveTo(-40, h * 0.42);
    ctx.quadraticCurveTo(w * 0.22, h * 0.26, w * 0.52, h * 0.4);
    ctx.quadraticCurveTo(w * 0.78, h * 0.24, w + 60, h * 0.38);
    ctx.lineTo(w + 60, h); ctx.lineTo(-40, h);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(120,165,165,0.62)';
    ctx.beginPath();
    ctx.moveTo(-40, h * 0.5);
    ctx.quadraticCurveTo(w * 0.3, h * 0.36, w * 0.6, h * 0.48);
    ctx.quadraticCurveTo(w * 0.85, h * 0.34, w + 60, h * 0.46);
    ctx.lineTo(w + 60, h); ctx.lineTo(-40, h);
    ctx.closePath(); ctx.fill();
    // 云
    for (var k = 0; k < 3; k++) {
      var cx = ((k * 260 + t * 5) % (w + 240)) - 120;
      var cy = h * 0.10 + k * h * 0.07;
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.beginPath(); ctx.ellipse(cx, cy, 44, 13, 0, 0, 6.3); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + 22, cy - 8, 26, 11, 0, 0, 6.3); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx - 20, cy + 3, 20, 8, 0, 0, 6.3); ctx.fill();
    }
    // 阳光光晕
    var sun = ctx.createRadialGradient(w * 0.12, h * 0.1, 8, w * 0.12, h * 0.1, h * 0.6);
    sun.addColorStop(0, 'rgba(255,236,180,0.5)');
    sun.addColorStop(1, 'rgba(255,236,180,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);
  }

  /* 区域粒子：萤火虫/落雪/火星/浮尘/蝴蝶/细沙闪光 */
  function drawAmbient(ctx, w, h, tMs, theme) {
    var t = timeSec(tMs); // 同上：毫秒 → 秒
    var kind = theme && theme.particle || 'butterfly';
    var i, n, x, y;
    if (kind === 'firefly') {
      for (i = 0; i < 14; i++) {
        x = (i * 137 + t * 9) % w;
        y = h * 0.55 + Math.sin(t * 1.3 + i * 2.1) * 26 + (i * 31) % (h * 0.3);
        var a = 0.25 + 0.25 * Math.sin(t * 2.4 + i);
        ctx.fillStyle = 'rgba(255,240,150,' + a.toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 6.3); ctx.fill();
      }
    } else if (kind === 'snow') {
      for (i = 0; i < 26; i++) {
        x = (i * 97 + Math.sin(t * 0.6 + i) * 18 + t * 12) % w;
        y = (i * 53 + t * 34) % h;
        ctx.fillStyle = 'rgba(255,255,255,' + (0.5 + 0.3 * Math.sin(i + t)).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 6.3); ctx.fill();
      }
    } else if (kind === 'ember') {
      for (i = 0; i < 16; i++) {
        x = (i * 113 + Math.sin(t + i) * 14) % w;
        y = h - ((i * 71 + t * 40) % (h * 0.9));
        var ea = 0.35 + 0.3 * Math.sin(t * 3 + i);
        ctx.fillStyle = 'rgba(255,140,70,' + ea.toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 6.3); ctx.fill();
      }
    } else if (kind === 'dust') {
      for (i = 0; i < 18; i++) {
        x = (i * 151 + t * 5) % w;
        y = (i * 89 + Math.sin(t * 0.8 + i) * 20) % h;
        ctx.fillStyle = 'rgba(230,230,255,' + (0.18 + 0.12 * Math.sin(t + i)).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(x, y, 1.4, 0, 6.3); ctx.fill();
      }
    } else if (kind === 'mote') {
      for (i = 0; i < 16; i++) {
        x = (i * 127 + t * 7) % w;
        y = (i * 61 + Math.sin(t * 1.1 + i) * 24) % h;
        ctx.fillStyle = 'rgba(200,180,255,' + (0.2 + 0.15 * Math.sin(t * 2 + i)).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(x, y, 1.7, 0, 6.3); ctx.fill();
      }
    } else if (kind === 'sparkle') {
      for (i = 0; i < 12; i++) {
        x = (i * 173 + t * 6) % w;
        y = (i * 97 + Math.sin(t + i * 3) * 16) % h;
        var sa = 0.2 + 0.2 * Math.sin(t * 3 + i * 2);
        ctx.fillStyle = 'rgba(255,250,220,' + sa.toFixed(2) + ')';
        ctx.fillRect(x, y, 2, 2);
      }
    } else { // butterfly
      for (i = 0; i < 4; i++) {
        var bx = (i * 197 + t * 26) % w;
        var by = h * 0.42 + Math.sin(t * 1.4 + i * 2) * 30;
        var flap = Math.abs(Math.sin(t * 8 + i)) * 3.4 + 1;
        ctx.fillStyle = i % 2 ? 'rgba(255,209,232,0.9)' : 'rgba(207,232,255,0.9)';
        ctx.beginPath(); ctx.ellipse(bx - flap, by - 1, flap, 2.2, -0.5, 0, 6.3); ctx.fill();
        ctx.beginPath(); ctx.ellipse(bx + flap, by - 1, flap, 2.2, 0.5, 0, 6.3); ctx.fill();
      }
    }
  }

  /* 后期：金色时刻暖调 + 移轴模糊 + 暗角 */
  function postGrade(ctx, w, h, theme) {
    var tint = theme && theme.tint || 'rgba(255,200,120,0.18)';
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    // 左侧阳光渐隐
    var lg = ctx.createLinearGradient(0, 0, w * 0.65, h);
    lg.addColorStop(0, 'rgba(255,220,150,0.14)');
    lg.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, w, h);
    // 移轴：上下边缘模糊
    var tmp = document.createElement('canvas');
    tmp.width = w; tmp.height = h;
    tmp.getContext('2d').drawImage(ctx.canvas, 0, 0);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, w, Math.min(64, h * 0.12)); ctx.clip();
    ctx.filter = 'blur(2px)'; ctx.drawImage(tmp, 0, 0); ctx.filter = 'none';
    ctx.restore();
    ctx.save();
    ctx.beginPath(); ctx.rect(0, h - Math.min(70, h * 0.13), w, Math.min(70, h * 0.13)); ctx.clip();
    ctx.filter = 'blur(2.6px)'; ctx.drawImage(tmp, 0, 0); ctx.filter = 'none';
    ctx.restore();
    // 暗角
    var vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.38, w / 2, h / 2, h * 0.82);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(20,20,40,0.22)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }

  function prerenderTerrain(terrain, pathSet) {
    var w = terrain.w, d = terrain.d, x0 = terrain.x0, z0 = terrain.z0, grid = terrain.grid;
    var OX = (d) * TW2 + TW2;               // (wx-wz) ∈ [-d*TW2, w*TW2] → 平移到正区
    var OY = (w + d) * TH2 / 2 + 8 * ELEV + 20; // (wx+wz) ∈ [-(w+d)*TH2/2, +同值] → 上沿还要扣掉最高地形
    var cw = (w + d) * TW2 + TW2 * 2;
    var ch = (w + d) * TH2 + 8 * ELEV + TH2 * 2 + 40;
    var cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    var waterCells = []; // 水面格（波光动画用）
    var ctx = cv.getContext('2d');
    var hgt = function (h) { return Math.max(h, 0.35); }; // 水面统一 0.35

    for (var i = 0; i <= w; i++) for (var j = 0; j <= d; j++) {
      var wx = x0 + i, wz = z0 + j;
      var h = grid[i][j];
      var sx = isoSX(wx, wz) + OX;
      var baseY = isoSY(wx, wz, 0) + OY;
      // 量化台阶：渲染高度取整 → 相邻格形成平整台地 + 1 格台阶（消除白噪声悬崖的"乱"）
      var top = h < 0.35 ? 0.35 : Math.floor(h);
      var ty = baseY - top * ELEV;
      var colH = top * ELEV + 6;
      var isPath = pathSet && h >= 0.35 && pathSet[Math.round(wx) + ',' + Math.round(wz)];
      var color = isPath ? '#C9AE79' : terrain.topColor(h);

      if (h < 0.35) {
        // 水：海床暗色 + 半透明水面，无侧面（邻块会盖住）
        ctx.fillStyle = shade('#2B6E9E', 1);
        diamond(ctx, sx, baseY - 0.15 * ELEV);
        ctx.fill();
        ctx.fillStyle = 'rgba(63,140,201,0.8)';
        diamond(ctx, sx, baseY - 0.35 * ELEV);
        ctx.fill();
        waterCells.push({ sx: sx, sy: baseY - 0.35 * ELEV });
        continue;
      }
      // 侧面：左（西南）与右（东南），颜色加深
      ctx.fillStyle = shade(color, 0.62);
      ctx.beginPath();
      ctx.moveTo(sx - TW2, ty);
      ctx.lineTo(sx, ty + TH2);
      ctx.lineTo(sx, ty + TH2 + colH);
      ctx.lineTo(sx - TW2, ty + colH);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = shade(color, 0.45);
      ctx.beginPath();
      ctx.moveTo(sx + TW2, ty);
      ctx.lineTo(sx, ty + TH2);
      ctx.lineTo(sx, ty + TH2 + colH);
      ctx.lineTo(sx + TW2, ty + colH);
      ctx.closePath(); ctx.fill();
      // 顶面菱形（渐变受光 + 棋盘微差 + 细节纹理）
      var fillCol = color;
      if (color === '#6DBE45' && (i + j) % 2 === 0) fillCol = shade(color, 0.93);
      if (color === '#EAF4FA' && (i + j) % 2 === 0) fillCol = shade(color, 0.96);
      if (!isPath) {
        var tg = ctx.createLinearGradient(0, ty - TH2, 0, ty + TH2);
        tg.addColorStop(0, shade(fillCol, 1.08));
        tg.addColorStop(1, shade(fillCol, 0.9));
        ctx.fillStyle = tg;
      } else {
        ctx.fillStyle = fillCol;
      }
      diamond(ctx, sx, ty);
      ctx.fill();
      // 顶面描边（方块感）
      ctx.strokeStyle = isPath ? 'rgba(90,70,40,0.35)' : 'rgba(25,45,25,0.14)';
      ctx.lineWidth = isPath ? 1.2 : 1;
      diamond(ctx, sx, ty);
      ctx.stroke();
      // ---- 细节装饰（偏移格心，避免结构采样误判）----
      var hash = ((i * 73856093) ^ (j * 19349663)) >>> 0;
      var rndv = function (k) { return ((hash >> (k * 3)) % 100) / 100; };
      if (isPath) {
        ctx.fillStyle = 'rgba(120,95,55,0.35)';
        ctx.beginPath(); ctx.arc(sx - 8 + rndv(1) * 4, ty + 2, 2.2, 0, 6.3); ctx.fill();
        ctx.fillStyle = 'rgba(255,240,200,0.22)';
        ctx.fillRect(sx + 5, ty - 3, 5, 1.4);
      } else if (color === '#6DBE45') {
        if (rndv(1) < 0.55) {
          ctx.strokeStyle = 'rgba(40,90,30,0.5)'; ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(sx - 9, ty + 3); ctx.lineTo(sx - 7, ty - 3);
          ctx.moveTo(sx + 7, ty + 4); ctx.lineTo(sx + 9, ty - 2);
          ctx.stroke();
        }
        if (rndv(2) < 0.10) { // 野花
          var fcol = rndv(3) < 0.5 ? '#F0679A' : (rndv(3) < 0.6 ? '#F5C542' : '#FFFFFF');
          ctx.strokeStyle = 'rgba(50,110,40,0.8)'; ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.moveTo(sx - 6 + rndv(4) * 3, ty + 5); ctx.lineTo(sx - 6 + rndv(4) * 3, ty - 1); ctx.stroke();
          ctx.fillStyle = fcol;
          ctx.beginPath(); ctx.arc(sx - 6 + rndv(4) * 3, ty - 2, 2.4, 0, 6.3); ctx.fill();
        }
        if (rndv(5) < 0.05) { // 蘑菇
          ctx.fillStyle = '#F2E6D0'; ctx.fillRect(sx + 7, ty + 1, 3, 4);
          ctx.fillStyle = '#D94A3A';
          ctx.beginPath(); ctx.arc(sx + 8.5, ty + 1, 4, Math.PI, 0); ctx.fill();
        }
      } else if (color === '#D9C97E') {
        ctx.strokeStyle = 'rgba(180,150,90,0.55)'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(sx - 9, ty + 3); ctx.quadraticCurveTo(sx, ty + 6, sx + 9, ty + 3); ctx.stroke();
      } else if (color === '#8B8B8B') {
        if (rndv(1) < 0.55) {
          ctx.fillStyle = 'rgba(90,90,90,0.5)';
          ctx.beginPath(); ctx.arc(sx - 7, ty + 2, 1.7, 0, 6.3); ctx.fill();
          ctx.fillStyle = 'rgba(160,160,160,0.6)';
          ctx.beginPath(); ctx.arc(sx + 8, ty - 3, 1.2, 0, 6.3); ctx.fill();
        }
      } else if (color === '#EAF4FA') {
        if (rndv(1) < 0.5) {
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.beginPath(); ctx.arc(sx + 7, ty - 2, 1.4, 0, 6.3); ctx.fill();
        }
      }
    }
    return { canvas: cv, OX: OX, OY: OY, waterCells: waterCells };
  }

  function diamond(ctx, sx, sy) {
    ctx.beginPath();
    ctx.moveTo(sx, sy - TH2);
    ctx.lineTo(sx + TW2, sy);
    ctx.lineTo(sx, sy + TH2);
    ctx.lineTo(sx - TW2, sy);
    ctx.closePath();
  }

  /* ---------- 实体绘制 ---------- */
  /* 渲染器选择（纯函数，可单测）：决定一个实体用什么绘制函数 */
  function renderKey(o) {
    if (!o) return 'player';
    if (o.type === 'block') return 'block';
    if (o.type === 'wall') return 'wall';
    if (o.type === 'coin') return 'coin';
    if (o.type === 'chest') return 'chest';
    if (o.type === 'npc') return 'npc';
    if (o.kind === 'player' || o.type === 'player') return 'player';
    if (o.kind) return 'beast';
    if (o.type === 'tree') return 'tree';
    if (o.type === 'house') return 'house';
    if (o.type === 'ship') return 'ship';
    if (o.type === 'windmill') return 'windmill';
    if (o.type === 'lantern') return 'lantern';
    if (o.type === 'fence') return 'fence';
    if (o.type === 'barrel') return 'barrel';
    if (o.type === 'signpost') return 'signpost';
    return 'player';
  }

  /* 毫秒 → 秒（背景/粒子动画统一单位，可单测） */
  function timeSec(ms) { return (ms || 0) / 1000; }

  var animT = 0; // 全局动画时钟（秒），loop 每帧更新
  function drawPlayer(ctx, sx, sy, ent) {
    var flip = (ent.facingX || 1) < 0;
    var swing = Math.sin((ent.walkPhase || 0) * 1.4) * 3;
    var bob = Math.sin(animT * 2.2 + (ent.id || 0)) * 1.2;
    ctx.save();
    ctx.translate(sx, sy + bob);
    if (flip) ctx.scale(-1, 1);
    // 落地影
    ctx.fillStyle = 'rgba(20,40,25,0.28)';
    ctx.beginPath(); ctx.ellipse(1, 2 - bob, 13, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#1d2a3a';
    // 腿
    ctx.fillStyle = '#2C3E70';
    ctx.beginPath(); roundRect(ctx, -7, -14 + swing, 6, 14 - swing, 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); roundRect(ctx, 1, -14 - swing, 6, 14 + swing, 2); ctx.fill(); ctx.stroke();
    // 身体（上亮下暗）
    var bodyGrad = ctx.createLinearGradient(0, -33, 0, -13);
    bodyGrad.addColorStop(0, '#5FB0E8'); bodyGrad.addColorStop(1, '#2E6FA8');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath(); roundRect(ctx, -9, -33, 18, 20, 4); ctx.fill(); ctx.stroke();
    // 手臂
    ctx.fillStyle = '#EFBE7D';
    ctx.beginPath(); roundRect(ctx, -13, -31, 5, 14, 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); roundRect(ctx, 8, -31, 5, 14, 2); ctx.fill(); ctx.stroke();
    // 头
    var headGrad = ctx.createLinearGradient(0, -50, 0, -33);
    headGrad.addColorStop(0, '#F5CE93'); headGrad.addColorStop(1, '#D9A566');
    ctx.fillStyle = headGrad;
    ctx.beginPath(); roundRect(ctx, -8, -51, 16, 17, 5); ctx.fill(); ctx.stroke();
    // 头发
    ctx.fillStyle = '#5A3E26';
    ctx.beginPath(); roundRect(ctx, -8, -51, 16, 6, 5); ctx.fill(); ctx.stroke();
    // 眼睛 + 高光
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(1, -43, 2.6, 3.4);
    ctx.fillRect(5.2, -43, 2.6, 3.4);
    ctx.fillStyle = '#fff';
    ctx.fillRect(1.8, -42.4, 1, 1.1);
    ctx.fillRect(6, -42.4, 1, 1.1);
    // 腮红
    ctx.fillStyle = 'rgba(235,120,110,0.35)';
    ctx.beginPath(); ctx.ellipse(-4, -40, 2.4, 1.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7, -40, 2.4, 1.4, 0, 0, Math.PI * 2); ctx.fill();
    // 木剑（武器充能后装备）：剑柄 + 护手 + 剑身 + 高光
    if (ent.armed) {
      var swing2 = Math.sin((ent.walkPhase || 0) * 1.4) * 2;
      ctx.save();
      ctx.translate(11, -28 + swing2);
      ctx.rotate(-0.35);
      ctx.lineWidth = 1.6; ctx.strokeStyle = '#4a3218';
      ctx.fillStyle = '#8B5A2B';                    // 剑柄
      ctx.beginPath(); roundRect(ctx, -1.6, 0, 3.2, 7, 1); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#C9A227';                    // 护手
      ctx.beginPath(); roundRect(ctx, -5, -3, 10, 3.4, 1); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#D8DBE2';                    // 剑身
      ctx.beginPath(); roundRect(ctx, -2.2, -20, 4.4, 18, 1.2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';     // 高光
      ctx.fillRect(-1, -18, 1.2, 14);
      ctx.restore();
    }
    ctx.restore();
  }

  var BEAST_LOOKS = {
    creeper: { color: '#58B34A', eye: '#1E3B1E', size: 30 },
    slime:   { color: '#9B59D0', eye: '#5B2E86', size: 26 },
    zombie:  { color: '#5A9E52', eye: '#2E4057', size: 30 },
    crab:    { color: '#E8871E', eye: '#000000', size: 24 },
    dragon:  { color: '#D64545', eye: '#F5C542', size: 44 },
    ghost:   { color: '#B7E3E8', eye: '#254B52', size: 30 }
  };

  function drawBeast(ctx, sx, sy, ent) {
    var look = BEAST_LOOKS[ent.kind] || BEAST_LOOKS.creeper;
    var s = look.size * (ent.revenge ? 1.3 : 1);
    var bob = Math.sin(animT * 3 + (ent.id || 0)) * 2;
    var breathe = 1 + Math.sin(animT * 2.4 + (ent.id || 0)) * 0.03;
    ctx.save();
    ctx.translate(sx, sy + bob);
    // 复仇光环
    if (ent.revenge) {
      ctx.fillStyle = 'rgba(214,69,69,' + (0.18 + Math.sin(animT * 4) * 0.06) + ')';
      ctx.beginPath(); ctx.ellipse(0, -s / 2, s * 0.9, s * 1.1, 0, 0, Math.PI * 2); ctx.fill();
    }
    // 影子
    ctx.fillStyle = 'rgba(20,40,25,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 2 - bob, s * 0.5, s * 0.22, 0, 0, Math.PI * 2); ctx.fill();
    // 身体（上亮下暗 + 深色描边）
    var g = ctx.createLinearGradient(0, -s, 0, 0);
    g.addColorStop(0, shade(look.color, 1.22));
    g.addColorStop(1, shade(look.color, 0.8));
    ctx.fillStyle = g;
    ctx.strokeStyle = shade(look.color, 0.32);
    ctx.lineWidth = 2.2;
    ctx.save();
    ctx.scale(breathe, 1 / breathe);
    roundRect(ctx, -s / 2, -s, s, s, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
    if (ent.dormant) {
      // 沉睡：闭眼 + 飘 Zz
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(-s * 0.3, -s * 0.62, s * 0.18, 2.5);
      ctx.fillRect(s * 0.12, -s * 0.62, s * 0.18, 2.5);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = 'bold 11px Fredoka, sans-serif';
      ctx.fillText('z', s * 0.25, -s - 6 + Math.sin(animT * 2) * 2);
      ctx.fillText('Z', s * 0.4, -s - 16 + Math.sin(animT * 2 + 1) * 2);
    } else {
      // 白眼球 + 黑瞳 + 高光（可爱化）
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(-s * 0.19, -s * 0.68, s * 0.16, s * 0.18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(s * 0.19, -s * 0.68, s * 0.16, s * 0.18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = look.eye;
      ctx.beginPath(); ctx.arc(-s * 0.17, -s * 0.68, s * 0.075, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s * 0.21, -s * 0.68, s * 0.075, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-s * 0.19, -s * 0.71, s * 0.03, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s * 0.19, -s * 0.71, s * 0.03, 0, Math.PI * 2); ctx.fill();
      // 嘴
      ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, -s * 0.42, s * 0.13, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawBlock(ctx, sx, sy, ent) {
    // 自由建造方块：等距小立方
    var s = 0.9, hw = TW2 * s, hh = TH2 * s, hgt = ELEV * 2;
    var top = sy - hgt;
    ctx.fillStyle = shade(ent.colorHex, 0.62);
    ctx.beginPath();
    ctx.moveTo(sx - hw, top); ctx.lineTo(sx, top + hh); ctx.lineTo(sx, top + hh + hgt); ctx.lineTo(sx - hw, top + hgt);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(ent.colorHex, 0.45);
    ctx.beginPath();
    ctx.moveTo(sx + hw, top); ctx.lineTo(sx, top + hh); ctx.lineTo(sx, top + hh + hgt); ctx.lineTo(sx + hw, top + hgt);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = ent.colorHex;
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.5;
    diamondS(ctx, sx, top, hw, hh); ctx.fill(); ctx.stroke();
  }

  function diamondS(ctx, sx, sy, hw, hh) {
    ctx.beginPath();
    ctx.moveTo(sx, sy - hh); ctx.lineTo(sx + hw, sy); ctx.lineTo(sx, sy + hh); ctx.lineTo(sx - hw, sy);
    ctx.closePath();
  }

  function drawTree(ctx, sx, sy, ent) {
    var seed = (ent.id || 0) * 1.7;
    var sway = Math.sin(animT * 1.3 + seed) * 1.4;
    ctx.fillStyle = 'rgba(20,40,25,0.25)';
    ctx.beginPath(); ctx.ellipse(sx + 4, sy + 2, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#2b1d10';
    ctx.fillStyle = '#7A5230';
    ctx.beginPath(); roundRect(ctx, sx - 5, sy - 24, 10, 24, 3); ctx.fill(); ctx.stroke();
    var c1 = ctx.createLinearGradient(0, sy - 62, 0, sy - 34);
    c1.addColorStop(0, '#7FD65E'); c1.addColorStop(1, '#3F8F35');
    ctx.fillStyle = c1;
    ctx.beginPath(); roundRect(ctx, sx - 20 + sway, sy - 52, 40, 26, 12); ctx.fill(); ctx.stroke();
    var c2 = ctx.createLinearGradient(0, sy - 72, 0, sy - 48);
    c2.addColorStop(0, '#8FE56C'); c2.addColorStop(1, '#4FA23F');
    ctx.fillStyle = c2;
    ctx.beginPath(); roundRect(ctx, sx - 14 + sway, sy - 64, 28, 20, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#E8503A'; ctx.strokeStyle = '#8B2B1E'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(sx - 8 + sway, sy - 50, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(sx + 6 + sway, sy - 56, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  function drawHouse(ctx, sx, sy, ent) {
    var w = 54, h = 40;
    ctx.fillStyle = 'rgba(20,40,25,0.3)';
    ctx.beginPath(); ctx.ellipse(sx + 4, sy + 3, 40, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#3a2410';
    var wall = ctx.createLinearGradient(0, sy - h, 0, sy);
    wall.addColorStop(0, '#F2E2C0'); wall.addColorStop(1, '#C9B38A');
    ctx.fillStyle = wall;
    ctx.fillRect(sx - w / 2, sy - h, w, h);
    ctx.strokeRect(sx - w / 2, sy - h, w, h);
    var roof = ctx.createLinearGradient(0, sy - h - 22, 0, sy - h);
    roof.addColorStop(0, '#C75B45'); roof.addColorStop(1, '#8B3A2E');
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(sx - w / 2 - 8, sy - h);
    ctx.lineTo(sx, sy - h - 24);
    ctx.lineTo(sx + w / 2 + 8, sy - h);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // 窗（暖光）
    var gl = ctx.createLinearGradient(0, sy - 30, 0, sy - 18);
    gl.addColorStop(0, '#FFE9A8'); gl.addColorStop(1, '#FFC94D');
    ctx.fillStyle = gl;
    ctx.fillRect(sx - 18, sy - 30, 12, 12); ctx.strokeRect(sx - 18, sy - 30, 12, 12);
    ctx.fillRect(sx + 6, sy - 30, 12, 12); ctx.strokeRect(sx + 6, sy - 30, 12, 12);
    ctx.strokeStyle = '#7a4a10'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(sx - 12, sy - 30); ctx.lineTo(sx - 12, sy - 18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + 12, sy - 30); ctx.lineTo(sx + 12, sy - 18); ctx.stroke();
    // 门
    ctx.fillStyle = '#5E3D1C';
    ctx.fillRect(sx - 7, sy - 22, 14, 22);
    ctx.strokeRect(sx - 7, sy - 22, 14, 22);
    ctx.fillStyle = '#F5C542';
    ctx.beginPath(); ctx.arc(sx + 3, sy - 11, 1.6, 0, Math.PI * 2); ctx.fill();
    // 烟囱烟
    for (var k = 0; k < 3; k++) {
      var ph = (animT * 0.5 + k * 0.33) % 1;
      ctx.fillStyle = 'rgba(240,240,245,' + (0.35 * (1 - ph)).toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(sx + 20 + Math.sin(animT + k) * 6, sy - h - 26 - ph * 34, 5 + ph * 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCoin(ctx, sx, sy, ent) {
    var t = animT;
    var wob = Math.sin(t * 3 + (ent.phase || 0)) * 3;
    var wid = Math.abs(Math.cos(t * 2 + (ent.phase || 0))) * 7 + 3;
    var gold = ent.gold;
    ctx.fillStyle = 'rgba(20,40,25,0.22)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 1, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
    var glow = ctx.createRadialGradient(sx, sy - 14 + wob * 0.3, 2, sx, sy - 14 + wob * 0.3, gold ? 24 : 17);
    glow.addColorStop(0, gold ? 'rgba(255,215,80,0.65)' : 'rgba(255,220,90,0.45)');
    glow.addColorStop(1, 'rgba(255,220,90,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sx, sy - 14 + wob * 0.3, gold ? 24 : 17, 0, Math.PI * 2); ctx.fill();
    var g2 = ctx.createLinearGradient(sx, sy - 22, sx, sy - 6);
    g2.addColorStop(0, gold ? '#FFF3B0' : '#FFE27A');
    g2.addColorStop(1, gold ? '#E8B93A' : '#D9A21F');
    ctx.fillStyle = g2;
    ctx.strokeStyle = gold ? '#9a6a10' : '#8a5f0c'; ctx.lineWidth = 1.6;
    var rw = gold ? wid * 1.15 : wid, rh = gold ? 10 : 9;
    ctx.beginPath(); ctx.ellipse(sx, sy - 14 + wob * 0.3, rw, rh, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(sx - 1.2, sy - 19 + wob * 0.3, 2.4, 9);
  }

  function drawChest(ctx, sx, sy, ent) {
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath(); ctx.ellipse(sx, sy, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
    if (ent.opened) {
      ctx.fillStyle = '#8B5A2B';
      roundRect(ctx, sx - 16, sy - 12, 32, 12, 3); ctx.fill();
      ctx.fillStyle = '#6B4423';
      roundRect(ctx, sx - 16, sy - 26, 32, 10, 3); ctx.fill();
      ctx.fillStyle = '#F5C542';
      ctx.fillRect(sx - 3, sy - 16, 6, 6);
    } else {
      ctx.fillStyle = '#8B5A2B';
      roundRect(ctx, sx - 16, sy - 20, 32, 20, 3); ctx.fill(); ctx.stroke ? null : 0;
      ctx.strokeStyle = '#5E3D1C'; ctx.lineWidth = 2;
      roundRect(ctx, sx - 16, sy - 20, 32, 20, 3); ctx.stroke();
      ctx.fillStyle = '#F5C542';
      ctx.fillRect(sx - 3, sy - 14, 6, 8);
      ctx.fillStyle = 'rgba(245,197,66,0.5)';
      ctx.beginPath(); ctx.ellipse(sx, sy - 26, 9, 3, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawNPC(ctx, sx, sy, ent) {
    var bob = Math.sin((ent.phase || 0) * 2) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(sx, sy, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
    // 长袍
    ctx.fillStyle = '#7B5CC6';
    ctx.beginPath();
    ctx.moveTo(sx - 10, sy); ctx.lineTo(sx + 10, sy); ctx.lineTo(sx + 6, sy - 26); ctx.lineTo(sx - 6, sy - 26);
    ctx.closePath(); ctx.fill();
    // 头
    ctx.fillStyle = '#E0AC69';
    ctx.fillRect(sx - 7, sy - 40 + bob * 0.3, 14, 14);
    // 白胡子
    ctx.fillStyle = '#E8E8E8';
    ctx.beginPath();
    ctx.moveTo(sx - 6, sy - 30 + bob * 0.3); ctx.lineTo(sx + 6, sy - 30 + bob * 0.3); ctx.lineTo(sx, sy - 18 + bob * 0.3);
    ctx.closePath(); ctx.fill();
    // 漂浮的感叹号
    var fy = sy - 52 + Math.sin((ent.phase || 0) * 3) * 3;
    ctx.fillStyle = '#F5C542';
    ctx.font = 'bold 16px Fredoka, sans-serif';
    ctx.fillText('!', sx - 3, fy);
    ctx.strokeStyle = '#2C2C2C'; ctx.lineWidth = 1;
    ctx.strokeText('!', sx - 3, fy);
  }

  function drawWindmill(ctx, sx, sy, ent) {
    var w = 30, h = 56;
    ctx.fillStyle = 'rgba(20,40,25,0.3)';
    ctx.beginPath(); ctx.ellipse(sx + 4, sy + 3, 24, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = '#4a3218';
    var tw = ctx.createLinearGradient(sx - w / 2, 0, sx + w / 2, 0);
    tw.addColorStop(0, '#EFDFBF'); tw.addColorStop(0.5, '#D9C098'); tw.addColorStop(1, '#B99B6E');
    ctx.fillStyle = tw;
    ctx.beginPath();
    ctx.moveTo(sx - w / 2, sy); ctx.lineTo(sx + w / 2, sy);
    ctx.lineTo(sx + w / 2 - 6, sy - h); ctx.lineTo(sx - w / 2 + 6, sy - h);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // 门
    ctx.fillStyle = '#5E3D1C';
    ctx.beginPath(); ctx.arc(sx, sy - 13, 8, Math.PI, 0); ctx.fill();
    ctx.strokeRect(sx - 8, sy - 13, 16, 13);
    // 窗
    ctx.fillStyle = '#FFE9A8';
    ctx.fillRect(sx - 4, sy - h + 12, 8, 9);
    ctx.strokeRect(sx - 4, sy - h + 12, 8, 9);
    // 叶片（旋转）
    var ang = animT * 0.8;
    ctx.save();
    ctx.translate(sx, sy - h - 5);
    ctx.rotate(ang);
    for (var k = 0; k < 4; k++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#F5EFE0';
      ctx.strokeStyle = '#6B5A3E'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(9, -6); ctx.lineTo(38, -3); ctx.lineTo(38, 4); ctx.lineTo(9, 6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(107,90,62,0.45)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(16, -5); ctx.lineTo(16, 5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(26, -4); ctx.lineTo(26, 4); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#6B5A3E';
    ctx.beginPath(); ctx.arc(sx, sy - h - 5, 4.5, 0, Math.PI * 2); ctx.fill();
  }

  function drawLantern(ctx, sx, sy, ent) {
    ctx.strokeStyle = '#4a3a22'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 30); ctx.stroke();
    var glow = ctx.createRadialGradient(sx, sy - 34, 2, sx, sy - 34, 24);
    glow.addColorStop(0, 'rgba(255,220,120,0.55)'); glow.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sx, sy - 34, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFD86B'; ctx.strokeStyle = '#6B5A2E'; ctx.lineWidth = 1.6;
    ctx.beginPath(); roundRect(ctx, sx - 5, sy - 40, 10, 12, 3); ctx.fill(); ctx.stroke();
  }

  function drawFence(ctx, sx, sy, ent) {
    ctx.strokeStyle = '#8B6A3E'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(sx - 10, sy - 2); ctx.lineTo(sx + 10, sy - 8); ctx.stroke();
    ctx.strokeStyle = '#A07A46'; ctx.lineWidth = 1.6;
    for (var k = -1; k <= 1; k++) {
      var x = sx + k * 9;
      ctx.beginPath(); ctx.moveTo(x, sy + 2 - k * 2); ctx.lineTo(x, sy - 14 - k * 2); ctx.stroke();
    }
  }

  function drawBarrel(ctx, sx, sy, ent) {
    ctx.fillStyle = 'rgba(20,40,25,0.2)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 1, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5A3B1C'; ctx.lineWidth = 1.8;
    ctx.fillStyle = '#9C6B30';
    ctx.beginPath(); roundRect(ctx, sx - 6, sy - 13, 12, 13, 3); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#4a2f14';
    ctx.beginPath(); ctx.moveTo(sx - 6, sy - 9); ctx.lineTo(sx + 6, sy - 9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx - 6, sy - 4); ctx.lineTo(sx + 6, sy - 4); ctx.stroke();
  }

  function drawSignpost(ctx, sx, sy, ent) {
    ctx.strokeStyle = '#6B4A22'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 22); ctx.stroke();
    ctx.fillStyle = '#C9A25E'; ctx.strokeStyle = '#5A3B1C'; ctx.lineWidth = 1.6;
    ctx.beginPath(); roundRect(ctx, sx - 13, sy - 27, 26, 10, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(90,59,28,0.8)';
    ctx.fillRect(sx - 9, sy - 23, 13, 1.6);
  }

  function drawShip(ctx, sx, sy) {
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath(); ctx.ellipse(sx, sy, 26, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9C6B30';
    ctx.beginPath();
    ctx.moveTo(sx - 26, sy - 10); ctx.lineTo(sx + 26, sy - 10);
    ctx.lineTo(sx + 16, sy + 6); ctx.lineTo(sx - 16, sy + 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 46); ctx.lineTo(sx + 18, sy - 12); ctx.lineTo(sx - 2, sy - 12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5E3D1C';
    ctx.fillRect(sx - 2, sy - 46, 4, 36);
  }

  function drawWall(ctx, sx, sy, ent) {
    var t = animT;
    var done = ent && ent.done;
    var bob = Math.sin(t * 2.2 + (ent.phase || 0)) * 2.5;
    // 地面阴影
    ctx.fillStyle = 'rgba(20,40,25,0.25)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, 34, 12, 0, 0, Math.PI * 2); ctx.fill();

    if (done) {
      // 已修复：整齐的石墙 + 金边
      ctx.lineWidth = 2; ctx.strokeStyle = '#4a4a4a';
      for (var rr = 0; rr < 3; rr++) for (var cc = 0; cc < 4; cc++) {
        var bx0 = sx - 34 + cc * 17, by0 = sy - 6 - rr * 13;
        var g0 = ctx.createLinearGradient(0, by0, 0, by0 + 12);
        g0.addColorStop(0, '#C9C9C9'); g0.addColorStop(1, '#8A8A8A');
        ctx.fillStyle = g0;
        roundRect(ctx, bx0, by0, 15, 11, 2); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#F5C542';
      ctx.font = 'bold 13px Fredoka, sans-serif';
      ctx.fillText('✓', sx - 5, sy - 46);
      return;
    }

    // 未修复：破墙 + 金色脉冲光圈（醒目）
    var pulse = 0.45 + 0.25 * Math.sin(t * 3 + (ent.phase || 0));
    var glow = ctx.createRadialGradient(sx, sy - 10, 4, sx, sy - 10, 46);
    glow.addColorStop(0, 'rgba(245,197,66,' + pulse.toFixed(2) + ')');
    glow.addColorStop(1, 'rgba(245,197,66,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.ellipse(sx, sy - 8, 48, 30, 0, 0, Math.PI * 2); ctx.fill();

    // 破墙碎块（不规则、留缺口）
    var blocks = [[-30, -4], [-13, -2], [4, -3], [21, -5], [-22, -18], [-4, -16], [14, -20], [-12, -31], [7, -33]];
    blocks.forEach(function (b, i) {
      var bx = sx + b[0], by = sy + b[1];
      var g = ctx.createLinearGradient(0, by - 12, 0, by);
      g.addColorStop(0, '#A9A9A9'); g.addColorStop(1, '#6E6E6E');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#4a4a4a'; ctx.lineWidth = 1.8;
      roundRect(ctx, bx, by - 12, 15, 12, 3); ctx.fill(); ctx.stroke();
    });
    // 木板脚手架
    ctx.strokeStyle = '#8B5A2B'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx - 26, sy + 2); ctx.lineTo(sx - 20, sy - 40); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + 24, sy + 2); ctx.lineTo(sx + 19, sy - 40); ctx.stroke();

    // 悬浮提示：🔨 + 修墙（随呼吸上下浮动）
    var fy = sy - 58 + bob;
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🔨', sx, fy);
    ctx.font = 'bold 12px "PingFang SC", sans-serif';
    ctx.fillStyle = '#FFD84D';
    ctx.strokeStyle = '#2C2C2C'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    ctx.strokeText('修墙', sx, fy - 22);
    ctx.fillStyle = '#FFD84D';
    ctx.fillText('修墙', sx, fy - 22);
    ctx.textAlign = 'start';
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ---------- 玩家（兼容对象，无 THREE） ---------- */
  function makePlayer() {
    return {
      position: { x: 0, y: 0, z: 0 },
      rotation: { y: 0 },
      facingX: 1,
      walkPhase: 0,
      kind: 'player'
    };
  }

  /* ---------- 词兽外观（兼容对象） ---------- */
  function makeBeast(kind, revenge) {
    var p = { x: 0, y: 0, z: 0 };
    p.set = function (x, y, z) { p.x = x; if (y !== undefined) p.y = y; p.z = z; };
    var scale = { x: 1, y: 1, z: 1 };
    scale.set = function (x, y, z) { scale.x = x; scale.y = y; scale.z = z; };
    return {
      position: p,
      rotation: { y: 0 },
      kind: kind,
      revenge: !!revenge,
      t: 0,
      userData: {
        body: { position: { y: 0 }, userData: {} },
        aura: { scale: scale }
      }
    };
  }

  /* ---------- World ---------- */
  var ZONE_THEMES = {
    village: { sky: ['#9ED2EA', '#CFEBF4', '#F2F7EC'], particle: 'butterfly', tint: 'rgba(255,200,120,0.20)' },
    forest:  { sky: ['#93C9DE', '#C4E4E8', '#E8F4DE'], particle: 'firefly',  tint: 'rgba(255,220,140,0.16)' },
    beach:   { sky: ['#8FD0EC', '#D6EEF8', '#F6F2DC'], particle: 'sparkle',  tint: 'rgba(255,225,150,0.18)' },
    cave:    { sky: ['#6E7A9E', '#96A0BC', '#B8BCCC'], particle: 'dust',     tint: 'rgba(160,170,220,0.10)' },
    snow:    { sky: ['#A9D6EE', '#D8ECF8', '#FFFFFF'], particle: 'snow',     tint: 'rgba(190,220,255,0.16)' },
    volcano: { sky: ['#8E6A78', '#C79A8E', '#E8B08E'], particle: 'ember',    tint: 'rgba(255,150,90,0.16)' },
    lab:     { sky: ['#A8B8E8', '#D4DCF0', '#F4F2FF'], particle: 'mote',     tint: 'rgba(200,170,255,0.14)' }
  };

  function World(container, opts) {
    opts = opts || {};
    var W = 42, D = 42;
    var zoneTheme = opts.zoneTheme || ZONE_THEMES.village;
    this.setZoneTheme = function (id) { zoneTheme = ZONE_THEMES[id] || ZONE_THEMES.village; };
    var self = this;

    var canvas = document.createElement('canvas');
    canvas.width = container.clientWidth || 800;
    canvas.height = container.clientHeight || 600;
    container.appendChild(canvas);
    var ctx = canvas.getContext('2d');

    var terrain = makeTerrain(W, D);
    var villageCenter = opts.villageCenter || [0, 0];

    /* 土路网络：村庄 → 森林 / 村庄 → 海滩（让构图有引导线） */
    var pathSet = {};
    (function buildPaths() {
      var fc = (GB.quests && GB.quests.zoneById('forest') || { center: [-8, -9] }).center;
      var bc = (GB.quests && GB.quests.zoneById('beach') || { center: [13, -4] }).center;
      function line(a, b, width) {
        var steps = 40;
        for (var k = 0; k <= steps; k++) {
          var t = k / steps;
          var px = Math.round(a[0] + (b[0] - a[0]) * t);
          var pz = Math.round(a[1] + (b[1] - a[1]) * t);
          pathSet[px + ',' + pz] = true;
          if (width > 1) pathSet[(px + 1) + ',' + pz] = true;
        }
      }
      line(villageCenter, fc, 1);
      line(villageCenter, bc, 1);
    })();

    // 静态地形烘焙（_baked 暴露给测试做逐瓦片采样验证）
    var baked = prerenderTerrain(terrain, pathSet);

    // 动态实体容器（scene 兼容 shim）
    var dynamicSprites = [];
    var scene = {
      children: dynamicSprites,
      add: function (o) { if (dynamicSprites.indexOf(o) === -1) dynamicSprites.push(o); },
      remove: function (o) { var i = dynamicSprites.indexOf(o); if (i !== -1) dynamicSprites.splice(i, 1); }
    };

    // 玩家
    var player = makePlayer();
    player.position.set = function (x, y, z) { player.position.x = x; if (y !== undefined) player.position.y = y; player.position.z = z; };
    player.position.set(0, 0, 4);

    /* 静态装饰：树（烘焙进地形画布会失去遮挡关系，改为动态 sprite，数量少无压力） */
    var staticProps = [];
    (function scatterTrees() {
      var placed = 0, tries = 0;
      while (placed < 26 && tries < 800) {
        tries++;
        var px = (Math.random() - 0.5) * (W - 3);
        var pz = (Math.random() - 0.5) * (D - 3);
        var hh = terrain.heightAt(px, pz);
        if (hh < 1.2 || hh > 4.2) continue;
        // 避开村庄中心附近
        if (Math.abs(px - villageCenter[0]) < 6 && Math.abs(pz - villageCenter[1]) < 6) continue;
        staticProps.push({ type: 'tree', x: px, z: pz, y: Math.floor(hh), depth: px + pz });
        placed++;
      }
    })();

    /* 村庄建筑（动态 sprite：正确遮挡玩家） */
    (function buildVillage() {
      var v = villageCenter;
      staticProps.push({ type: 'house', x: v[0], z: v[1] - 2, y: Math.floor(terrain.heightAt(v[0], v[1] - 2)), w: 3, h: 2, d: 3, colorHex: '#C9B38A', depth: v[0] + v[1] - 2 });
      staticProps.push({ type: 'house', x: v[0] - 2, z: v[1] - 2, y: Math.floor(terrain.heightAt(v[0] - 2, v[1] - 2)), w: 2.5, h: 2, d: 2.5, colorHex: '#D8CBB3', depth: v[0] - 2 + v[1] - 2 });
      staticProps.push({ type: 'house', x: v[0] + 4, z: v[1] + 2, y: Math.floor(terrain.heightAt(v[0] + 4, v[1] + 2)), w: 2.5, h: 2, d: 2.5, colorHex: '#D8CBB3', depth: v[0] + 4 + v[1] + 2 });
      // 大船：村庄南侧第一块水
      var shipX = v[0] - 2, shipZ = v[1] + 4;
      for (var dzz = 4; dzz <= 14; dzz++) {
        if (terrain.heightAt(shipX, v[1] + dzz) < 0.35) { shipZ = v[1] + dzz; break; }
      }
      staticProps.push({ type: 'ship', x: shipX, z: shipZ, y: 0.35, depth: shipX + shipZ + 0.5 });
      // 布景道具：风车地标（村北坡）、灯笼、栅栏、木桶、路牌
      var windX = v[0] + 7, windZ = v[1] - 5;
      staticProps.push({ type: 'windmill', id: 11, x: windX, z: windZ, y: Math.floor(terrain.heightAt(windX, windZ)), depth: windX + windZ });
      var relProps = [
        ['lantern', v[0] - 3, v[1] + 3],
        ['lantern', v[0] + 3, v[1] + 4],
        ['barrel', v[0] - 5, v[1] - 1],
        ['barrel', v[0] + 5, v[1] - 1],
        ['signpost', v[0], v[1] + 5],
        ['fence', v[0] - 6, v[1] + 1],
        ['fence', v[0] - 7, v[1] + 2],
        ['fence', v[0] + 6, v[1] + 1]
      ];
      relProps.forEach(function (p, idx) {
        var px2 = p[1], pz2 = p[2];
        staticProps.push({ type: p[0], id: 100 + idx, x: px2, z: pz2, y: Math.floor(terrain.heightAt(px2, pz2)), depth: px2 + pz2 });
      });
    })();

    /* ---------- 输入 ---------- */
    var keys = {};
    var ARROW_MAP = { arrowup: 'w', arrowdown: 's', arrowleft: 'a', arrowright: 'd' };
    window.addEventListener('keydown', function (e) {
      var k = e.key.toLowerCase();
      if (ARROW_MAP[k]) { keys[ARROW_MAP[k]] = true; e.preventDefault(); }
      else keys[k] = true;
    });
    window.addEventListener('keyup', function (e) {
      var k = e.key.toLowerCase();
      if (ARROW_MAP[k]) { keys[ARROW_MAP[k]] = false; }
      keys[k] = false;
    });

    var input = { x: 0, z: 0 };
    var joystick = null;
    /* 浮动摇杆：按住画面任意位置拖动（修复：旧版摇杆 display:none 且自己才监听触摸 → 触屏永远无法激活） */
    function setupJoystick() {
      var stick = document.createElement('div');
      stick.id = 'joystick';
      stick.innerHTML = '<div id="joystick-knob"></div>';
      document.body.appendChild(stick);
      var knob = stick.querySelector('#joystick-knob');
      var active = false, baseX = 0, baseY = 0, pointerId = null;

      function isControl(el) {
        // 点在按钮/面板/HUD 上时不启动摇杆
        while (el && el !== container) {
          if (el.tagName === 'BUTTON' || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' ||
              el.tagName === 'A' || (el.className && typeof el.className === 'string' &&
              /bia-(mapbtn|buildbtn|tile|wallopt|p-|story|buildbar|mappanel|wallpanel|qpanel|mission|tower|parent|hud)/.test(el.className))) {
            return true;
          }
          el = el.parentElement;
        }
        return false;
      }

      function onStart(e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (isControl(e.target)) return;
        e.preventDefault();
        pointerId = e.pointerId;
        baseX = e.clientX; baseY = e.clientY;
        active = true;
        stick.style.left = (baseX - 60) + 'px';
        stick.style.top = (baseY - 60) + 'px';
        stick.classList.add('active');
        try { container.setPointerCapture && container.setPointerCapture(e.pointerId); } catch (err) {}
      }
      function onMove(e) {
        if (!active || (pointerId !== null && e.pointerId !== pointerId)) return;
        e.preventDefault();
        var dx = e.clientX - baseX, dy = e.clientY - baseY;
        var len = Math.sqrt(dx * dx + dy * dy);
        var max = 46;
        if (len > max) { dx = dx / len * max; dy = dy / len * max; }
        knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
        // 屏幕方向 → 世界方向（等距）：右 = (+x,-z)，下 = (+x,+z)
        input.x = (dx / max + dy / max) / 2;
        input.z = (dy / max - dx / max) / 2;
      }
      function onEnd(e) {
        if (pointerId !== null && e && e.pointerId !== undefined && e.pointerId !== pointerId) return;
        active = false;
        pointerId = null;
        input.x = 0; input.z = 0;
        knob.style.transform = '';
        stick.classList.remove('active');
      }

      var target = container;
      target.addEventListener('pointerdown', onStart, { passive: false });
      target.addEventListener('pointermove', onMove, { passive: false });
      target.addEventListener('pointerup', onEnd);
      target.addEventListener('pointercancel', onEnd);
      // 兼容老浏览器（无 Pointer Events）
      if (!root.PointerEvent) {
        target.addEventListener('touchstart', onStart, { passive: false });
        target.addEventListener('touchmove', onMove, { passive: false });
        target.addEventListener('touchend', onEnd);
        target.addEventListener('touchcancel', onEnd);
      }
      return stick;
    }
    if (opts.joystick !== false) joystick = setupJoystick();

    /* ---------- 更新 ---------- */
    var facingX = 1, walkPhase = 0, lastDx = 0, lastDz = 1;
    var SPEED = 4.2;
    var focus = null; // 战斗时镜头聚焦中点

    function update(dt) {
      var kx = (keys['d'] ? 1 : 0) - (keys['a'] ? 1 : 0);
      var kz = (keys['s'] ? 1 : 0) - (keys['w'] ? 1 : 0);
      var mx = input.x || kx, mz = input.z || kz;
      var mag = Math.sqrt(mx * mx + mz * mz);
      if (mag > 1) { mx /= mag; mz /= mag; mag = 1; }
      if (mag > 0.05) {
        var nx = player.position.x + mx * SPEED * dt;
        var nz = player.position.z + mz * SPEED * dt;
        var limit = W / 2 - 1.5;
        nx = Math.max(-limit, Math.min(limit, nx));
        nz = Math.max(-limit, Math.min(limit, nz));
        var h = terrain.heightAt(nx, nz);
        if (h >= 0.55) { player.position.x = nx; player.position.z = nz; }
        walkPhase += dt * 9 * mag;
        var sdx = mx - mz; // 屏幕水平方向
        if (Math.abs(sdx) > 0.1) facingX = sdx > 0 ? 1 : -1;
        if (Math.hypot(mx, mz) > 0.1) { lastDx = mx; lastDz = mz; }
      }
      // 世界朝向（yaw）：建造模式"面前一格"依赖它（此前从未更新 → 永远朝同一方向放砖）
      player.rotation.y = Math.atan2(-lastDx, -lastDz);
      player.facingX = facingX;
      player.walkPhase = walkPhase;
      player.position.y = Math.max(0.2, Math.floor(terrain.heightAt(player.position.x, player.position.z)));
    }

    /* 实体屏幕坐标换算（含烘焙偏移与相机） */
    function entityScreen(p, elev) {
      if (camCur.x === null) return { sx: -9999, sy: -9999 };
      return {
        sx: isoSX(p.x, p.z) + baked.OX - camCur.x,
        sy: isoSY(p.x, p.z, elev === undefined ? (p.y || 0) : elev) + baked.OY - camCur.y
      };
    }

    /* ---------- 主循环 ---------- */
    var paused = false;
    var lastT = performance.now();
    var raf;
    var camCur = { x: null, y: null };
    this._camCur = camCur; // 调试钩子
    function loop(t) {
      raf = requestAnimationFrame(loop);
      var dt = Math.min((t - lastT) / 1000, 0.05);
      lastT = t;
      animT = t / 1000;
      if (!paused) {
        update(dt);
        if (self.onFrame) self.onFrame(dt);
      } else if (self.onPauseFrame) {
        self.onPauseFrame(dt); // 战斗/面板打开时世界暂停，但仍需推进引信等 UI 计时
      }
      // 重建绘制列表（每帧；实体数少，代价可忽略）
      var cw = canvas.width, chh = canvas.height;
      var tx = player.position.x, tz = player.position.z;
      if (focus) { tx = (tx + focus.x) / 2; tz = (tz + focus.z) / 2; }
      self.camera._updateAnchor(tx, tz);
      var tgtX = isoSX(tx, tz) + baked.OX - cw / 2;
      var tgtY = isoSY(tx, tz, player.position.y) + baked.OY - chh / 2;
      tgtX = Math.max(0, Math.min(baked.canvas.width - cw, tgtX));
      tgtY = Math.max(0, Math.min(baked.canvas.height - chh, tgtY));
      // 相机平滑：首帧吸附，其后指数插值（丝滑跟拍）
      if (camCur.x === null) { camCur.x = tgtX; camCur.y = tgtY; }
      else { var lerpS = 1 - Math.exp(-dt * 8); camCur.x += (tgtX - camCur.x) * lerpS; camCur.y += (tgtY - camCur.y) * lerpS; }
      var camX = camCur.x, camY = camCur.y;
      ctx.clearRect(0, 0, cw, chh);
      drawBackdrop(ctx, cw, chh, t, zoneTheme);
      ctx.drawImage(baked.canvas, -camX, -camY);
      // 区域环境粒子（萤火虫/落雪/火星/浮尘/蝴蝶）
      drawAmbient(ctx, cw, chh, t, zoneTheme);
      // 水面波光：缓慢闪烁的白色小点（只在水面格）
      var wcl = baked.waterCells;
      if (wcl.length) {
        for (var wk = 0; wk < 30; wk++) {
          var widx = (wk * 53 + Math.floor(t / 450)) % wcl.length;
          var ph = ((t / 500) + wk * 0.37) % 1;
          if (ph < 0.45) {
            ctx.fillStyle = 'rgba(255,255,255,' + (0.10 + ph * 0.3).toFixed(2) + ')';
            ctx.fillRect(wcl[widx].sx - 8 + (wk % 6) * 3 - camX, wcl[widx].sy + 4 + (wk % 9) * 2 - camY, 3, 2);
          }
        }
      }
      // 建造预览：半透明方块显示"这一块会放在哪"
      if (ghostCell) {
        var gs = entityScreen({ x: ghostCell.x, z: ghostCell.z }, ghostCell.y);
        ctx.save();
        ctx.globalAlpha = 0.55;
        drawBlock(ctx, gs.sx, gs.sy, { colorHex: ghostCell.color || '#F5C542' });
        ctx.restore();
      }
      var drawables = [];
      // 玩家本体（独立于 dynamicSprites：单例、每帧绘制）
      (function () {
        var p = player.position;
        var sc = entityScreen(p, p.y || 0);
        drawables.push({ depth: p.x + p.z + 0.01, sx: sc.sx, sy: sc.sy, o: player });
      })();
      dynamicSprites.forEach(function (o) {
        var p = o.position;
        var sc = entityScreen(p, o.type === 'block' ? (p.y || 0) : (p.y || 0));
        drawables.push({ depth: p.x + p.z, sx: sc.sx, sy: sc.sy, o: o });
      });
      staticProps.forEach(function (p) {
        var sc = entityScreen({ x: p.x, z: p.z }, p.y);
        drawables.push({ depth: p.depth, sx: sc.sx, sy: sc.sy, o: p });
      });
      // 动画相位推进（金币旋转/长者漂浮/宝箱光晕）
      var tSec = t / 1000;
      dynamicSprites.forEach(function (o) {
        if (o.type === 'coin') o.phase = tSec * 3;
        if (o.type === 'npc') o.phase = tSec;
      });
      drawables.sort(function (a, b) { return a.depth - b.depth; });
      // 调试：记录每帧绘制统计（QA 用）
      var dbg = { total: drawables.length, player: 0, beast: 0, coin: 0, chest: 0, npc: 0, house: 0, tree: 0 };
      drawables.forEach(function (dl) {
        var k = renderKey(dl.o);
        if (dbg[k] !== undefined) dbg[k]++;
        else dbg.player++;
      });
      self._lastDrawDbg = dbg;
      drawables.forEach(function (dl) {
        var o = dl.o;
        try {
          switch (renderKey(o)) {
            case 'block': drawBlock(ctx, dl.sx, dl.sy, o); break;
            case 'wall': drawWall(ctx, dl.sx, dl.sy, o); break;
            case 'coin': drawCoin(ctx, dl.sx, dl.sy, o); break;
            case 'chest': drawChest(ctx, dl.sx, dl.sy, o); break;
            case 'npc': drawNPC(ctx, dl.sx, dl.sy, o); break;
            case 'beast': drawBeast(ctx, dl.sx, dl.sy, o); break;
            case 'tree': drawTree(ctx, dl.sx, dl.sy, o); break;
            case 'house': drawHouse(ctx, dl.sx, dl.sy, o); break;
            case 'ship': drawShip(ctx, dl.sx, dl.sy); break;
            case 'windmill': drawWindmill(ctx, dl.sx, dl.sy, o); break;
            case 'lantern': drawLantern(ctx, dl.sx, dl.sy, o); break;
            case 'fence': drawFence(ctx, dl.sx, dl.sy, o); break;
            case 'barrel': drawBarrel(ctx, dl.sx, dl.sy, o); break;
            case 'signpost': drawSignpost(ctx, dl.sx, dl.sy, o); break;
            default: drawPlayer(ctx, dl.sx, dl.sy, o);
          }
        } catch (e) { self._lastDrawErr = renderKey(o) + ': ' + e.message; }
      });
      postGrade(ctx, cw, chh, zoneTheme);
    }
    raf = requestAnimationFrame(loop);

    window.addEventListener('resize', function () {
      canvas.width = container.clientWidth || 800;
      canvas.height = container.clientHeight || 600;
    });

    /* ---------- 公开 API（兼容旧 3D 版调用面） ---------- */
    this.canvas = canvas;
    this.scene = scene; // shim: add/remove/children
    this.player = player;
    this.terrain = terrain;
    this.focus = null;
    Object.defineProperty(this, 'focusObj', { get: function () { return focus; } });
    this.addBeastMesh = function (mesh) { scene.add(mesh); };
    this.removeBeastMesh = function (mesh) { scene.remove(mesh); };
    var ghostCell = null;
    this.setGhost = function (cell) { ghostCell = cell || null; };
    this.addBlock = function (x, y, z, colorHex) {
      var o = { type: 'block', position: { x: x, y: y, z: z }, colorHex: colorHex };
      scene.add(o);
      return o;
    };
    this.addWallProp = function (x, z, done) {
      var o = { type: 'wall', position: { x: x, y: 0, z: z }, done: !!done, phase: Math.random() * 6.28 };
      scene.add(o);
      return {
        remove: function () { scene.remove(o); },
        setDone: function (v) { o.done = !!v; }
      };
    };
    this.pause = function () { paused = true; };
    this.resume = function () { paused = false; lastT = performance.now(); };
    this.isPaused = function () { return paused; };
    this.destroy = function () {
      cancelAnimationFrame(raf);
      if (joystick && joystick.parentNode) joystick.parentNode.removeChild(joystick);
      container.innerHTML = '';
    };
    this.findGroundY = function (x, z) { return terrain.heightAt(x, z); };
    this.pathSet = pathSet;
    // 世界坐标 → 画布屏幕坐标（用于飘字/特效定位）
    this.screenOf = function (x, z, elev) {
      return entityScreen({ x: x, z: z }, elev === undefined ? 0 : elev);
    };
    /* 测试钩子 */
    this._baked = baked;
    this._testKeysDown = function (k) { return !!keys[k]; };
    this._testStep = function (dt) { if (!paused) { update(dt); if (self.onFrame) self.onFrame(dt); } };
    // app.js 战斗聚焦接口（旧 camera.lookAt 的替代）
    this.setFocus = function (x, z) { focus = (x === null) ? null : { x: x, z: z }; };
    // 旧字段兼容：camera.position 追踪等距相机的世界锚点（战斗聚焦/恢复时变化）
    var camAnchor = { x: 0, y: 0, z: 0 };
    this.camera = {
      lookAt: function () {},
      position: camAnchor,
      _updateAnchor: function (x, z) { camAnchor.x = x; camAnchor.z = z; }
    };
  }

  GB.world = { World: World, makeBeast: makeBeast, makePlayer: makePlayer, makeTerrain: makeTerrain, isoSX: isoSX, isoSY: isoSY, renderKey: renderKey, timeSec: timeSec };
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
