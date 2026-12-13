import React, { useMemo } from 'react'

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

interface Particle {
  id: number
  left: string
  top: string
  delay: string
  duration: string
  size: number
}

export const MapAmbience: React.FC<{ biomeId: string; weather?: string }> = ({ biomeId, weather = 'clear' }) => {
  const particles = useMemo<Particle[]>(() => {
    const rng = seededRandom(biomeId.split('').reduce((a, c) => a + c.charCodeAt(0) * 31, 7))
    return Array.from({ length: 14 }, (_, id) => ({
      id,
      left: `${Math.round(rng() * 90 + 5)}%`,
      top: `${Math.round(rng() * 88 + 6)}%`,
      delay: `${(rng() * 4.5).toFixed(2)}s`,
      duration: `${(4.2 + rng() * 3.8).toFixed(2)}s`,
      size: Math.round(4 + rng() * 4),
    }))
  }, [biomeId])

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden z-[90]" data-map-weather={weather}>
      {weather === 'rain' && (
        <>
          <div className="absolute inset-0 bg-sky-900/10" />
          {Array.from({ length: 18 }, (_, i) => (
            <span
              key={`rain-${i}`}
              className="absolute w-[1.5px] h-7 bg-gradient-to-b from-transparent via-sky-100/80 to-transparent rotate-[18deg] animate-rain-streak"
              style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%`, animationDelay: `${(i % 7) * 0.19}s` }}
            />
          ))}
        </>
      )}
      {weather === 'sand' && (
        <>
          <div className="absolute inset-0 bg-amber-700/15" />
          {Array.from({ length: 18 }, (_, i) => (
            <span
              key={`sand-${i}`}
              className="absolute rounded-full bg-amber-200/80 animate-sand-drift"
              style={{
                left: `${(i * 41) % 100}%`,
                top: `${(i * 59) % 100}%`,
                width: 3 + (i % 3),
                height: 3 + (i % 3),
                animationDelay: `${(i % 6) * 0.35}s`,
              }}
            />
          ))}
        </>
      )}
      {weather === 'aether' && (
        <>
          <div className="absolute inset-0 bg-fuchsia-900/10" />
          {Array.from({ length: 18 }, (_, i) => (
            <span
              key={`snow-${i}`}
              className="absolute rounded-full bg-fuchsia-100/90 animate-snow-fall"
              style={{
                left: `${(i * 43) % 100}%`,
                top: `${(i * 61) % 100}%`,
                width: 3 + (i % 4),
                height: 3 + (i % 4),
                boxShadow: '0 0 6px rgba(232, 121, 249, 0.8)',
                animationDelay: `${(i % 8) * 0.42}s`,
              }}
            />
          ))}
        </>
      )}
      {weather === 'sun' && (
        <div className="absolute -inset-y-10 left-[6%] w-[62%] rotate-[20deg] bg-gradient-to-r from-transparent via-amber-100/25 to-transparent" />
      )}
      {/* Sunlit Meadow: drifting leaves/pollen, sunbeams, soft clouds */}
      {biomeId === 'verdant-meadow' && (
        <>
          <div
            className="absolute -inset-y-10 left-[-20%] w-[70%] rotate-[22deg] bg-gradient-to-r from-transparent via-amber-100/20 to-transparent"
          />
          <div className="absolute -left-24 top-[14%] w-56 h-24 rounded-full bg-slate-900/12 blur-2xl mix-blend-multiply animate-cloud-drift" />
          <div
            className="absolute -left-32 top-[58%] w-72 h-28 rounded-full bg-slate-900/10 blur-2xl mix-blend-multiply animate-cloud-drift"
            style={{ animationDelay: '-11s', animationDuration: '28s' }}
          />
          {particles.map((p) => (
            <span
              key={p.id}
              className="absolute rounded-full bg-lime-200/85 shadow-[0_0_6px_rgba(254,240,138,0.85)] animate-leaf-fall"
              style={{
                left: p.left,
                top: p.top,
                width: p.size,
                height: p.size * 0.65,
                animationDelay: p.delay,
                animationDuration: p.duration,
              }}
            />
          ))}
        </>
      )}

      {/* Azure Coast: sunlit sparkles, gentle diagonal rain streaks, cloud shadow */}
      {biomeId === 'azure-coast' && (
        <>
          <div className="absolute -left-24 top-[22%] w-64 h-24 rounded-full bg-sky-950/10 blur-2xl mix-blend-multiply animate-cloud-drift" />
          {particles.slice(0, 10).map((p) => (
            <span
              key={p.id}
              className="absolute w-[1.5px] h-7 bg-gradient-to-b from-transparent via-sky-100/70 to-transparent rotate-[18deg] animate-rain-streak"
              style={{
                left: p.left,
                top: p.top,
                animationDelay: p.delay,
                animationDuration: '1.35s',
              }}
            />
          ))}
          {particles.slice(10).map((p) => (
            <span
              key={p.id}
              className="absolute rounded-full bg-white/85 animate-twinkle"
              style={{
                left: p.left,
                top: p.top,
                width: p.size,
                height: p.size,
                animationDelay: p.delay,
              }}
            />
          ))}
        </>
      )}

      {/* Obsidian Mines: cavern vignette + floating dust motes */}
      {biomeId === 'obsidian-mines' && (
        <>
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, transparent 48%, rgba(15, 13, 24, 0.42) 100%)',
            }}
          />
          {particles.map((p) => (
            <span
              key={p.id}
              className="absolute rounded-full bg-amber-200/60 blur-[0.5px] animate-twinkle"
              style={{
                left: p.left,
                top: p.top,
                width: p.size * 0.7,
                height: p.size * 0.7,
                animationDelay: p.delay,
                animationDuration: p.duration,
              }}
            />
          ))}
        </>
      )}

      {/* Crimson Caldera: warm ember vignette + rising glowing embers */}
      {biomeId === 'crimson-caldera' && (
        <>
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, transparent 52%, rgba(154, 52, 18, 0.34) 100%)',
            }}
          />
          {particles.map((p) => (
            <span
              key={p.id}
              className="absolute rounded-full bg-amber-300 shadow-[0_0_8px_rgba(249,115,22,0.9)] animate-ember-rise"
              style={{
                left: p.left,
                top: p.top,
                width: p.size * 0.7,
                height: p.size * 0.7,
                animationDelay: p.delay,
                animationDuration: p.duration,
              }}
            />
          ))}
        </>
      )}

      {/* Aether Ruins: floating astral stars + soft pastel mist */}
      {biomeId === 'aether-ruins' && (
        <>
          <div className="absolute -left-24 top-[35%] w-72 h-24 rounded-full bg-fuchsia-200/20 blur-2xl animate-cloud-drift" />
          {particles.map((p, idx) => (
            <span
              key={p.id}
              className={`absolute rounded-full animate-twinkle ${
                idx % 2 === 0 ? 'bg-pink-200/90' : 'bg-violet-200/90'
              }`}
              style={{
                left: p.left,
                top: p.top,
                width: p.size * 0.85,
                height: p.size * 0.85,
                boxShadow: '0 0 8px rgba(217, 70, 239, 0.75)',
                animationDelay: p.delay,
                animationDuration: p.duration,
              }}
            />
          ))}
        </>
      )}

      {/* Apex Sanctum: golden godrays + cloud drift + radiant sparkles */}
      {biomeId === 'apex-sanctum' && (
        <>
          <div className="absolute -inset-y-10 left-[8%] w-[55%] rotate-[18deg] bg-gradient-to-r from-transparent via-amber-100/25 to-transparent" />
          <div className="absolute -left-24 top-[68%] w-72 h-24 rounded-full bg-white/25 blur-2xl animate-cloud-drift" />
          {particles.map((p) => (
            <span
              key={p.id}
              className="absolute rounded-full bg-amber-100 shadow-[0_0_10px_rgba(251,191,36,0.9)] animate-twinkle"
              style={{
                left: p.left,
                top: p.top,
                width: p.size * 0.85,
                height: p.size * 0.85,
                animationDelay: p.delay,
                animationDuration: p.duration,
              }}
            />
          ))}
        </>
      )}
    </div>
  )
}
