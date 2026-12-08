export const TRAINER_ARCHETYPES = {
  player: {
    label: 'Entrenador',
    hatStyle: 'cap',
    hat: '#dc2626',
    hatTrim: '#f8fafc',
    hair: '#1e293b',
    skin: '#f3c6a5',
    shirt: '#2563eb',
    shirtAccent: '#facc15',
    pants: '#1e3a8a',
    shoes: '#0f172a',
    pack: '#92400e',
    eye: '#0f172a'
  },
  oak: {
    label: 'Profesor Oak',
    hatStyle: 'none',
    hair: '#cbd5e1',
    hairShade: '#94a3b8',
    skin: '#f3c6a5',
    shirt: '#f8fafc',
    shirtAccent: '#991b1b',
    tie: '#d97706',
    pants: '#475569',
    shoes: '#1e293b',
    coat: true,
    eye: '#0f172a'
  },
  rival: {
    label: 'Rival Azul',
    hatStyle: 'spiky',
    hair: '#92400e',
    hairShade: '#78350f',
    skin: '#f5cba7',
    shirt: '#0f766e',
    shirtAccent: '#c084fc',
    pants: '#1e293b',
    shoes: '#090d16',
    scarf: '#c084fc',
    eye: '#1e293b'
  },
  scout: {
    label: 'Explorador',
    hatStyle: 'safari',
    hat: '#15803d',
    hatTrim: '#fde047',
    hair: '#451a03',
    skin: '#f3c6a5',
    shirt: '#16a34a',
    shirtAccent: '#fde047',
    pants: '#78350f',
    shoes: '#1c1917',
    pack: '#a16207',
    eye: '#0f172a'
  },
  bug: {
    label: 'Cazabichos',
    hatStyle: 'straw',
    hat: '#ca8a04',
    hatTrim: '#fef08a',
    hair: '#1c1917',
    skin: '#e8b48e',
    shirt: '#65a30d',
    shirtAccent: '#fef08a',
    pants: '#3f6212',
    shoes: '#1c1917',
    eye: '#0f172a'
  },
  merchant: {
    label: 'Mercader Especial',
    hatStyle: 'merchant',
    hat: '#0f766e',
    hatTrim: '#facc15',
    hair: '#334155',
    skin: '#f3c6a5',
    shirt: '#1d4ed8',
    shirtAccent: '#facc15',
    apron: '#f8fafc',
    pants: '#1e293b',
    shoes: '#0f172a',
    eye: '#0f172a'
  },
  santa: {
    label: 'Guardián Invernal',
    hatStyle: 'santa',
    hat: '#dc2626',
    hatTrim: '#ffffff',
    hair: '#f8fafc',
    skin: '#fde2c8',
    shirt: '#b91c1c',
    shirtAccent: '#ffffff',
    beard: '#f8fafc',
    pants: '#7f1d1d',
    shoes: '#1c1917',
    eye: '#0f172a'
  },
  brock: {
    label: 'Líder Brock',
    hatStyle: 'spiky',
    hair: '#1c1917',
    hairShade: '#292524',
    skin: '#d6a57c',
    shirt: '#b45309',
    shirtAccent: '#15803d',
    pants: '#166534',
    shoes: '#292524',
    squint: true,
    eye: '#1c1917'
  },
  misty: {
    label: 'Líder Misty',
    hatStyle: 'ponytail',
    hair: '#ea580c',
    hairShade: '#c2410c',
    skin: '#fde2c8',
    shirt: '#facc15',
    shirtAccent: '#dc2626',
    pants: '#2563eb',
    shoes: '#dc2626',
    eye: '#0284c7'
  },
  giovanni: {
    label: 'Jefe Giovanni',
    hatStyle: 'slick',
    hair: '#1e293b',
    hairShade: '#0f172a',
    skin: '#f1c7a6',
    shirt: '#334155',
    shirtAccent: '#dc2626',
    tie: '#ef4444',
    pants: '#0f172a',
    shoes: '#020617',
    eye: '#0f172a'
  },
  champion: {
    label: 'Campeón de Kanto',
    hatStyle: 'spiky',
    hair: '#92400e',
    hairShade: '#78350f',
    skin: '#f5cba7',
    shirt: '#1d4ed8',
    shirtAccent: '#facc15',
    cape: '#b91c1c',
    pants: '#1e1b4b',
    shoes: '#0f172a',
    eye: '#0f172a'
  },
  tower: {
    label: 'Comandante Torre',
    hatStyle: 'visor',
    hat: '#4338ca',
    hatTrim: '#38bdf8',
    hair: '#0f172a',
    skin: '#f3c6a5',
    shirt: '#1e293b',
    shirtAccent: '#38bdf8',
    pants: '#0f172a',
    shoes: '#020617',
    eye: '#38bdf8'
  }
};

