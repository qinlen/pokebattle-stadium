import type { Choice } from './trainerDialogue'
import { afterword, localRumor } from './returnDialogue'
import { bond, missionOf, partnerEnding, siteSolved } from '../utils/partner'
import { testimony } from './testimony'
import { campaign, epilogue, goalParts } from './campaign'
import { activeSides, goalsOf, goalProgress, nextScene, offerFor, quests, questStatus, reward, type Journal, type Quest } from '../utils/adventure'
import type { EncounterPeriod } from '../utils/dayNight'

function payout(q: Quest): Choice {
  const label = reward(q).label
  return { question: 'Ödülü al · ' + label, answer: 'Çantana eklendi · ' + label, command: { type: 'claim', id: q.id } }
}
const later: Choice = { question: 'Şimdilik sende kalsın.', answer: 'Ödülünü benden ya da günlükteki Ödüller sekmesinden alabilirsin.' }

export function questChoices(j: Journal, owner: string, period: EncounterPeriod, team: number, balls: number, name: string, near: boolean): Choice[] {
  const options: Choice[] = []
  const handIns: Choice[] = []
  const stage = nextScene(j)
  const evidence = stage && testimony[stage.owner]?.[owner]
  const active = stage && j.entries[stage.id]
  if (stage && active && evidence) {
    const i = goalsOf(stage, active.path).findIndex(g => goalParts(g)[0] === 'interview')
    if (i >= 0 && !active.credit[i].includes(owner)) {
      options.push(near ? {
        question: 'Sor · ' + evidence.question, answer: evidence.answer,
        command: { type: 'visit', event: { interview: owner } },
        next: [{ question: evidence.follow, answer: evidence.detail }],
      } : { question: 'Tanık · ' + stage.title, answer: 'Bunu uzaktan anlatamam. Günlükte adımı bul, yanıma gel. Başka kimse duymasın.' })
    }
  }
  const companion = bond(j)
  const job = activeSides(j).find(q => q.owner === owner)
  const offer = offerFor(j, owner, period, team, balls)
  const show = (q: Quest) => {
    const entry = j.entries[q.id]
    const main = 'paths' in q
    const partner = 'route' in q
    const prefix = main ? 'Hikâye' : partner ? 'Yoldaş' : 'Yan görev'
    const id = q.id
    const visit: Choice = { question: 'İşaretli yere git', answer: '', action: 'partner' }
    if (entry) {
      if (questStatus(j, q) === 'ready') {
        const conclusion = main ? q.paths[entry.path].result + ' ' + q.closing : q.closing
        const last = q === campaign[campaign.length - 1]
        const ending = last ? epilogue(campaign.map(s => j.entries[s.id].path), name) + partnerEnding(j) : ''
        const prizes = [payout(q), later]
        handIns.push({ question: 'Teslim et · ' + q.title, answer: conclusion, command: { type: 'finish', id },
          next: last ? [{ question: 'Son mektubu aç.', answer: ending, next: prizes }] : prizes })
      } else {
        const remaining = goalProgress(q, entry).filter(g => g.count < g.total).map(g =>
          g.label + (g.total > 1 ? ' (' + g.count + '/' + g.total + ')' : '')
        )
        options.push({ question: q.title + ' · Sırada ne var?', answer: (main ? q.paths[entry.path].response : q.intro)
          + ' Kalanlar · ' + remaining.join(' · ') + '.',
          next: partner && !siteSolved(j, q) ? [visit] : undefined })
      }
      return
    }
    const planned = (path: number, label: string, response: string): Choice => ({
      question: label, answer: response, goals: goalsOf(q, path), prize: reward(q).label,
      next: [
        { question: 'Kabul et', command: { type: 'accept', id, path }, answer: 'Günlüğüne işledim. İşin bitince bana geri dön. ' + (main ? 'Bu mektubun devamını birlikte okuyacağız.' : partner ? 'Yoldaşın takımında ve sağlıklı olsun.' : 'Acele etme, işini sağlama al.'),
          next: partner ? [visit] : undefined },
        partner ? { question: 'Daha sonra.', answer: 'İkiniz hazır olunca yine konuşuruz.' }
          : main ? { question: 'Henüz karar vermedim.', answer: 'Mektup bende. Hazır olduğunda yine konuşuruz.' }
          : { question: 'Bu kez gelemem.', command: { type: 'decline', id }, answer: 'Anlıyorum. Biraz yol al, bir dahaki sefere başka bir şey konuşuruz.' },
      ],
    })
    if (main) {
      const previous = campaign[campaign.indexOf(q) - 1]
      const optionsForPath = q.paths.map((p, i) => planned(i, p.label, p.response))
      const reveal = { question: q.question, answer: q.reveal, next: optionsForPath }
      const recap: Choice[] = previous && j.entries[previous.id]?.finished
        ? [{ question: 'Son mektupta ne olmuştu?', answer: previous.paths[j.entries[previous.id].path].result + ' ' + previous.closing, next: [reveal] }] : []
      options.push({ question: prefix + ' · ' + q.title, answer: q.intro,
        next: [reveal, ...recap] })
    } else options.push(planned(0, prefix + ' · ' + q.title, partner && companion
      ? companion.name + ' sana yolu gösterebilir. ' + q.intro : q.intro))
  }
  if (stage?.owner === owner) show(stage)
  if (job) show(job)
  else if (offer) show(offer)
  const story = campaign.find(scene => scene.owner === owner)
  const mission = story && missionOf(j, story.region)
  if (mission && companion) {
    if (mission.owner === owner && !j.entries[mission.id]?.finished) show(mission)
    else if (companion.form !== companion.origin || companion.score > 0) {
      const local = companion.regions.includes(mission.region)
      const reaction = companion.form !== companion.origin
        ? 'Laboratuvardan çıkan o küçük ' + companion.first + ' şimdi ' + companion.name + ' olmuş. Adımlarını hâlâ seninkine göre ayarlıyor.'
        : local ? 'Burada kazandığınız zaferi duydum. ' + companion.name + ' ilk komutundan önce harekete geçiyormuş.'
          : 'Birlikte çıktığınız yolculuğun haberini aldım. İlk yoldaşına iyi bakıyorsun.'
      const reply = ['Birlikte savaşın. En iyi öğretmen beraber verilen kararlar.',
        'Sana güvenmeye başlamış. Durduğun yerde o da duruyor.',
        'Aranızdaki uyumu fark etmemek zor. Yan yana dururken bile aynı yöne bakıyorsunuz.',
        'Sizi izlerken komutu hanginizin verdiğini anlayamıyorum. Gerçek birer dost olmuşsunuz.'][companion.rank]
      options.push({ question: companion.name + ' hakkında ne duydun?', answer: reaction,
        next: [{ question: 'Sence iyi bir ekip miyiz?', answer: reply }] })
    }
  }
  const past = story && j.entries[story.id]
  if (past?.finished) options.push(afterword(owner, past.path))
  const rewards = quests.filter(q => q.owner === owner && questStatus(j, q) === 'reward').map(q => ({
    question: 'Ödülünü gör · ' + q.title, pendingReward: q.id,
    answer: 'Ödülünü senin için sakladım. Şimdi almak ister misin?', next: [payout(q), later],
  }))
  if (story && !options.length && !handIns.length && !rewards.length) options.push(localRumor(story.region, period))
  return [...handIns, ...rewards, ...options]
}
