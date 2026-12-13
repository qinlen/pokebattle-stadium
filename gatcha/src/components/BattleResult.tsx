import { useId, useLayoutEffect, useRef, type RefObject } from 'react'
import type { BallType } from '../types/battle'

export type ArenaResult = 'victory' | 'defeat' | BallType

const ballColors: Record<BallType, string> = {
  pokeball: '#e53d4d', greatball: '#3582ef', ultraball: '#283142', masterball: '#854bdd',
}

export function BattleResult({ result, foeArt }: { result: ArenaResult; foeArt: RefObject<HTMLDivElement> }) {
  const root = useRef<HTMLDivElement>(null)
  const id = useId().replace(/:/g, '')
  const won = result === 'victory'
  const lost = result === 'defeat'
  const caught = !won && !lost
  const title = won ? 'ZAFER' : lost ? 'YENİLGİ' : 'YAKALANDI'
  const accent = won ? '#ffcb50' : lost ? '#fa6475' : '#59ffdb'
  const shade = won ? '#92420b' : lost ? '#811a40' : '#066868'
  const metal = 'url(#' + id + '-metal)'
  const hero = lost ? '74% 49%' : '29% 65%'

  useLayoutEffect(() => {
    const stage = root.current
    if (!stage) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const animations: Animation[] = []
    const play = (el: Element | null, frames: Keyframe[], duration: number, delay = 0) => {
      if (el) animations.push(el.animate(frames, {
        duration: reduced ? 0 : duration, delay: reduced ? 0 : delay, fill: 'both', easing: 'cubic-bezier(.22,.8,.22,1)',
      }))
    }
    if (caught) {
      play(foeArt.current, [
        { opacity: 1, transform: 'none', filter: 'none' },
        { opacity: 1, transform: 'scale(.88)', filter: 'brightness(0) invert(1) drop-shadow(0 0 10px #54ffda)', offset: 0.36 },
        { opacity: 0, transform: 'translate(-6%,-12%) scale(.04)', filter: 'brightness(0) invert(1)' },
      ], 420)
    }
    const delay = caught ? 220 : 0
    play(stage, [{ opacity: 0 }, { opacity: 1 }], 590)
    play(stage.querySelector('[data-crest]'), [
      { opacity: 0, transform: lost ? 'translateY(-17px)' : 'translateY(13px) scale(.72)' },
      { opacity: 1, transform: 'none' },
    ], 520, delay)
    play(stage.querySelector('[data-lettering]'), [
      { opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' },
    ], 450, delay + 110)
    play(stage.querySelector('[data-rule]'), [
      { transform: 'scaleX(0)' }, { transform: 'scaleX(1)' },
    ], 600, delay + 160)
    play(stage.querySelector('[data-shine]'), [
      { transform: 'translateX(-190px)' }, { transform: 'translateX(190px)' },
    ], 950, delay + 350)
    return () => animations.forEach(animation => animation.cancel())
  }, [result, caught, lost, foeArt])

  return (
    <div ref={root} data-battle-result={caught ? 'caught' : result} role="status" aria-label={title}
      className="absolute inset-0 z-[15] pointer-events-none"
      style={{ background: 'radial-gradient(ellipse 43% 86% at ' + hero + ', transparent 12%, #08102740 58%, #070e20b0 110%)' }}>
      <div className="absolute inset-0" style={{
        background: lost
          ? 'linear-gradient(155deg,#330d2d66,transparent 58%,#1b20344d)'
          : 'linear-gradient(109deg,transparent 14%,' + accent + '22 14.4%,transparent 19%,' + accent + '3d 22%,transparent 34%)',
      }} />
      <div className="absolute inset-0" style={{
        background: 'radial-gradient(ellipse 27% 12% at ' + (lost ? '74.5% 64%' : '29% 84%') + ', ' + (lost ? '#a1c6ff' : accent) + 'a6, transparent 83%)',
      }} />
      <svg aria-hidden="true" viewBox="0 0 320 176" className="absolute top-[49%] w-[53%] max-w-[312px] -translate-x-1/2 -translate-y-1/2 overflow-visible"
        style={{ left: lost ? '30%' : '70%', filter: 'drop-shadow(0 4px 7px #02081782)' }}>
        <defs>
          <linearGradient id={id + '-metal'} x2="0" y2="1">
            <stop stopColor="#fffef5" />
            <stop offset=".38" stopColor={won ? '#fff4b3' : '#effaff'} />
            <stop offset=".45" stopColor={won ? '#ffcd4b' : lost ? '#a6b7da' : '#58ecd3'} />
            <stop offset=".91" stopColor={won ? '#ffaf23' : lost ? '#e0e4f2' : '#abfff2'} />
            <stop offset="1" stopColor="#fffce2" />
          </linearGradient>
          <linearGradient id={id + '-edge'}>
            <stop stopColor={accent} stopOpacity="0" />
            <stop offset=".5" stopColor="#fff" />
            <stop offset="1" stopColor={accent} stopOpacity="0" />
          </linearGradient>
          <radialGradient id={id + '-light'}>
            <stop stopColor={accent} stopOpacity=".38" />
            <stop offset="1" stopColor={accent} stopOpacity="0" />
          </radialGradient>
          <text id={id + '-title'} x="160" y="132" textAnchor="middle" fontFamily="Plus Jakarta Sans, Arial, sans-serif"
            fontSize={caught ? 36 : lost ? 47 : 53} fontStyle="italic" fontWeight="900" letterSpacing={caught ? 1 : 3}>{title}</text>
          <clipPath id={id + '-clip'}><use href={'#' + id + '-title'} /></clipPath>
        </defs>
        <ellipse cx="160" cy="79" rx="158" ry="95" fill={'url(#' + id + '-light)'} />
        <g data-crest="" style={{ transformOrigin: '160px 52px' }} strokeLinejoin="round">
          {[-1, 1].map(s => (
            <g key={s} transform={'translate(160 52) scale(' + s + ' 1)'} fill={metal}>
              <path d={lost ? 'M34 -2 L88 -2 74 4 37 4Z M43 9L67 9 55 14 46 14Z' :
                'M29 -7 L101 -23 87 -9 33 2Z M33 6 L81 -4 68 8 31 14Z M30 18 L60 13 48 23 25 25Z'}
                stroke="#101932" strokeWidth="3.5" paintOrder="stroke" />
              <path d="M30 0L115 -11 59 -2Z" fill={accent} opacity=".88" />
            </g>
          ))}
          {won && (
            <g stroke="#53280c" strokeWidth="3">
              <path d="M128 30L145 42 160 17 175 42 192 30 183 66 137 66Z" fill={metal} />
              <path d="M137 69H183L180 76H140Z" fill={metal} />
              <path d="M160 37L169 49 160 61 151 49Z" fill="#c55218" stroke="#fff9b8" strokeWidth="2" />
              <path d="M160 37L160 49 151 49Z" fill="white" stroke="none" />
            </g>
          )}
          {lost && (
            <g fill="#27192f" stroke={metal} strokeWidth="4">
              <path d="M155 20L130 29 134 55Q137 69 155 79L147 54 157 48 147 40Z" />
              <path d="M166 20L190 29 186 55Q181 69 165 79L159 57 171 48 160 39Z" />
              <path d="M160 25L154 40 164 48 153 56 160 75" fill="none" stroke={accent} strokeWidth="3" />
            </g>
          )}
          {caught && (
            <g transform="translate(160 50)">
              <circle r="31" fill="#0d243a" stroke={accent} strokeWidth="2" />
              <path d="M-26 -3 A26 26 0 0 1 26 -3Z" fill={ballColors[result]} />
              <path d="M-26 3 A26 26 0 0 0 26 3Z" fill="#e5f7ff" />
              {result !== 'pokeball' && <path d="M-15 -4V-17Q0 -25 15 -17V-4" fill="none"
                stroke={result === 'ultraball' ? '#ffd452' : result === 'greatball' ? '#ff5460' : '#ff96df'} strokeWidth="6" />}
              <circle r="12" fill="#09344a" />
              <path d="M-6 0L-2 4 6 -5" fill="none" stroke={accent} strokeWidth="4" strokeLinecap="round" />
            </g>
          )}
        </g>
        <g data-lettering="">
          <use href={'#' + id + '-title'} stroke="#0d162b" strokeWidth="8" strokeLinejoin="round" fill="#0d162b" y="3" />
          <use href={'#' + id + '-title'} fill={metal} stroke={shade} strokeWidth="2" paintOrder="stroke" />
          <g clipPath={'url(#' + id + '-clip)'}>
            <path data-shine="" d="M164 81H190L155 139H129Z" fill="white" opacity=".75" />
          </g>
        </g>
        <g data-rule="" style={{ transformOrigin: '160px 150px' }}>
          <path d="M12 149H308" stroke={'url(#' + id + '-edge)'} strokeWidth="2" />
          <path d="M149 149L160 143 171 149 160 155Z" fill={accent} stroke="#19203b" strokeWidth="2" />
        </g>
      </svg>
    </div>
  )
}