export function resolveTrainerArchetype(keyOrPalette) {
  if (typeof keyOrPalette === 'string' && TRAINER_ARCHETYPES[keyOrPalette]) {
    return TRAINER_ARCHETYPES[keyOrPalette];
  }
  if (keyOrPalette && typeof keyOrPalette === 'object') {
    return { ...TRAINER_ARCHETYPES.player, ...keyOrPalette };
  }
  return TRAINER_ARCHETYPES.player;
}

export function drawTrainerPixelFigure(ctx, cx, cy, opts = {}) {
  const {
    dir = 'S',
    moving = false,
    sprinting = false,
    timeMs = 0,
    archetype = 'player',
    palette = null,
    scale = 1,
    ballThrow = false
  } = opts;

  const pal = palette ? { ...resolveTrainerArchetype(archetype), ...palette } : resolveTrainerArchetype(archetype);
  const stride = moving ? Math.sin(timeMs * (sprinting ? 0.024 : 0.014)) : 0;
  const bob = moving ? Math.abs(stride) * 2.4 : (ballThrow ? -2 : 0);

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Ground shadow
  ctx.fillStyle = 'rgba(5, 10, 22, 0.38)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 3 * scale, 10 * scale, 4 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(Math.round(cx), Math.round(cy - bob * scale));
  if (scale !== 1) ctx.scale(scale, scale);

  const x = -12;
  const y = -30;

  // Flowing cape if champion
  if (pal.cape) {
    ctx.fillStyle = pal.cape;
    ctx.fillRect(x + 3, y + 13, 18, 13);
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(x + 4, y + 23, 16, 3);
  }

  // Legs + shoes
  const leftLegOff = Math.round(stride * 3);
  const rightLegOff = Math.round(-stride * 3);
  ctx.fillStyle = pal.pants;
  ctx.fillRect(x + 6, y + 22 + Math.max(0, leftLegOff), 5, 6);
  ctx.fillRect(x + 13, y + 22 + Math.max(0, rightLegOff), 5, 6);
  ctx.fillStyle = pal.shoes;
  ctx.fillRect(x + 6, y + 27 + Math.max(0, leftLegOff), 5, 3);
  ctx.fillRect(x + 13, y + 27 + Math.max(0, rightLegOff), 5, 3);

  // Backpack when facing North/sides
  if (pal.pack && (dir === 'N' || dir === 'NE' || dir === 'NW')) {
    ctx.fillStyle = pal.pack;
    ctx.fillRect(x + 5, y + 13, 14, 9);
    ctx.fillStyle = '#070b14';
    ctx.fillRect(x + 7, y + 15, 10, 1);
  }

  // Torso / Coat / Apron
  ctx.fillStyle = pal.shirt;
  ctx.fillRect(x + 5, y + 13, 14, 10);

  if (pal.coat) {
    ctx.fillStyle = pal.shirtAccent || '#991b1b';
    ctx.fillRect(x + 9, y + 13, 6, 9);
    ctx.fillStyle = pal.tie || '#d97706';
    ctx.fillRect(x + 11, y + 14, 2, 5);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x + 6, y + 14, 2, 3);
  } else if (pal.apron) {
    ctx.fillStyle = pal.apron;
    ctx.fillRect(x + 7, y + 15, 10, 8);
    ctx.fillStyle = pal.shirtAccent || '#facc15';
    ctx.fillRect(x + 10, y + 16, 4, 3);
  } else {
    ctx.fillStyle = pal.shirtAccent || '#facc15';
    ctx.fillRect(x + 10, y + 14, 4, 8);
  }

  if (pal.tie && !pal.coat) {
    ctx.fillStyle = pal.tie;
    ctx.fillRect(x + 11, y + 14, 2, 7);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(x + 6, y + 15, 2, 2);
  }

  if (pal.scarf) {
    ctx.fillStyle = pal.scarf;
    ctx.fillRect(x + 6, y + 12, 12, 3);
    ctx.fillRect(x + 15, y + 14, 3, 5);
  }

  // Arms
  const leftArmOff = ballThrow ? -5 : Math.round(-stride * 2);
  const rightArmOff = Math.round(stride * 2);
  ctx.fillStyle = pal.shirt;
  ctx.fillRect(x + 2, y + 13 + leftArmOff, 3, 7);
  ctx.fillRect(x + 19, y + 13 + rightArmOff, 3, 7);
  ctx.fillStyle = pal.skin;
  ctx.fillRect(x + 2, y + 20 + leftArmOff, 3, 2);
  ctx.fillRect(x + 19, y + 20 + rightArmOff, 3, 2);

  if (ballThrow) {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(x + 1, y + 6, 4, 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x + 1, y + 8, 4, 2);
  }

  // Head
  ctx.fillStyle = pal.skin;
  ctx.fillRect(x + 6, y + 5, 12, 8);

  if (dir === 'N') {
    ctx.fillStyle = pal.hair;
    ctx.fillRect(x + 6, y + 5, 12, 8);
  } else {
    ctx.fillStyle = pal.hair;
    ctx.fillRect(x + 6, y + 5, 12, 2);

    // Ponytail side hair
    if (pal.hatStyle === 'ponytail') {
      ctx.fillStyle = pal.hairShade || pal.hair;
      ctx.fillRect(x + 18, y + 5, 3, 6);
    }

    // Beard for winter NPC
    if (pal.beard && (dir === 'S' || dir === 'SW' || dir === 'SE')) {
      ctx.fillStyle = pal.beard;
      ctx.fillRect(x + 7, y + 11, 10, 3);
      ctx.fillRect(x + 9, y + 13, 6, 2);
    }

    // Eyes
    ctx.fillStyle = pal.eye || '#0f172a';
    const eyeH = pal.squint ? 1 : 3;
    const eyeW = pal.squint ? 3 : 2;
    if (dir === 'W' || dir === 'NW' || dir === 'SW') {
      ctx.fillRect(x + 7, y + 9, eyeW, eyeH);
    } else if (dir === 'E' || dir === 'NE' || dir === 'SE') {
      ctx.fillRect(x + 15 - (eyeW - 2), y + 9, eyeW, eyeH);
    } else {
      ctx.fillRect(x + 8, y + 9, eyeW, eyeH);
      ctx.fillRect(x + 14 - (eyeW - 2), y + 9, eyeW, eyeH);
    }
  }

  // Headwear / Hair silhouette
  if (pal.hatStyle === 'cap' || pal.hatStyle === 'merchant' || pal.hatStyle === 'visor') {
    ctx.fillStyle = pal.hat;
    ctx.fillRect(x + 5, y + 1, 14, 5);
    ctx.fillStyle = pal.hatTrim || '#f8fafc';
    ctx.fillRect(x + 9, y + 2, 6, 2);
    if (dir !== 'N') {
      ctx.fillStyle = pal.hat;
      const visorX = (dir === 'W' || dir === 'SW') ? x + 3 : ((dir === 'E' || dir === 'SE') ? x + 13 : x + 6);
      const visorW = (dir === 'W' || dir === 'E' || dir === 'SW' || dir === 'SE') ? 8 : 12;
      ctx.fillRect(visorX, y + 5, visorW, 2);
    }
  } else if (pal.hatStyle === 'safari' || pal.hatStyle === 'straw') {
    ctx.fillStyle = pal.hat;
    ctx.fillRect(x + 5, y + 2, 14, 4);
    ctx.fillRect(x + 3, y + 5, 18, 2);
    ctx.fillStyle = pal.hatTrim || '#fde047';
    ctx.fillRect(x + 5, y + 4, 14, 1);
  } else if (pal.hatStyle === 'santa') {
    ctx.fillStyle = pal.hat;
    ctx.fillRect(x + 5, y + 1, 14, 4);
    ctx.fillRect(x + 17, y + 2, 3, 3);
    ctx.fillStyle = pal.hatTrim || '#ffffff';
    ctx.fillRect(x + 5, y + 4, 14, 2);
    ctx.fillRect(x + 18, y + 4, 3, 3);
  } else if (pal.hatStyle === 'spiky') {
    ctx.fillStyle = pal.hair;
    ctx.fillRect(x + 5, y + 2, 14, 4);
    ctx.fillRect(x + 7, y + 0, 3, 2);
    ctx.fillRect(x + 13, y + 0, 3, 2);
    ctx.fillRect(x + 4, y + 3, 2, 3);
    ctx.fillRect(x + 18, y + 3, 2, 3);
  } else {
    // Neat hair (oak, giovanni, misty)
    ctx.fillStyle = pal.hair;
    ctx.fillRect(x + 6, y + 2, 12, 4);
    ctx.fillStyle = pal.hairShade || pal.hair;
    ctx.fillRect(x + 5, y + 3, 14, 2);
  }

  ctx.restore();
}

