import { type MoveFrame, TAU, clamp, glow, line, shard, spark } from './move-effects-core'

export const statusGroups = {
  statusDance: 'dragondance quiverdance victorydance dragoncheer coil clangoroussoul featherdance lunardance raindance teeterdance',
  statusSwords: 'swordsdance honeclaws',
  statusHeal: 'recover roost aquaring aromatherapy slackoff synthesis moonlight shoreup floralhealing healbell healingwish healpulse ingrain junglehealing lifedew lunarblessing milkdrink morningsun purify rest revivalblessing softboiled swallow wish',
  statusMind: 'calmmind amnesia nastyplot cosmicpower sleeptalk focusenergy hypnosis instruct laserfocus metronome mindreader psychup roleplay takeheart yawn',
  statusStones: 'stealthrock spikes toxicspikes',
  statusCharm: 'attract captivate charm babydolleyes lovelykiss playnice sweetkiss tickle',
  statusPower: 'bellydrum bulkup charge coaching acupressure growth decorate gearup helpinghand howl noretreat stockpile swagger workup',
  statusShell: 'shellsmash autotomize filletaway shedtail',
  statusWeb: 'stringshot stickyweb leechseed octolock silktrap toxicthread',
  statusSpeed: 'batonpass agility allyswitch afteryou doubleteam teleport minimize quash rockpolish tailwhip tailwind tidyup',
  statusSound: 'confide encore growl supersonic metalsound nobleroar partingshot perishsong roar screech sing taunt torment',
  statusBind: 'curse destinybond disable block darkvoid fairylock forestscurse gravity grudge imprison memento spite',
  statusShock: 'thunderwave eerieimpulse electrify magneticflux',
  statusBubbles: 'toxic acidarmor gastroacid poisongas',
  statusGift: 'bestow assist celebrate happyhour flatter followme spicyextract stuffcheeks switcheroo teatime trick',
  statusShield: 'auroraveil barrier safeguard endure protect defensecurl craftyshield banefulbunker withdraw lightscreen reflect burningbulwark harden irondefense defendorder flowershield kingsshield magiccoat obstruct quickguard shelter spikyshield substitute wideguard',
  statusMist: 'aromaticmist camouflage transform copycat sketch doodle defog chillyreception conversion conversion2 entrainment haze mimic mirrormove mist reflecttype simplebeam smokescreen sweetscent whirlwind',
  statusWisp: 'confuseray willowisp psychoshift tailglow trickortreat',
  statusField: 'electricterrain grassyterrain magnetrise geomancy magicroom mistyterrain naturepower psychicterrain rototiller sandstorm snowscape sunnyday trickroom wonderroom',
  statusEye: 'meanlook odorsleuth detect foresight glare kinesis leer lockon scaryface',
  statusPowder: 'spore cottonspore cottonguard poisonpowder ragepowder stunspore hail magicpowder sandattack sleeppowder worryseed',
  statusDrops: 'splash faketears painsplit soak strengthsap tarshot tearfullook venomdrench watersport',
  statusGear: 'shiftgear recycle courtchange guardsplit guardswap heartswap powersplit powerswap powertrick skillswap speedswap topsyturvy',
}

const accents: Record<string, string> = {
  statusHeal: '#44efae', statusCharm: '#fb438d', statusPower: '#ff783a', statusSwords: '#50caff',
  statusDrops: '#38caff', statusGift: '#ffb72e', statusBind: '#bb3867', statusSpeed: '#49ddff',
  statusGear: '#78e0af', statusSound: '#ff9a57', statusWeb: '#a7d4ff',
  statusBuff: '#6ef2a8', statusDebuff: '#c07bff',
  protect: '#16e3c6', safeguard: '#76fca0', moonlight: '#c2adff', synthesis: '#dbf558',
  aquaring: '#31c8ff', shoreup: '#ffb655', growth: '#93eb38', nastyplot: '#bf5aff',
  sleeptalk: '#a589ff', stunspore: '#ffd74d', ragepowder: '#ff4a30', spore: '#ffc179',
  cottonguard: '#fceaff', cottonspore: '#fceaff', charge: '#ffdc38', block: '#ff5142',
}

