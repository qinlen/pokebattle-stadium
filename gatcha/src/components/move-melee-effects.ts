import { clamp, glow, line, shard, spark, TAU, type MoveFrame } from './move-effects-core'

export const meleeGroups = {
  claw: 'dragonclaw crushclaw shadowclaw scratch direclaw metalclaw furyswipes',
  cleave: 'glaiverush aerialace chipaway cut falseswipe brickbreak sacredsword behemothblade bitterblade aquacutter throatchop nightslash mightycleave leafblade psychocut psyblade ceaselessedge furycutter guillotine kowtowcleave razorshell slash solarblade stoneaxe',
  crosscut: 'xscissor crosspoison vcreate crosschop dualchop',
  jaw: 'bugbite leechlife fishiousrend bite crunch poisonfang icefang psychicfangs clamp firefang hyperfang jawlock snaptrap superfang thunderfang visegrip',
  fist: 'lastresort holdback strength focuspunch drainpunch superpower poweruppunch meteormash bulletpunch firepunch assurance suckerpunch icepunch spiritbreak counter dizzypunch dynamicpunch forcepalm jetpunch machpunch megapunch pound ragefist rocksmash shadowpunch thunderpunch wakeupslap wickedblow',
  flurry: 'outrage thrash doublehit closecombat skittersmack plasmafists doubleshock playrough armthrust beatup cometpunch doubleironbash doubleslap fakeout flail hyperspacefury populationbomb surgingstrikes',
  kick: 'megakick jumpkick axekick highjumpkick lowsweep blazekick doublekick lowkick thunderouskick triplekick tropkick',
  smash: 'hammerarm gigatonhammer crabhammer boneclub icehammer woodhammer bonerush dragonhammer drumbeating ivycudgel shadowbone',
  lash: 'breakingswipe dragontail irontail firelash aquatail brutalswing lashout knockoff powerwhip bind crushgrip lick poisontail slam tailslap vinewhip wrap',
  roll: 'rapidspin circlethrow steamroller steelroller spinout darkestlariat aurawheel icespinner flamewheel flipturn geargrind gyroball mortalspin rollout',
  skewer: 'drillpeck beakblast megahorn smartstrike poisonjab boltbeak drillrun branchpoke fellstinger hornattack horndrill hornleech hyperdrill meteorassault peck poisonsting',
  swoop: 'dragonascent dualwingbeat acrobatics bravebird uturn fly pluck skyattack steelwing wingattack',
  pounce: 'bodyslam bodypress pounce supercellslam bounce flyingpress heatcrash heavyslam seismictoss stomp stormthrow submission vitalthrow',
  rush: 'facade tackle doubleedge return takedown headbutt headcharge lunge firstimpression ironhead behemothbash foulplay highhorsepower headlongrush headsmash accelerock zenheadbutt aquastep bide comeuppance endeavor falsesurrender feint feintattack multiattack nuzzle payback powertrip pursuit rage ragingbull retaliate revenge reversal skullbash psyshieldbash',
  blitz: 'dragonrush sunsteelstrike flareblitz temperflare aquajet liquidation wildcharge volttackle spark fusionbolt grassyglide collisioncourse dive extremespeed flamecharge gigaimpact quickattack ragingfury tripledive zingzap',
  snatch: 'covet thief anchorshot bonemerang spectralthief',
  haunt: 'poltergeist lastrespects astonish phantomforce shadowforce shadowsneak',
}

function crescent(f: MoveFrame, x: number, y: number, angle: number, radius: number, width: number) {
  const { ctx, light, color, dark } = f
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(radius, width)
  const edge = ctx.createLinearGradient(0, -0.5, 0, 1.4)
  edge.addColorStop(0, dark + '00')
  edge.addColorStop(0.42, color)
  edge.addColorStop(0.57, light)
  edge.addColorStop(0.68, '#ffffff')
  edge.addColorStop(1, color + '00')
  ctx.fillStyle = edge
  ctx.beginPath()
  ctx.moveTo(-1, -0.95)
  ctx.quadraticCurveTo(0, 3.6, 1, -0.95)
  ctx.quadraticCurveTo(0, 0.4, -1, -0.95)
  ctx.fill()
  ctx.restore()
}