export function getTrainerPortraitSVG(archetype = 'oak') {
  const key = TRAINER_ARCHETYPES[archetype] ? archetype : 'oak';
  const pal = TRAINER_ARCHETYPES[key];
  const bgMap = {
    oak: '#172554',
    brock: '#292524',
    misty: '#0c4a6e',
    giovanni: '#3b0764',
    champion: '#1e1b4b',
    rival: '#134e4a',
    merchant: '#0f2f24',
    santa: '#7f1d1d',
    scout: '#14532d',
    bug: '#365314',
    tower: '#1e1b4b',
    player: '#1e3a8a'
  };
  const bg = bgMap[key] || '#172554';

  const headwear = (pal.hatStyle === 'cap' || pal.hatStyle === 'merchant' || pal.hatStyle === 'visor')
    ? `<rect x="9" y="2" width="14" height="5" fill="${pal.hat}"/><rect x="13" y="3" width="6" height="2" fill="${pal.hatTrim || '#f8fafc'}"/><rect x="10" y="6" width="12" height="2" fill="${pal.hat}"/>`
    : (pal.hatStyle === 'safari' || pal.hatStyle === 'straw')
      ? `<rect x="9" y="3" width="14" height="4" fill="${pal.hat}"/><rect x="6" y="6" width="20" height="2" fill="${pal.hat}"/><rect x="9" y="5" width="14" height="1" fill="${pal.hatTrim || '#fde047'}"/>`
      : pal.hatStyle === 'santa'
        ? `<rect x="9" y="2" width="14" height="4" fill="#dc2626"/><rect x="21" y="4" width="3" height="3" fill="#ffffff"/><rect x="9" y="5" width="14" height="2" fill="#ffffff"/>`
        : pal.hatStyle === 'spiky'
          ? `<rect x="10" y="3" width="12" height="5" fill="${pal.hair}"/><rect x="11" y="1" width="3" height="2" fill="${pal.hair}"/><rect x="17" y="1" width="3" height="2" fill="${pal.hair}"/>`
          : `<rect x="10" y="3" width="12" height="5" fill="${pal.hair}"/><rect x="9" y="5" width="14" height="3" fill="${pal.hairShade || pal.hair}"/>`;

  const eyes = pal.squint
    ? `<rect x="12" y="11" width="3" height="1" fill="${pal.eye}"/><rect x="17" y="11" width="3" height="1" fill="${pal.eye}"/>`
    : `<rect x="12" y="10" width="2" height="2" fill="${pal.eye}"/><rect x="18" y="10" width="2" height="2" fill="${pal.eye}"/>`;

  const torsoExtra = pal.coat
    ? `<rect x="13" y="15" width="6" height="14" fill="${pal.shirtAccent}"/><rect x="14" y="15" width="4" height="5" fill="${pal.tie || '#d97706'}"/>`
    : pal.apron
      ? `<rect x="10" y="17" width="12" height="12" fill="${pal.apron}"/><rect x="13" y="18" width="6" height="4" fill="${pal.shirtAccent}"/>`
      : pal.tie
        ? `<rect x="14" y="15" width="4" height="14" fill="${pal.tie}"/><rect x="10" y="19" width="3" height="3" fill="#ef4444"/>`
        : pal.scarf
          ? `<rect x="10" y="15" width="12" height="3" fill="${pal.scarf}"/><rect x="19" y="17" width="3" height="6" fill="${pal.scarf}"/>`
          : `<rect x="12" y="15" width="8" height="14" fill="${pal.shirtAccent || '#facc15'}"/>`;

  const beard = pal.beard ? `<rect x="11" y="13" width="10" height="3" fill="${pal.beard}"/>` : `<rect x="14" y="13" width="4" height="1" fill="#8c5442"/>`;
  const ponytail = pal.hatStyle === 'ponytail' ? `<rect x="21" y="6" width="4" height="5" fill="${pal.hair}"/>` : '';

  return `<svg viewBox="0 0 32 32" aria-label="${pal.label}">
    <rect width="32" height="32" fill="${bg}"/>
    ${pal.cape ? `<rect x="6" y="15" width="20" height="15" fill="${pal.cape}"/>` : ''}
    ${ponytail}
    <rect x="11" y="7" width="10" height="8" fill="${pal.skin}"/>
    ${headwear}
    ${eyes}
    ${beard}
    <rect x="9" y="15" width="14" height="14" fill="${pal.shirt}"/>
    ${torsoExtra}
  </svg>`;
}