export function drawStatus(f: MoveFrame, hostile: boolean) {
  const { ctx, id, kind, t, p, age, rand, light, dark } = f
  const color = accents[id] ?? accents[kind] ?? f.color
  const build = hostile ? clamp((p - 0.73) / 0.27) : p
  if (!build) return
  const rise = Math.max(0, age)
  const flash = age < 0 ? 0 : Math.exp(-age * 9)
  const { sin, cos, PI } = Math
  ctx.save()
  ctx.globalAlpha *= build
  ctx.lineJoin = ctx.lineCap = 'round'
  const scale = 0.7 + 0.3 * build + flash * 0.09
  ctx.scale(scale, scale)
  glow(ctx, 0, 3, 77, color, 0.23 + 0.4 * flash)
  if (kind === 'statusHeal') {
    const gather = clamp((p + rise * 1.85 - .35) / 1.3)
    for (let i = 0; i < 9; i++) {
      const angle = i * TAU / 9 + gather * 2.7
      const r = (1 - gather) * 85
      const x = cos(angle) * r, y = sin(angle) * r * .88
      glow(ctx, x, y, 13, '#5ef5ad', 1 - gather)
      spark(ctx, x, y, 6 * (1 - gather), '#e0fff1')
    }
  } else if (age >= 0 && (kind === 'statusPower' || hostile && kind !== 'statusDebuff' && f.statDrop)) {
    const direction = hostile ? 1 : -1
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      const u = clamp(age * 2.2 - i * .12)
      const x = side * 48 * f.targetScale, y = direction * (u * 110 - 48)
      line(ctx, x, y - direction * 24, x, y, 4, color, sin(u * PI))
      for (const d of [-1, 1]) line(ctx, x + d * 8, y - direction * 7, x, y + direction * 2, 3, light, sin(u * PI))
    }
  }

  function rim(width: number, alpha = 1) {
    const a = ctx.globalAlpha
    ctx.strokeStyle = dark
    ctx.lineWidth = width + 2
    ctx.globalAlpha = a * alpha * 0.42
    ctx.stroke()
    ctx.globalAlpha = a * alpha
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
    ctx.strokeStyle = '#fffaff'
    ctx.lineWidth = width * 0.33
    ctx.stroke()
    ctx.globalAlpha = a
  }
  function arc(x: number, y: number, r: number, h: number, start = 0, sweep = TAU, width = 3, alpha = 1) {
    ctx.beginPath()
    ctx.ellipse(x, y, r, h, 0, start, start + sweep)
    rim(width, alpha)
  }

  if (kind === 'statusDance' || kind === 'statusMist' || kind === 'statusField') {
    const ground = kind === 'statusField'
    const mist = kind === 'statusMist'
    for (let i = 0; i < 5; i++) {
      const u = (t * (ground ? 1.5 : 0.86) + i / 5) % 1
      const a = i * 2.4 + t * 9
      const r = ground ? u * 100 + 12 : 52 + 11 * sin(u * PI) + (mist ? 60 * rise : 0)
      const y = ground ? 46 - u * 12 : 58 - 126 * u
      const opacity = sin(u * PI)
      if (mist) glow(ctx, cos(a) * r, y, 40, color, opacity * 0.62)
      arc(0, y, r, r * 0.27, a - 2.8, 2.8, mist ? 2 : 5, opacity)
      spark(ctx, cos(a) * r, y + sin(a) * r * 0.27, 9 * opacity, light)
    }
  } else if (kind === 'statusSwords') {
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(side * (50 - 25 * p), 22 - 33 * p - 20 * rise)
      ctx.rotate(side * (0.48 - 1.2 * p))
      line(ctx, 0, 28, 0, 51, 6, '#562453')
      shard(ctx, 0, -10, -PI / 2, 88, 14, color, '#fffaff')
      shard(ctx, 0, 29, 0, 34, 7, '#ed8720', '#ffffad')
      spark(ctx, 0, -53, 7 + flash * 10, light)
      ctx.restore()
    }
    spark(ctx, 0, -39 - 20 * rise, flash * 27, '#fff6a5')
  } else if (kind === 'statusShield' || kind === 'statusWeb' || kind === 'statusGear') {
    const web = kind === 'statusWeb'
    const gear = kind === 'statusGear'
    const n = gear ? 12 : web ? 9 : id === 'reflect' || id === 'lightscreen' ? 4 : 6
    ctx.rotate(gear ? t * 4 : PI / n)
    for (let j = 1; j <= (web ? 4 : 1); j++) {
      const r = web ? j * 16 : gear ? 47 : 64
      ctx.beginPath()
      for (let i = 0; i < n; i++) ctx.lineTo(cos(TAU * i / n) * r, sin(TAU * i / n) * r)
      ctx.closePath()
      if (!web && !gear) {
        const sheen = ctx.createLinearGradient(-45, -60, 45, 60)
        sheen.addColorStop(0, color + '84')
        sheen.addColorStop(0.14 + (t * 0.58) % 0.7, '#ffffff65')
        sheen.addColorStop(1, color + '17')
        ctx.fillStyle = sheen
        ctx.fill()
      }
      rim(web ? 2 : 5, 0.88)
    }
    for (let i = 0; i < n; i++) {
      ctx.rotate(TAU / n)
      if (web) line(ctx, 0, 0, 66, 0, 2, '#fffdfc', 0.8)
      else if (gear) shard(ctx, 52, 0, 0, 22, 16, color, light)
      else spark(ctx, 64, 0, 6 + flash * 9, light)
    }
  } else if (kind === 'statusEye') {
    ctx.translate(0, -44)
    ctx.scale(1, 0.1 + 0.9 * build)
    ctx.beginPath()
    ctx.moveTo(-42, 0)
    ctx.quadraticCurveTo(0, -38, 42, 0)
    ctx.quadraticCurveTo(0, 38, -42, 0)
    ctx.fillStyle = '#241339df'
    ctx.fill()
    rim(4)
    glow(ctx, 0, 0, 18, color)
    shard(ctx, 0, 0, PI / 2, 24, 9, color, light)
  } else if (kind === 'statusBind') {
    for (const d of [-1, 1]) {
      ctx.save()
      ctx.rotate(d * (0.42 + 0.1 * sin(t * 2.6)))
      for (let i = 0; i < 4; i++) {
        ctx.beginPath()
        ctx.ellipse(0, -48 + i * 30, 15, 8, 0, 0, TAU)
        rim(4, 0.92)
      }
      ctx.restore()
    }
    arc(0, 0, 52, 52, 0, TAU, 3, 0.72)
    spark(ctx, 0, 0, 8 + flash * 10, light)
  } else if (kind === 'statusBuff') {
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.92 + i / 4) % 1
      const y = 46 - 108 * u
      const w = 26 + 10 * sin(u * PI)
      line(ctx, -w, y + 15, 0, y, 5, color, sin(u * PI))
      line(ctx, w, y + 15, 0, y, 5, color, sin(u * PI))
      spark(ctx, 0, y - 4, 7 * sin(u * PI), light)
    }
    arc(0, 36, 46, 14, 0, TAU, 3, 0.5)
  } else if (kind === 'statusDebuff') {
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.92 + i / 4) % 1
      const y = -60 + 104 * u
      const w = 24 + 8 * sin(u * PI)
      line(ctx, -w, y, 0, y + 16, 5, color, sin(u * PI))
      line(ctx, w, y, 0, y + 16, 5, color, sin(u * PI))
      spark(ctx, 0, y + 21, 6 * sin(u * PI), light)
    }
    arc(0, 42, 44, 13, 0, TAU, 3, 0.45)
  } else if (kind === 'statusShock') {
    for (let i = 0; i < 5; i++) {
      ctx.rotate(TAU / 5)
      ctx.beginPath()
      for (let j = 0; j < 8; j++) ctx.lineTo(j * 11 - 39, -30 - rand(i * 8 + j + Math.floor(t * 16) * 40) * 25)
      rim(4)
    }
  } else if (kind === 'statusSound' || kind === 'statusMind') {
    for (let i = 0; i < 4; i++) {
      const u = (t * 1.28 + i / 4) % 1
      if (kind === 'statusSound') {
        arc(0, 0, u * 80 + 9, u * 67 + 4, -1.1, 2.2, 4, sin(u * PI))
        arc(0, 0, u * 80 + 9, u * 67 + 4, PI - 1.1, 2.2, 4, sin(u * PI))
      } else {
        arc(0, -43 - 19 * u, 32 + u * 22, 10 + 5 * u, 0, TAU, 2, sin(u * PI))
        spark(ctx, cos(TAU * u) * 45, -53 + 14 * sin(TAU * u), 8, light)
      }
    }
  } else {
    const burst = kind === 'statusShell' || kind === 'statusGift'
    const count = kind === 'statusWisp' ? 4 : kind === 'statusStones' ? 7 : kind === 'statusPowder' ? 38 : 15
    for (let i = 0; i < count; i++) {
      const u = (rand(i) + t * 0.81) % 1
      const a = TAU * i / count + t * (kind === 'statusWisp' ? 6 : 1.6)
      const r = burst ? 40 + 78 * rise : 30 + rand(i + 49) * 39
      const x = cos(a) * r
      const y = burst ? sin(a) * r + rise * rise * 58 : 57 - 131 * u
      const s = 4 + rand(i + 95) * 7
      ctx.save()
      ctx.globalAlpha *= burst || count < 10 ? 1 : sin(PI * u)
      if (kind === 'statusCharm') {
        ctx.translate(x, y)
        ctx.scale(s / 10, s / 10)
        ctx.beginPath()
        ctx.moveTo(0, 9)
        ctx.bezierCurveTo(-21, -5, -6, -14, 0, -5)
        ctx.bezierCurveTo(6, -14, 21, -5, 0, 9)
        ctx.fillStyle = color
        ctx.fill()
        rim(1.5)
      } else if (kind === 'statusHeal') {
        glow(ctx, x, y, s * 2, color)
        line(ctx, x - s, y, x + s, y, 3, '#efffff')
        line(ctx, x, y - s, x, y + s, 3, '#efffff')
      } else if (kind === 'statusPower') {
        for (const d of [-1, 1]) line(ctx, x, y - s, x + d * s, y, 4, color)
        line(ctx, x, y - s, x, y + s * 1.6, 3, light)
      } else if (kind === 'statusStones') {
        shard(ctx, 60 * cos(a), 32 + 18 * sin(a) - rise * 16, a, s * 2.9, s * 1.8, dark, light)
      } else if (kind === 'statusWisp') {
        const h = sin(a) * 37 - rise * 40
        glow(ctx, x, h, 25, color)
        shard(ctx, x, h - 6, -1.4 + sin(a) * 0.35, 30, 13, color, light)
        spark(ctx, x, h, 8, '#ffffff')
      } else if (kind === 'statusDrops' || kind === 'statusBubbles' || kind === 'statusPowder') {
        const h = id === 'faketears' ? -y : y
        glow(ctx, x, h, s * 2, color, 0.84)
        if (kind === 'statusBubbles') arc(x, h, s, s, 0, TAU, 1.6)
        else if (kind === 'statusDrops') shard(ctx, x, h, PI / 2, s * 2, s, color, light)
        spark(ctx, x - s / 3, h - s / 3, 3, light)
      } else {
        shard(ctx, x, y, t * 6 + a, s * 2, s, kind === 'statusGift' ? ['#ffcc24', '#fc4580', '#3cd9ce'][i % 3] : color, light)
      }
      ctx.restore()
    }
  }
  ctx.restore()
}
