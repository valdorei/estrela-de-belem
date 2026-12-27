// Colorful stylized vector art renderer for background, Magi on camels, enemies, fountains, and Bethlehem Nativity

window.Art = {
  // Draw star of Bethlehem with glowing cross rays
  drawStar(ctx, x, y, r, time, color = '#fff7c2', glowColor = 'rgba(255, 224, 102, 0.5)') {
    ctx.save();
    ctx.translate(x, y);
    const pulse = 1 + Math.sin(time * 3.1) * 0.12;

    const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 4.2 * pulse);
    grad.addColorStop(0, 'rgba(255,250,210,0.95)');
    grad.addColorStop(0.28, glowColor);
    grad.addColorStop(1, 'rgba(255,220,100,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 4.2 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Long Bethlehem cross rays
    ctx.fillStyle = 'rgba(255, 248, 200, 0.85)';
    const rays = [
      [0, -r * 2.4 * pulse, r * 0.22, r * 2.4 * pulse],
      [0, r * 3.4 * pulse, r * 0.24, r * 3.4 * pulse], // downward tail ray
      [-r * 2.1 * pulse, 0, r * 2.1 * pulse, r * 0.2],
      [r * 2.1 * pulse, 0, r * 2.1 * pulse, r * 0.2],
    ];
    for (let i = 0; i < rays.length; i++) {
      ctx.beginPath();
      if (i === 0) {
        ctx.moveTo(0, -r * 2.5 * pulse);
        ctx.lineTo(r * 0.28, 0);
        ctx.lineTo(-r * 0.28, 0);
      } else if (i === 1) {
        ctx.moveTo(0, r * 3.6 * pulse);
        ctx.lineTo(r * 0.34, 0);
        ctx.lineTo(-r * 0.34, 0);
      } else if (i === 2) {
        ctx.moveTo(-r * 2.2 * pulse, 0);
        ctx.lineTo(0, r * 0.26);
        ctx.lineTo(0, -r * 0.26);
      } else {
        ctx.moveTo(r * 2.2 * pulse, 0);
        ctx.lineTo(0, r * 0.26);
        ctx.lineTo(0, -r * 0.26);
      }
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  // Draw Middle Eastern layered sky + parallax dunes + silhouettes + Bethlehem star
  drawBackground(ctx, w, h, level, camX, time) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, level.sky[0]);
    skyGrad.addColorStop(0.58, level.sky[1]);
    skyGrad.addColorStop(1, level.sky[2]);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Twinkling stars in night or faint dusk
    if (level.theme === 'night' || level.theme === 'war') {
      const alphaBase = level.theme === 'night' ? 0.95 : 0.35;
      for (let i = 0; i < 65; i++) {
        const sx = ((i * 197 + 43) % (w + 120)) - ((camX * 0.04) % (w + 120));
        const px = ((sx % w) + w) % w;
        const sy = (i * 89) % (h * 0.56);
        const tw = 0.55 + Math.sin(time * 2.6 + i * 1.7) * 0.45;
        ctx.fillStyle = `rgba(255, 250, 215, ${alphaBase * tw})`;
        ctx.beginPath();
        ctx.arc(px, sy, (i % 3 === 0 ? 2.4 : 1.4), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Sun or Moon + always visible guiding Star of Bethlehem!
    if (level.theme === 'desert') {
      const sunX = 960 - camX * 0.025;
      const g = ctx.createRadialGradient(sunX, 140, 20, sunX, 140, 140);
      g.addColorStop(0, '#fffce0');
      g.addColorStop(0.38, 'rgba(255, 224, 102, 0.72)');
      g.addColorStop(1, 'rgba(255, 224, 102, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sunX, 140, 140, 0, Math.PI * 2);
      ctx.fill();
      this.drawStar(ctx, 1090 - camX * 0.012, 105, 16, time);
    } else if (level.theme === 'canyon') {
      const sunX = 870 - camX * 0.02;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(sunX, 185, 58, 0, Math.PI * 2);
      ctx.fill();
      this.drawStar(ctx, 1060 - camX * 0.012, 98, 17, time);
    } else if (level.theme === 'war') {
      const sunX = 760 - camX * 0.02;
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(sunX, 230, 68, 0, Math.PI * 2);
      ctx.fill();
      this.drawStar(ctx, 1040 - camX * 0.012, 96, 18, time);
    } else {
      // Crescent moon
      const mx = 220;
      const my = 120;
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(mx, my, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = level.sky[0];
      ctx.beginPath();
      ctx.arc(mx + 16, my - 10, 38, 0, Math.PI * 2);
      ctx.fill();
      // Guiding Star grows larger as you approach Bethlehem
      const progress = Math.min(1, camX / Math.max(1, level.length - w));
      this.drawStar(ctx, 980 - progress * 200, 118, 22 + progress * 14, time);
    }

    // Soft clouds
    const cloudCol =
      level.theme === 'night'
        ? 'rgba(148, 163, 225, 0.14)'
        : level.theme === 'war'
        ? 'rgba(255, 190, 130, 0.25)'
        : 'rgba(255, 252, 240, 0.65)';
    ctx.fillStyle = cloudCol;
    for (let i = 0; i < 7; i++) {
      const cx = (((i * 290 + time * 10) - camX * 0.08) % (w + 260) + (w + 260)) % (w + 260) - 130;
      const cy = 95 + (i % 3) * 58;
      ctx.beginPath();
      ctx.arc(cx, cy, 32, 0, Math.PI * 2);
      ctx.arc(cx + 28, cy - 10, 28, 0, Math.PI * 2);
      ctx.arc(cx + 58, cy, 30, 0, Math.PI * 2);
      ctx.arc(cx + 28, cy + 8, 28, 0, Math.PI * 2);
      ctx.fill();
    }

    // Far dunes + distant pyramids / domes
    this.drawDuneLayer(ctx, w, h, camX * 0.12, 430, 48, 0.0045, level.dunes[0]);

    // Distant Arabian city domes / pyramids silhouette
    ctx.fillStyle = level.theme === 'night' ? '#25265a' : level.theme === 'war' ? '#6d2518' : '#d59348';
    const cityOff = -(camX * 0.18) % 640;
    for (let x = cityOff - 640; x < w + 640; x += 640) {
      if (level.theme === 'desert' || level.theme === 'canyon') {
        // Pyramids
        ctx.beginPath();
        ctx.moveTo(x + 90, 500);
        ctx.lineTo(x + 175, 365);
        ctx.lineTo(x + 260, 500);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x + 210, 500);
        ctx.lineTo(x + 275, 400);
        ctx.lineTo(x + 340, 500);
        ctx.closePath();
        ctx.fill();
      }
      // Domes & minaret
      ctx.fillRect(x + 410, 420, 75, 90);
      ctx.beginPath();
      ctx.arc(x + 447, 420, 35, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(x + 498, 355, 18, 155);
      ctx.beginPath();
      ctx.arc(x + 507, 355, 11, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(x + 505, 332, 4, 14);
    }

    this.drawDuneLayer(ctx, w, h, camX * 0.28, 490, 34, 0.0062, level.dunes[1]);
    this.drawDuneLayer(ctx, w, h, camX * 0.45, 536, 20, 0.008, level.dunes[2]);
  },

  drawDuneLayer(ctx, w, h, scroll, baseY, amp, freq, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 24) {
      const y = baseY + Math.sin((x + scroll) * freq) * amp + Math.cos((x + scroll) * freq * 0.5) * (amp * 0.4);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  },

  // Ground segments & platforms
  drawGround(ctx, seg, level) {
    // Rich sand / stone body
    const g = ctx.createLinearGradient(0, seg.y, 0, seg.y + seg.h);
    g.addColorStop(0, level.groundTop);
    g.addColorStop(0.18, level.groundBody);
    g.addColorStop(1, '#3b1f10');
    ctx.fillStyle = g;
    ctx.fillRect(seg.x, seg.y, seg.w, seg.h);

    // Top bright lip
    ctx.fillStyle = level.theme === 'night' ? '#cbd5e1' : '#ffe69a';
    ctx.fillRect(seg.x, seg.y, seg.w, 12);

    // Decorative tile pebbles / pattern
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let px = seg.x + 22; px < seg.x + seg.w - 20; px += 58) {
      ctx.fillRect(px, seg.y + 28, 22, 8);
      ctx.fillRect(px + 20, seg.y + 52, 18, 7);
    }
  },

  drawPlatform(ctx, p) {
    const palettes = {
      sandstone: ['#fde68a', '#d97706', '#78350f'],
      rock: ['#fdba74', '#b45309', '#5c280a'],
      wood: ['#e2a45c', '#92400e', '#451a03'],
      marble: ['#f8fafc', '#94a3b8', '#334155'],
    };
    const [top, mid, dark] = palettes[p.style] || palettes.sandstone;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.roundRect(p.x + 3, p.y + 5, p.w, p.h, 8);
    ctx.fill();

    ctx.fillStyle = mid;
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.w, p.h, 8);
    ctx.fill();

    ctx.fillStyle = top;
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.w, 10, [8, 8, 2, 2]);
    ctx.fill();

    ctx.strokeStyle = dark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.w, p.h, 8);
    ctx.stroke();

    // Ornate middle rivets / plank marks
    ctx.fillStyle = 'rgba(255,255,255,0.26)';
    for (let x = p.x + 18; x < p.x + p.w - 14; x += 36) {
      ctx.fillRect(x, p.y + 14, 14, 4);
    }
    ctx.restore();
  },

  drawBlock(ctx, b, time) {
    if (b.broken) return;
    const y = b.y - b.bump;
    ctx.save();
    if (b.kind === 'crate') {
      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(b.x, y, b.w, b.h, 6);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(b.x + 6, y + 6);
      ctx.lineTo(b.x + b.w - 6, y + b.h - 6);
      ctx.moveTo(b.x + b.w - 6, y + 6);
      ctx.lineTo(b.x + 6, y + b.h - 6);
      ctx.stroke();
    } else if (b.used) {
      ctx.fillStyle = '#78716c';
      ctx.strokeStyle = '#292524';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(b.x, y, b.w, b.h, 8);
      ctx.fill();
      ctx.stroke();
    } else {
      const shimmer = 0.5 + 0.5 * Math.sin(time * 5 + b.x * 0.04);
      const grad = ctx.createLinearGradient(b.x, y, b.x, y + b.h);
      grad.addColorStop(0, shimmer > 0.5 ? '#ffe77a' : '#ffd447');
      grad.addColorStop(1, '#d97706');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#5c280a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(b.x, y, b.w, b.h, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fff9db';
      ctx.font = 'bold 28px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', b.x + b.w / 2, y + b.h / 2 + 2);
    }
    ctx.restore();
  },

  drawDecor(ctx, d, groundY, time) {
    ctx.save();
    if (d.type === 'palm') {
      const s = d.s || 1;
      ctx.translate(d.x, groundY);
      ctx.scale(s, s);
      const sway = Math.sin(time * 1.8 + d.x * 0.02) * 5;
      // Trunk
      ctx.strokeStyle = '#7c4318';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(16, -80, 8 + sway, -155);
      ctx.stroke();
      ctx.strokeStyle = '#a4622a';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(16, -80, 8 + sway, -155);
      ctx.stroke();
      // Leaves
      ctx.translate(8 + sway, -155);
      const angles = [-2.5, -1.9, -1.2, -0.5, 0.2, 0.7];
      for (const a of angles) {
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = a < -1 ? '#16a34a' : '#22c55e';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(36, -18, 74, 8);
        ctx.quadraticCurveTo(34, -2, 0, 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // Coconuts
      ctx.fillStyle = '#5c280a';
      ctx.beginPath();
      ctx.arc(-5, 6, 7, 0, Math.PI * 2);
      ctx.arc(6, 7, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.type === 'tent') {
      ctx.translate(d.x, groundY);
      ctx.fillStyle = d.c || '#dc2626';
      ctx.beginPath();
      ctx.moveTo(-70, 0);
      ctx.lineTo(0, -82);
      ctx.lineTo(70, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.moveTo(-36, 0);
      ctx.lineTo(0, -82);
      ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(36, 0);
      ctx.lineTo(0, -82);
      ctx.lineTo(10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2d160a';
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(0, -40);
      ctx.lineTo(18, 0);
      ctx.closePath();
      ctx.fill();
    } else if (d.type === 'palace') {
      ctx.translate(d.x, groundY);
      ctx.fillStyle = '#f5deb3';
      ctx.fillRect(-55, -130, 110, 130);
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.arc(0, -130, 48, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#ffd447';
      ctx.fillRect(-4, -196, 8, 22);
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.arc(0, -35, 22, Math.PI, 0);
      ctx.fillRect(-22, -35, 44, 35);
      ctx.fill();
    } else if (d.type === 'ruin') {
      ctx.translate(d.x, groundY);
      ctx.fillStyle = '#b78a5d';
      ctx.fillRect(-36, -90, 22, 90);
      ctx.fillRect(14, -70, 22, 70);
      ctx.fillRect(-42, -98, 84, 14);
    } else if (d.type === 'sign') {
      ctx.translate(d.x, groundY);
      ctx.fillStyle = '#6b3e1b';
      ctx.fillRect(-5, -68, 10, 68);
      ctx.fillStyle = '#fde68a';
      ctx.strokeStyle = '#5c280a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-48, -94, 96, 30, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#451a03';
      ctx.font = 'bold 13px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.text, 0, -79);
    } else if (d.type === 'banner') {
      ctx.translate(d.x, groundY);
      ctx.fillStyle = '#5c280a';
      ctx.fillRect(-4, -125, 8, 125);
      const wave = Math.sin(time * 4 + d.x) * 8;
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(4, -120);
      ctx.lineTo(64, -110 + wave);
      ctx.lineTo(50, -90 + wave * 0.6);
      ctx.lineTo(64, -70 + wave);
      ctx.lineTo(4, -76);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd447';
      ctx.beginPath();
      ctx.arc(28, -96 + wave * 0.3, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.type === 'campfire') {
      ctx.translate(d.x, groundY);
      ctx.fillStyle = '#5c280a';
      ctx.fillRect(-18, -8, 36, 8);
      const fl = Math.sin(time * 12 + d.x) * 6;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-16, -6);
      ctx.quadraticCurveTo(-4, -42 - fl, 0, -48 - fl);
      ctx.quadraticCurveTo(10, -34, 16, -6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-8, -6);
      ctx.quadraticCurveTo(0, -30 - fl * 0.6, 8, -6);
      ctx.closePath();
      ctx.fill();
    } else if (d.type === 'town') {
      ctx.translate(d.x, groundY);
      const houses = [
        { x: -160, w: 90, h: 105, c: '#e2d1b2' },
        { x: -50, w: 105, h: 135, c: '#d8c39e' },
        { x: 75, w: 95, h: 112, c: '#efe1c6' },
        { x: 190, w: 110, h: 98, c: '#dfd0b5' },
      ];
      for (const h of houses) {
        ctx.fillStyle = h.c;
        ctx.fillRect(h.x, -h.h, h.w, h.h);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(h.x - 4, -h.h - 10, h.w + 8, 12);
        // Warm glowing windows
        ctx.fillStyle = '#fde047';
        ctx.fillRect(h.x + 18, -h.h + 24, 18, 22);
        ctx.fillRect(h.x + h.w - 36, -h.h + 24, 18, 22);
      }
    }
    ctx.restore();
  },

  // Sacred Oasis Fountain (heals, refills water, fills special, gives 1-UP!)
  drawFountain(ctx, f, time) {
    ctx.save();
    ctx.translate(f.x, f.y);

    // Glow aura if active
    const glowR = f.used ? 48 : 84 + Math.sin(time * 4) * 10;
    const g = ctx.createRadialGradient(0, -48, 8, 0, -48, glowR);
    g.addColorStop(0, f.used ? 'rgba(56, 189, 248, 0.25)' : 'rgba(125, 249, 255, 0.72)');
    g.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -48, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Stone basin
    ctx.fillStyle = '#e7e5e4';
    ctx.strokeStyle = '#57534e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-52, -26, 104, 26, [6, 6, 2, 2]);
    ctx.fill();
    ctx.stroke();

    // Sparkling water in basin
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-46, -24, 92, 10);

    // Pillar
    ctx.fillStyle = '#f5f5f4';
    ctx.fillRect(-10, -76, 20, 52);
    ctx.strokeRect(-10, -76, 20, 52);

    // Top bowl
    ctx.beginPath();
    ctx.arc(0, -76, 22, 0, Math.PI);
    ctx.fillStyle = '#e7e5e4';
    ctx.fill();
    ctx.stroke();

    // Animated water arcs
    ctx.strokeStyle = f.used ? 'rgba(125, 211, 252, 0.7)' : '#e0f2fe';
    ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      const h = 28 + Math.sin(time * 9 + side) * 5;
      ctx.beginPath();
      ctx.moveTo(0, -78);
      ctx.quadraticCurveTo(side * 22, -78 - h, side * 38, -22);
      ctx.stroke();
    }

    // Label badge
    if (!f.used) {
      const floatY = -114 + Math.sin(time * 4) * 5;
      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-48, floatY - 12, 96, 24, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('FONTE +1UP', 0, floatY);
    }
    ctx.restore();
  },

  // Stage signpost gate (stages 1-3)
  drawStageGoal(ctx, x, groundY, time) {
    ctx.save();
    ctx.translate(x, groundY);
    // Archway
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 4;
    ctx.fillRect(-58, -148, 22, 148);
    ctx.fillRect(36, -148, 22, 148);
    ctx.beginPath();
    ctx.arc(0, -148, 58, Math.PI, 0);
    ctx.lineWidth = 18;
    ctx.strokeStyle = '#ffd447';
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#78350f';
    ctx.stroke();

    // Glowing portal shimmer
    const pg = ctx.createRadialGradient(0, -90, 6, 0, -90, 72);
    pg.addColorStop(0, 'rgba(255, 246, 175, 0.72)');
    pg.addColorStop(1, 'rgba(255, 212, 71, 0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(0, -90, 72, 0, Math.PI * 2);
    ctx.fill();

    this.drawStar(ctx, 0, -218, 16, time);
    ctx.restore();
  },

  // Bethlehem Nativity Manger Scene (Stage 4 finale!)
  drawNativity(ctx, x, groundY, time, deliveredMagi) {
    ctx.save();
    ctx.translate(x, groundY);

    // Heavenly golden light beam from above
    const beam = ctx.createLinearGradient(0, -580, 0, 0);
    beam.addColorStop(0, 'rgba(255, 248, 196, 0.05)');
    beam.addColorStop(0.5, 'rgba(255, 240, 150, 0.25)');
    beam.addColorStop(1, 'rgba(255, 224, 102, 0.48)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-45, -580);
    ctx.lineTo(45, -580);
    ctx.lineTo(155, 0);
    ctx.lineTo(-155, 0);
    ctx.closePath();
    ctx.fill();

    // Big Bethlehem star directly over manger
    this.drawStar(ctx, 0, -275, 26, time);

    // Wooden stable
    ctx.fillStyle = '#5c3317';
    ctx.fillRect(-108, -148, 16, 148);
    ctx.fillRect(92, -148, 16, 148);
    ctx.fillStyle = '#7c4318';
    ctx.fillRect(-92, -138, 184, 138);

    // Straw roof
    ctx.fillStyle = '#eab308';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-132, -132);
    ctx.lineTo(0, -206);
    ctx.lineTo(132, -132);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Joseph (left)
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.roundRect(-78, -96, 36, 94, 12);
    ctx.fill();
    ctx.fillStyle = '#f0be94';
    ctx.beginPath();
    ctx.arc(-60, -108, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4b2e19';
    ctx.beginPath();
    ctx.arc(-60, -104, 13, 0.2, Math.PI - 0.2);
    ctx.fill();

    // Mary (right)
    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.roundRect(42, -92, 36, 90, 12);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(60, -104, 18, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#f0be94';
    ctx.beginPath();
    ctx.arc(60, -102, 14, 0, Math.PI * 2);
    ctx.fill();

    // Manger crib + Baby Jesus with golden halo!
    const hg = ctx.createRadialGradient(0, -40, 4, 0, -40, 48);
    hg.addColorStop(0, 'rgba(255, 248, 180, 0.92)');
    hg.addColorStop(1, 'rgba(255, 212, 71, 0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(0, -40, 48, 0, Math.PI * 2);
    ctx.fill();

    // Wooden manger X-frame
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.lineTo(22, -32);
    ctx.moveTo(26, 0);
    ctx.lineTo(-22, -32);
    ctx.stroke();

    // Straw bed
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(0, -32, 30, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Baby Jesus swaddled
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.ellipse(2, -34, 17, 9, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5cba7';
    ctx.beginPath();
    ctx.arc(-8, -38, 8.5, 0, Math.PI * 2);
    ctx.fill();
    // Little smile & eyes
    ctx.fillStyle = '#3b2416';
    ctx.fillRect(-11, -40, 2, 2);
    ctx.fillRect(-6, -40, 2, 2);

    // Show already-delivered gifts sparkling at the foot of the manger!
    if (deliveredMagi && deliveredMagi.gold) {
      ctx.fillStyle = '#ffd447';
      ctx.fillRect(-38, -14, 18, 14);
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 2;
      ctx.strokeRect(-38, -14, 18, 14);
    }
    if (deliveredMagi && deliveredMagi.incense) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, -9, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    if (deliveredMagi && deliveredMagi.myrrh) {
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.roundRect(22, -16, 14, 16, 4);
      ctx.fill();
    }

    ctx.restore();
  },

  // Magus riding a cheerful camel!
  drawPlayer(ctx, magi, x, y, w, h, facing, animTime, onGround, speedRatio, invincible, shieldTimer, thirsty, dismounted = false) {
    ctx.save();
    ctx.translate(x + w / 2, y + h);
    if (invincible > 0 && Math.floor(animTime * 16) % 2 === 0) ctx.globalAlpha = 0.45;
    if (facing < 0) ctx.scale(-1, 1);

    // Golden/colored shield aura
    if (shieldTimer > 0) {
      const sg = ctx.createRadialGradient(0, -h * 0.5, 16, 0, -h * 0.5, 62);
      sg.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
      sg.addColorStop(0.75, magi.glow);
      sg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, -h * 0.5, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = magi.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -h * 0.5, 52 + Math.sin(animTime * 10) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    const bob = onGround ? Math.abs(Math.sin(animTime * 11)) * speedRatio * 5 : 0;
    const stride = onGround ? Math.sin(animTime * 12) * speedRatio * 10 : 7;

    if (!dismounted) {
      // === CAMEL ===
      ctx.save();
      ctx.translate(0, -bob);

      // Legs
      ctx.strokeStyle = '#c48a47';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-16, -24);
      ctx.lineTo(-18 - stride, -2);
      ctx.moveTo(-6, -24);
      ctx.lineTo(-6 + stride, -2);
      ctx.moveTo(10, -24);
      ctx.lineTo(10 - stride, -2);
      ctx.moveTo(20, -24);
      ctx.lineTo(22 + stride, -2);
      ctx.stroke();

      // Tail
      ctx.strokeStyle = '#a46f32';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-28, -32);
      ctx.quadraticCurveTo(-39, -24, -36, -12);
      ctx.stroke();

      // Body & hump
      ctx.fillStyle = '#d99e57';
      ctx.strokeStyle = '#784619';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(-2, -32, 30, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Royal saddle blanket
      ctx.fillStyle = magi.saddle;
      ctx.beginPath();
      ctx.roundRect(-20, -47, 34, 24, 6);
      ctx.fill();
      ctx.strokeStyle = '#ffd447';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-18, -44, 30, 18);

      // Neck & head
      ctx.fillStyle = '#d99e57';
      ctx.strokeStyle = '#784619';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(16, -34);
      ctx.quadraticCurveTo(32, -32, 34, -56);
      ctx.lineTo(24, -56);
      ctx.quadraticCurveTo(22, -40, 10, -40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Head
      ctx.beginPath();
      ctx.ellipse(33, -57, 13, 8.5, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Ear
      ctx.beginPath();
      ctx.ellipse(24, -64, 4, 6, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Eye
      ctx.fillStyle = '#1f1612';
      ctx.beginPath();
      ctx.arc(34, -59, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Sweat droplet if thirsty!
      if (thirsty) {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(39, -70);
        ctx.quadraticCurveTo(45, -60, 39, -56);
        ctx.quadraticCurveTo(33, -60, 39, -70);
        ctx.fill();
      }
      ctx.restore();
    }

    // === MAGUS RIDER ===
    const riderY = dismounted ? 0 : -34 - bob;
    ctx.save();
    ctx.translate(dismounted ? 0 : -4, riderY);

    // Robe
    ctx.fillStyle = magi.robe;
    ctx.strokeStyle = '#2e160d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-14, -4);
    ctx.lineTo(-10, -34);
    ctx.lineTo(10, -34);
    ctx.lineTo(15, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold trim stripe
    ctx.fillStyle = magi.robeTrim;
    ctx.fillRect(-3, -34, 6, 30);

    // Head
    ctx.fillStyle = magi.skin;
    ctx.beginPath();
    ctx.arc(0, -45, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Beard
    ctx.fillStyle = magi.beard;
    ctx.beginPath();
    if (magi.beardStyle === 'long') {
      ctx.moveTo(-9, -43);
      ctx.quadraticCurveTo(0, -24, 9, -43);
    } else {
      ctx.moveTo(-9, -42);
      ctx.quadraticCurveTo(0, -32, 9, -42);
    }
    ctx.closePath();
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#1f1612';
    ctx.beginPath();
    ctx.arc(5, -47, 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Royal turban + golden crown band + jewel
    ctx.fillStyle = magi.turban;
    ctx.strokeStyle = '#2e160d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -54, 14, 9, 0, Math.PI, 0);
    ctx.lineTo(13, -52);
    ctx.lineTo(-13, -52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffd447';
    ctx.fillRect(-13, -54, 26, 4);
    ctx.fillStyle = magi.turbanGem;
    ctx.beginPath();
    ctx.arc(4, -59, 4, 0, Math.PI * 2);
    ctx.fill();

    // Gift held in hand!
    ctx.fillStyle = magi.accent;
    ctx.strokeStyle = '#3b2416';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(10, -28, 12, 12, 3);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  },

  // Faithful camel resting peacefully (used during the Nativity cutscene)
  drawCamelOnly(ctx, magi, x, groundY, time) {
    ctx.save();
    ctx.translate(x, groundY);
    const breath = Math.sin(time * 2.2) * 1.6;
    // Legs
    ctx.strokeStyle = '#c48a47';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, -24); ctx.lineTo(-18, -2);
    ctx.moveTo(-6, -24); ctx.lineTo(-6, -2);
    ctx.moveTo(10, -24); ctx.lineTo(10, -2);
    ctx.moveTo(20, -24); ctx.lineTo(22, -2);
    ctx.stroke();
    // Tail
    ctx.strokeStyle = '#a46f32';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-28, -32);
    ctx.quadraticCurveTo(-39, -24, -36, -12);
    ctx.stroke();
    // Body
    ctx.fillStyle = '#d99e57';
    ctx.strokeStyle = '#784619';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(-2, -32 - breath, 30, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Royal saddle blanket
    ctx.fillStyle = magi.saddle;
    ctx.beginPath();
    ctx.roundRect(-20, -47 - breath, 34, 24, 6);
    ctx.fill();
    ctx.strokeStyle = '#ffd447';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-18, -44 - breath, 30, 18);
    // Neck & head
    ctx.fillStyle = '#d99e57';
    ctx.strokeStyle = '#784619';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(16, -34 - breath);
    ctx.quadraticCurveTo(32, -32, 34, -56 - breath * 0.5);
    ctx.lineTo(24, -56 - breath * 0.5);
    ctx.quadraticCurveTo(22, -40, 10, -40 - breath);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(33, -57 - breath * 0.5, 13, 8.5, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1f1612';
    ctx.beginPath();
    ctx.arc(34, -59 - breath * 0.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  // Portrait for selection screen cards
  drawPortrait(canvas, magi) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w * 0.65);
    g.addColorStop(0, magi.glow);
    g.addColorStop(1, 'rgba(15, 12, 34, 0.9)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2, h - 6);
    ctx.scale(1.02, 1.02);
    this.drawPlayer(ctx, magi, -22, -62, 44, 62, 1, 0, true, 0, 0, 0, false, true);
    ctx.restore();
  },

  drawEnemy(ctx, e, time) {
    ctx.save();
    ctx.translate(e.x + e.w / 2, e.y + e.h);
    if (e.facing > 0 && e.type !== 'catapult') ctx.scale(-1, 1);

    const flash = e.hitFlash > 0;
    const bob = Math.sin(time * 8 + e.seed) * 3;

    if (e.type === 'thief' || e.type === 'thief_thrower') {
      // Desert bandit with curved headscarf & cloak
      ctx.fillStyle = flash ? '#fff' : (e.type === 'thief_thrower' ? '#166534' : '#3f2e26');
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-16, -40 + bob * 0.4, 32, 38, 10);
      ctx.fill();
      ctx.stroke();

      // Sash
      ctx.fillStyle = e.type === 'thief_thrower' ? '#eab308' : '#dc2626';
      ctx.fillRect(-16, -18, 32, 7);

      // Head + mask
      ctx.fillStyle = '#d99b66';
      ctx.beginPath();
      ctx.arc(0, -48, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(-12, -47, 24, 10);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-6, -51, 4, 3);
      // Turban
      ctx.fillStyle = e.type === 'thief_thrower' ? '#15803d' : '#991b1b';
      ctx.beginPath();
      ctx.arc(0, -54, 13, Math.PI, 0);
      ctx.fill();
      // Dagger / knife
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(-14, -26);
      ctx.lineTo(-30, -32);
      ctx.lineTo(-14, -20);
      ctx.closePath();
      ctx.fill();
    } else if (e.type === 'soldier') {
      // Armored soldier with spear and shield
      ctx.fillStyle = flash ? '#fff' : '#7f1d1d';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-18, -44, 36, 42, 8);
      ctx.fill();
      ctx.stroke();
      // Chest armor
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-14, -38, 28, 20);
      // Helmet
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(0, -52, 13, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.ellipse(2, -66, 12, 5, -0.2, 0, Math.PI * 2);
      ctx.fill();
      // Face
      ctx.fillStyle = '#e0ac69';
      ctx.fillRect(-9, -52, 18, 8);
      ctx.fillStyle = '#000';
      ctx.fillRect(-5, -50, 3, 3);
      // Shield
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#451a03';
      ctx.beginPath();
      ctx.ellipse(-18, -28, 10, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Spear
      ctx.strokeStyle = '#5c280a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(12, -22);
      ctx.lineTo(-34, -36);
      ctx.stroke();
    } else if (e.type === 'archer') {
      // War archer with bow
      ctx.fillStyle = flash ? '#fff' : '#9a3412';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-15, -42, 30, 40, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e0ac69';
      ctx.beginPath();
      ctx.arc(0, -50, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(0, -54, 12, Math.PI, 0);
      ctx.fill();
      // Curved bow
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-14, -30, 18, Math.PI * 0.6, Math.PI * 1.4);
      ctx.stroke();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-20, -46);
      ctx.lineTo(-20, -14);
      ctx.stroke();
    } else if (e.type === 'catapult') {
      // Siege catapult
      ctx.fillStyle = flash ? '#fff' : '#78350f';
      ctx.strokeStyle = '#291506';
      ctx.lineWidth = 3;
      ctx.fillRect(-34, -22, 68, 16);
      ctx.strokeRect(-34, -22, 68, 16);
      // Wheels
      for (const wx of [-22, 22]) {
        ctx.fillStyle = '#451a03';
        ctx.beginPath();
        ctx.arc(wx, -10, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#a16207';
        ctx.beginPath();
        ctx.arc(wx, -10, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Throwing arm
      const swing = e.fireTimer < 0.35 ? -0.9 : 0.25;
      ctx.save();
      ctx.translate(-8, -22);
      ctx.rotate(swing);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(-4, -44, 8, 46);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(0, -44, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (e.type === 'demon_imp') {
      // Flying mischievous desert shadow demon
      const wing = Math.sin(time * 16 + e.seed) * 14;
      ctx.fillStyle = flash ? '#fff' : '#7e22ce';
      ctx.beginPath();
      ctx.moveTo(-10, -24);
      ctx.quadraticCurveTo(-36, -42 + wing, -26, -12 + wing * 0.4);
      ctx.moveTo(10, -24);
      ctx.quadraticCurveTo(36, -42 + wing, 26, -12 + wing * 0.4);
      ctx.fill();

      ctx.fillStyle = flash ? '#fff' : '#581c87';
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -26, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Horns
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(-10, -40);
      ctx.lineTo(-16, -54);
      ctx.lineTo(-2, -43);
      ctx.moveTo(10, -40);
      ctx.lineTo(16, -54);
      ctx.lineTo(2, -43);
      ctx.fill();

      // Glowing eyes
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(-6, -28, 3.8, 0, Math.PI * 2);
      ctx.arc(6, -28, 3.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'demon_brute' || e.type === 'demon_boss') {
      const isBoss = e.type === 'demon_boss';
      const s = isBoss ? 1.55 : 1;
      ctx.scale(s, s);

      // Dark aura
      const aura = ctx.createRadialGradient(0, -34, 8, 0, -34, 48);
      aura.addColorStop(0, isBoss ? 'rgba(244, 63, 94, 0.55)' : 'rgba(168, 85, 247, 0.4)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -34, 48, 0, Math.PI * 2);
      ctx.fill();

      // Wings for boss
      if (isBoss) {
        const wing = Math.sin(time * 8) * 10;
        ctx.fillStyle = '#3b0764';
        ctx.beginPath();
        ctx.moveTo(-18, -42);
        ctx.quadraticCurveTo(-56, -72 + wing, -46, -18);
        ctx.lineTo(-18, -22);
        ctx.moveTo(18, -42);
        ctx.quadraticCurveTo(56, -72 + wing, 46, -18);
        ctx.lineTo(18, -22);
        ctx.fill();
      }

      // Body
      ctx.fillStyle = flash ? '#fff' : (isBoss ? '#4c1d95' : '#3b0764');
      ctx.strokeStyle = isBoss ? '#fb7185' : '#c084fc';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-24, -58 + bob * 0.4, 48, 56, 14);
      ctx.fill();
      ctx.stroke();

      // Horns
      ctx.fillStyle = isBoss ? '#f97316' : '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(-14, -56);
      ctx.lineTo(-28, -80);
      ctx.lineTo(-4, -60);
      ctx.moveTo(14, -56);
      ctx.lineTo(28, -80);
      ctx.lineTo(4, -60);
      ctx.fill();

      // Fiery eyes
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-13, -44, 8, 5);
      ctx.fillRect(5, -44, 8, 5);

      // Mouth
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-10, -28);
      ctx.lineTo(-4, -33);
      ctx.lineTo(4, -28);
      ctx.lineTo(10, -33);
      ctx.stroke();
    }

    ctx.restore();
  },

  drawItem(ctx, it, time) {
    const floatY = it.y + Math.sin(time * 4.5 + it.x * 0.03) * 5;
    ctx.save();
    ctx.translate(it.x, floatY);
    if (it.type === 'star') {
      ctx.rotate(Math.sin(time * 3 + it.x) * 0.25);
      ctx.fillStyle = '#ffd447';
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 15 : 7;
        const a = (Math.PI * i) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (it.type === 'water') {
      // Glowing azure amphora / canteen for the camel
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
      g.addColorStop(0, 'rgba(56, 189, 248, 0.55)');
      g.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0ea5e9';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.quadraticCurveTo(15, 2, 0, 15);
      ctx.quadraticCurveTo(-15, 2, 0, -16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.arc(-4, 2, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (it.type === 'heart') {
      ctx.fillStyle = '#f43f5e';
      ctx.strokeStyle = '#fff1f2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.bezierCurveTo(-18, -2, -16, -16, 0, -6);
      ctx.bezierCurveTo(16, -16, 18, -2, 0, 12);
      ctx.fill();
      ctx.stroke();
    } else if (it.type === 'essence') {
      // Gift Power-up flask
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
      g.addColorStop(0, 'rgba(192, 132, 252, 0.7)');
      g.addColorStop(1, 'rgba(192, 132, 252, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a855f7';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 3, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-5, -13, 10, 7);
    }
    ctx.restore();
  },
};