export function drawMelee(f: MoveFrame) {
  const { ctx, kind, id, p, age, distance, light, color, dark, rand } = f
  const hit = age >= 0
  const progress = clamp((p - 0.17) / 0.83) ** 1.45
  const x = progress * distance
  const arc = Math.sin(progress * Math.PI)
  const side = Math.cos(f.angle) < 0 ? -1 : 1
  const height = kind === 'pounce' ? 76 : kind === 'swoop' ? 58 : id === 'lowsweep' ? -24 : kind === 'kick' || kind === 'smash' ? 39 : 0
  const y = -side * height * arc
  const fall = Math.max(0, age)
  const fade = clamp(1 - fall * 2.4)
  const travel = hit ? clamp(1 - age * 6) : clamp(progress * 9)
  ctx.save()

  if (travel > 0) {
    ctx.save()
    ctx.globalAlpha *= travel
    const trails = kind === 'blitz' ? 20 : kind === 'claw' ? 3 : 8
    for (let i = 0; i < trails; i++) {
      const start = Math.max(0, progress - (0.1 + rand(i) * 0.44) * travel)
      const offset = kind === 'claw' ? (i - 1) * 12 : (rand(i + 24) - 0.5) * 46
      const tip = x - Math.min(x, rand(i + 48) * 15)
      const tail = start * distance
      const ty = -side * height * Math.sin(start * Math.PI) + offset * 1.3
      const width = kind === 'blitz' ? 9 : 3
      const streak = ctx.createLinearGradient(tail, ty, tip, y + offset)
      streak.addColorStop(0, dark + '00')
      streak.addColorStop(0.72, color + 'ac')
      streak.addColorStop(1, light)
      ctx.fillStyle = streak
      ctx.beginPath()
      ctx.moveTo(tail, ty)
      ctx.quadraticCurveTo((tip + tail) / 2, (ty + y + offset) / 2 + rand(i) * 7 - width, tip, y + offset)
      ctx.lineTo(tip, y + offset + width)
      ctx.fill()
    }
    glow(ctx, x, y, kind === 'blitz' ? 49 : 28, color)
    ctx.restore()
  }

  ctx.translate(x, y)
  ctx.globalAlpha *= fade * clamp(p * 5)
  const turn = (progress + fall) * TAU
  if (kind === 'roll') {
    for (let i = 0; i < 3; i++) {
      const a = turn * 2 + i * TAU / 3
      const r = 22 + fall * 80
      crescent(f, -Math.sin(a) * r, Math.cos(a) * r, a, r * 1.18, 10)
    }
  } else if (kind === 'swoop') {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const a = s * (0.43 + i * 0.2 + Math.sin(turn * 2) * 0.26)
        shard(ctx, -Math.cos(a) * 27, -Math.sin(a) * 31, a, 66 - 6 * i, 10, color, light)
      }
    }
  } else if (kind === 'skewer') {
    shard(ctx, -14, 0, 0, 76, 20, dark, light)
    for (let i = 0; i < 5; i++) {
      const a = turn * 3 + i * 0.9
      crescent(f, -39 + i * 12, Math.cos(a) * 5, 1.12, 24 - i * 3, 5)
    }
  } else if (kind === 'lash' || kind === 'snatch') {
    const reach = Math.max(0, x - distance * fall * 3)
    ctx.translate(reach - x, 0)
    const h = (n: number) => Math.sin(n * 0.42 - turn) * Math.sin(n * Math.PI / 18) * 32
    const length = reach / 18
    for (let i = 1; i <= 18; i++) {
      const w = id === 'anchorshot' ? 4 : 2 + 10 * (1 - i / 18)
      line(ctx, -i * length, h(i), (1 - i) * length, h(i - 1), w, color)
      line(ctx, -i * length, h(i) - 2, (1 - i) * length, h(i - 1) - 2, w * 0.3, light)
    }
    if (id === 'anchorshot') {
      line(ctx, -24, 0, 18, 0, 7, light)
      crescent(f, 8, 0, -Math.PI / 2, 26, 10)
    } else if (id === 'bonemerang') {
      ctx.rotate(turn * 3)
      line(ctx, -21, 0, 21, 0, 8, light)
      for (const s of [-1, 1]) line(ctx, s * 21, -5, s * 21, 5, 10, light)
    }
  } else if (kind === 'haunt') {
    for (let i = 0; i < 5; i++) {
      const a = i * TAU / 5 + turn
      const r = 20 + arc * 27 + fall * 90
      const u = Math.cos(a) * r, v = Math.sin(a) * r
      glow(ctx, u, v, 23, dark)
      crescent(f, u, v, a, 12, 7)
      spark(ctx, u, v, 4, light)
    }
  } else if (kind === 'jaw') {
    const gap = 9 + (1 - progress ** 4) * 35 + fall * 50
    for (const s of [-1, 1]) {
      crescent(f, 0, gap * s, s > 0 ? 0 : Math.PI, 45, 10)
      for (let i = -2; i <= 2; i++) {
        const u = i * 16 + s * 4, v = (gap - i * i * 2) * s
        shard(ctx, u, v, Math.PI / 2 + i * s * 0.14, Math.abs(i) === 1 ? 42 : 26, 13, color, light)
      }
    }
  } else if (kind === 'smash') {
    ctx.rotate((progress - 1) * 2 * side)
    line(ctx, -58, 0, 0, 0, 8, dark)
    line(ctx, -58, -2, 0, -2, 3, light)
    for (let i = -1; i <= 1; i++) shard(ctx, i * 9, 0, Math.PI / 2, 57 - Math.abs(i) * 10, 22, color, light)
  } else if (kind === 'kick') {
    const sign = id === 'lowsweep' ? -side : side
    crescent(f, -22, 0, sign * (progress - 1.55 + fall * 4), 60, 17)
    shard(ctx, -5, 0, 0, 38, 14, color, light)
  } else if (id === 'outrage') {
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + turn * 1.6
      const r = 14 + 12 * arc + 112 * fall
      const u = Math.cos(a) * r, v = Math.sin(a) * r
      glow(ctx, u, v, 28, i % 2 ? '#ff254c' : dark, 0.8)
      crescent(f, u, v, a - Math.PI / 2, 28 + 40 * fall, 8)
      shard(ctx, u, v, a + 1.12, 36, 7, '#ff245f', light)
    }
  } else if (kind === 'fist' || kind === 'flurry') {
    const count = kind === 'fist' ? 1 : id === 'doublehit' || id === 'plasmafists' || id === 'doubleshock' ? 2 : 5
    for (let i = 0; i < count; i++) {
      const a = fall - i * 0.064
      if (a < 0 || a > 0.21) continue
      ctx.save()
      if (i) ctx.translate((rand(i) - 0.5) * 55, (rand(i + 7) - 0.5) * 60)
      ctx.rotate(i ? i * 2.4 : 0)
      ctx.globalAlpha *= 1 - a / 0.21
      glow(ctx, 0, 0, 42, color)
      for (let j = 0; j < 4; j++) {
        const u = -Math.abs(j - 1) * 4
        line(ctx, u - 24, j * 10 - 15, u, j * 10 - 15, 11, dark)
        line(ctx, u - 19, j * 10 - 16, u, j * 10 - 16, 8, light)
      }
      line(ctx, -19, 18, -11, 2, 11, color)
      spark(ctx, 7, 0, 20, light)
      ctx.restore()
    }
  } else if (!hit) {
    crescent(f, -4, 0, -Math.PI / 2, 16 + progress * 17, 7 + progress * 7)
  }

  if (hit) {
    const count = kind === 'claw' ? 3 : kind === 'crosscut' || kind === 'swoop' || id === 'outrage' ? 2 : 1
    const cut = count > 1 || kind === 'cleave' || kind === 'lash'
    for (let i = 0; i < count; i++) {
      const u = clamp((age - i * 0.04) / 0.32)
      if (u === 0 || u === 1) continue
      const a = cut ? (i && count === 2 ? 0.8 : -0.8) : -Math.PI / 2
      ctx.save()
      if (id === 'vcreate') {
        ctx.rotate(-f.angle)
        ctx.translate(i ? -26 : 26, 0)
      }
      ctx.rotate(a)
      if (id === 'scratch' || id === 'dragonclaw') {
        const dragon = id === 'dragonclaw'
        ctx.scale(f.targetScale, f.targetScale)
        if (dragon) ctx.rotate((i - 1) * .34 + (u - .5) * .78)
        ctx.translate(0, (i - 1) * (dragon ? 21 : 13))
        ctx.globalAlpha *= 1 - u
        if (dragon) {
          crescent(f, 0, -12, 0, 61 + 47 * Math.sqrt(u), 22 * (1 - u))
          crescent(f, 0, -9, 0, 58 + 40 * Math.sqrt(u), 6 * (1 - u))
        } else {
          const edge = Math.min(1, u * 3) * 86 - 43
          line(ctx, -43, 0, edge, 0, 7, dark)
          line(ctx, -43, 0, edge, 0, 4, '#fff4ce')
          spark(ctx, edge, 0, 9 * (1 - u), light)
        }
        ctx.restore()
        continue
      }
      if (count === 3) ctx.translate(0, (i - 1) * 16)
      ctx.globalAlpha *= (1 - u) ** 0.6
      crescent(f, 0, u * 11, 0, 42 + 52 * Math.sqrt(u), (cut ? 10 : 24) * (1 - u))
      spark(ctx, u * 130 - 49, 0, 18 * (1 - u), light)
      ctx.restore()
    }
  }
  ctx.restore()
}
