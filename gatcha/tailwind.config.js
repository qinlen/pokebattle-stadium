/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['Fredoka', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      fontSize: {
        'ui-xs': ['var(--text-xs)', { lineHeight: 'var(--leading-snug)' }],
        'ui-sm': ['var(--text-sm)', { lineHeight: 'var(--leading-snug)' }],
        'ui-base': ['var(--text-base)', { lineHeight: 'var(--leading-tight)' }],
        'ui-lg': ['var(--text-lg)', { lineHeight: 'var(--leading-tight)' }],
        'ui-xl': ['var(--text-xl)', { lineHeight: 'var(--leading-tight)' }],
      },
      lineHeight: {
        'ui-tight': 'var(--leading-tight)',
        'ui-snug': 'var(--leading-snug)',
        'ui-normal': 'var(--leading-normal)',
      },
      keyframes: {
        floatIdle: {
          '0%, 100%': { transform: 'translateY(0px) scale(1)' },
          '50%': { transform: 'translateY(-4px) scale(1.01)' },
        },
        lungeRight: {
          '0%': { transform: 'translate(0, 0) scale(1)' },
          '40%': { transform: 'translate(38px, -18px) scale(1.08)' },
          '100%': { transform: 'translate(0, 0) scale(1)' },
        },
        lungeLeft: {
          '0%': { transform: 'translate(0, 0) scale(1)' },
          '40%': { transform: 'translate(-38px, 18px) scale(1.08)' },
          '100%': { transform: 'translate(0, 0) scale(1)' },
        },
        hitShake: {
          '0%, 100%': { transform: 'translateX(0)', filter: 'brightness(1)' },
          '20%': { transform: 'translateX(-8px)', filter: 'brightness(2) saturate(0.2)' },
          '40%': { transform: 'translateX(8px)', filter: 'brightness(1)' },
          '60%': { transform: 'translateX(-6px)', filter: 'brightness(1.8)' },
          '80%': { transform: 'translateX(5px)', filter: 'brightness(1)' },
        },
        arenaShake: {
          '0%, 100%': { transform: 'translate(0, 0)' },
          '15%': { transform: 'translate(-6px, 4px)' },
          '30%': { transform: 'translate(6px, -4px)' },
          '45%': { transform: 'translate(-5px, -3px)' },
          '60%': { transform: 'translate(5px, 3px)' },
          '75%': { transform: 'translate(-3px, 2px)' },
        },
        floatDamage: {
          '0%': { opacity: '0', transform: 'translateY(10px) scale(0.75)' },
          '20%': { opacity: '1', transform: 'translateY(-6px) scale(1.08)' },
          '80%': { opacity: '1', transform: 'translateY(-22px) scale(1)' },
          '100%': { opacity: '0', transform: 'translateY(-34px) scale(0.92)' },
        },
        statRise: {
          '0%': { opacity: '0', transform: 'translateY(12px) scale(0.9)' },
          '25%': { opacity: '1', transform: 'translateY(0) scale(1.04)' },
          '80%': { opacity: '1', transform: 'translateY(-16px) scale(1)' },
          '100%': { opacity: '0', transform: 'translateY(-26px) scale(0.95)' },
        },
        pokeballEnter: {
          '0%': { opacity: '0', transform: 'scale(0.2) translateY(20px)', filter: 'brightness(3)' },
          '60%': { opacity: '1', transform: 'scale(1.1) translateY(-4px)', filter: 'brightness(1.5)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)', filter: 'brightness(1)' },
        },
      },
      animation: {
        'float-idle': 'floatIdle 2.8s ease-in-out infinite',
        'lunge-right': 'lungeRight 0.42s cubic-bezier(0.22, 1, 0.36, 1)',
        'lunge-left': 'lungeLeft 0.42s cubic-bezier(0.22, 1, 0.36, 1)',
        'hit-shake': 'hitShake 0.48s ease-in-out',
        'arena-shake': 'arenaShake 0.45s ease-in-out',
        'float-damage': 'floatDamage 1.25s ease-out forwards',
        'stat-rise': 'statRise 1.3s ease-out forwards',
        'pokeball-enter': 'pokeballEnter 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
      },
    },
  },
  plugins: [],
}
