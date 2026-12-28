import type { PokemonInstance } from '../types/battle'

// Supabase validate_save_structure ile aynı sınırlar.
export const PARTY_LIMIT = 4
export const PC_LIMIT = 300

export function canReceive(party: number, box: number, count = 1) {
  return party + box + count <= PARTY_LIMIT + PC_LIMIT
}

export function validRoster(party: unknown, box: unknown) {
  return Array.isArray(party) && party.length >= 1 && party.length <= PARTY_LIMIT &&
    Array.isArray(box) && box.length <= PC_LIMIT
}

export function repairRoster(party: PokemonInstance[], pcBox: PokemonInstance[]) {
  if (party.length > PARTY_LIMIT) {
    const team = party.slice(0, PARTY_LIMIT)
    const extra = party.slice(PARTY_LIMIT)
    if (!team.some(mon => !mon.fainted && mon.currentHp > 0)) {
      const alive = extra.findIndex(mon => !mon.fainted && mon.currentHp > 0)
      if (alive >= 0) [team[PARTY_LIMIT - 1], extra[alive]] = [extra[alive], team[PARTY_LIMIT - 1]]
    }
    return { party: team, pcBox: [...extra, ...pcBox] }
  }
  // Eski kayıt toplam sınırı da aşmışsa hiçbir üyeyi silme. Oyuncu PC'de yer açabilir.
  const move = Math.min(Math.max(0, pcBox.length - PC_LIMIT), PARTY_LIMIT - party.length)
  if (move > 0) return { party: [...party, ...pcBox.slice(-move)], pcBox: pcBox.slice(0, -move) }
  return { party, pcBox }
}
