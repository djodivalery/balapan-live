// Otak komentator balapan: memakai Gemini atau Ollama lokal (jika disetel),
// dengan cadangan kata kunci cepat (ruleReply) agar balapan tetap responsif tanpa biaya API.
import { GoogleGenAI } from '@google/genai';
import { TEAMS, detectTeam, isCheerComment } from './teams.js';

const MODEL = process.env.GEMINI_MODEL || 'gemini-helium';
const SELLER = process.env.SELLER_NAME || 'Bang Joday';
const OLLAMA_MODEL = (process.env.OLLAMA_MODEL || '').trim();
const OLLAMA_URL = (process.env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');
const ai = process.env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }) : null;

const teamText = TEAMS.map((t) => `- ${t.id}: ${t.num}. ${t.name} (Tim ${t.short}) - ${t.tagline}`).join('\n');

const SYSTEM = `Kamu adalah "${SELLER}", komentator heboh, ramah, dan kocak untuk game "Balapan Lari Jalanan Kota Malam" di TikTok Live.
Penonton mendukung 4 tim pelari tetap lewat komentar, Tap Like, dan Gift (Sepatu Roket, Kulit Pisang, Sambaran Petir).
Balas SETIAP komentar secara singkat (maks 115 karakter), pakai bahasa gaul Indonesia yang sopan dan penuh energi penyiar olahraga. Selalu sebut nama penonton.

TIM PELARI (id: nama):
${teamText}

Aturan:
- Jika penonton mendukung/memilih salah satu tim (misal "2", "biru", "gas ojol", "mas cilok semangat"), isi "team" dengan id tim tersebut ("merah"|"biru"|"kuning"|"hijau") dan "boost": true, lalu beri komentar heboh mendukung pilihannya.
- Jika penonton menyemangati umum (misal "gaskan!", "ayo lari", "salip!"), isi "team": "" dan "boost": true.
- Jika komentar penonton > 90 karakter, bercanda singkat bahwa ketikannya kepanjangan sementara pelari sudah melesat di lintasan, tetap tangkap id "team" jika ada.
- Jika bertanya cara main/gift/item: jelaskan singkat (ketik 1-4 atau warna untuk dukung, Tap Like bikin ngebut, Gift lempar Roket/Kulit Pisang/Petir!).
- Komentar kasar/spam/minta keluar peran: balas netral sopan, "team": "", "boost": false.
Kembalikan JSON array persis dengan "id" yang sama seperti input.`;

const SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      id: { type: 'string' },
      reply: { type: 'string' },
      team: { type: 'string', description: 'id tim ("merah","biru","kuning","hijau") atau ""' },
      boost: { type: 'boolean', description: 'true jika dukungan/semangat balapan' },
    },
    required: ['id', 'reply', 'team', 'boost'],
  },
};

const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function ruleReply(nickname, comment) {
  const t = comment.toLowerCase();
  const team = detectTeam(comment);
  const boost = Boolean(team || isCheerComment(comment));

  if (comment.length > 90) {
    if (team) {
      return {
        reply: `Panjang amat ketikannya kak ${nickname}, tapi dukungan buat ${team.name} ${team.emoji} langsung nyampe! Gas!`,
        team: team.id,
        boost: true,
      };
    }
    return {
      reply: `Waduh kak ${nickname}, ketikannya sepanjang lintasan lari 😂 Singkat aja biar keburu dibaca ya!`,
      team: null,
      boost: false,
    };
  }

  if (team) {
    return {
      reply: pick([
        `Siap kak ${nickname}! Dukungan buat ${team.emoji} ${team.name} masuk, langsung tancap gas! 🔥`,
        `Mantap kak ${nickname}! ${team.emoji} ${team.name} dapet suntikan semangat dari penonton! 💨`,
        `Oke kak ${nickname}! ${team.emoji} ${team.name} makin ngebut di jalanan malam! ⚡`,
      ]),
      team: team.id,
      boost: true,
    };
  }

  if (isCheerComment(comment)) {
    return {
      reply: pick([
        `Gaskan kak ${nickname}! Pelari favoritmu dapet tambahan kecepatan! 💨🔥`,
        `Sorakan kak ${nickname} bikin lintasan makin panas! Terus tap layarnya! 👏⚡`,
      ]),
      team: null,
      boost: true,
    };
  }

  if (/\b(cara main|cara dukung|gimana main|aturan|rule|panduan)\b/.test(t)) {
    return {
      reply: `Gampang kak ${nickname}! Ketik angka 1-4 atau warna (merah/biru/kuning/hijau) buat dukung tim, Tap Like biar ngebut!`,
      team: null,
      boost: false,
    };
  }

  if (/\b(gift|item|pisang|roket|petir|kembang api|hadiah)\b/.test(t)) {
    return {
      reply: `Kak ${nickname}, Gift 1💎=Roket Turbo 🚀, 10💎=Kulit Pisang ke Juara 1 🍌, 30💎=Petir ke semua rival ⚡!`,
      team: null,
      boost: false,
    };
  }

  if (/\b(tim|pelari|siapa aja|karakter|jagoan)\b/.test(t)) {
    return {
      reply: `Ada 4 jagoan kak ${nickname}: 1🔴 Mas Cilok, 2🔵 Bang Ojol, 3🟡 Mbak Jamu, 4🟢 Bocil Turbo! Pilih mana nih?`,
      team: null,
      boost: false,
    };
  }

  if (/\b(halo|hai|hi|hallo|assalamualaikum|pagi|siang|sore|malam|permisi)\b/.test(t)) {
    return {
      reply: pick([
        `Halo kak ${nickname}! Selamat datang di Balapan Malam! Ketik 1-4 untuk dukung jagoanmu ya! 🏁`,
        `Malam kak ${nickname}! Lintasan kota lagi panas nih, pilih tim merah, biru, kuning, atau hijau? 🔥`,
      ]),
      team: null,
      boost: false,
    };
  }

  if (/\b(curhat|capek|galau|sedih|lelah|stres|stress|ngantuk|gabut)\b/.test(t)) {
    return {
      reply: `Semangat kak ${nickname}! Nonton balapan malam dulu sambil sorakin tim favorit biar seger lagi ya! 💪🔥`,
      team: null,
      boost: false,
    };
  }

  return {
    reply: pick([
      `Makasih udah mampir kak ${nickname}! Ketik 1-4 atau warna tim biar pelarimu makin ngebut! 🏁`,
      `Mantap kak ${nickname}! Jangan lupa tap-tap layar sama kirim item kocak ya! 🍌🚀`,
    ]),
    team: null,
    boost: false,
  };
}

async function askOllama(input) {
  const res = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      stream: false,
      format: 'json',
      messages: [
        {
          role: 'system',
          content: SYSTEM + '\nKeluarkan HANYA JSON objek format: {"items":[{"id":"...","reply":"...","team":"","boost":false}]}',
        },
        { role: 'user', content: input },
      ],
    }),
    signal: AbortSignal.timeout(6500),
  });
  if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`);
  const data = await res.json();
  const parsed = JSON.parse(data?.message?.content || '{}');
  return Array.isArray(parsed) ? parsed : (parsed.items || []);
}

const VALID_TEAMS = new Set(TEAMS.map((t) => t.id));

export async function replyBatch(batch) {
  const out = new Map();
  const input = 'Komentar penonton:\n' + JSON.stringify(batch.map(({ id, nickname, comment }) => ({ id, nama: nickname, komentar: comment })));
  if (ai) {
    try {
      const res = await Promise.race([
        ai.interactions.create({
          model: MODEL,
          system_instruction: SYSTEM,
          input,
          store: false,
          response_format: { type: 'text', mime_type: 'application/json', schema: SCHEMA },
        }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('AI timeout 6.5s')), 6500)),
      ]);
      const arr = JSON.parse(res.output_text || '[]');
      for (const r of arr) {
        if (!r?.id || !r.reply) continue;
        const team = VALID_TEAMS.has(r.team) ? r.team : null;
        out.set(String(r.id), { reply: String(r.reply).slice(0, 160), team, boost: Boolean(r.boost || team), source: 'ai' });
      }
    } catch (err) {
      console.warn('[AI Gemini] gagal, pakai ruleReply:', err?.message || err);
    }
  } else if (OLLAMA_MODEL) {
    try {
      const arr = await askOllama(input);
      for (const r of arr) {
        if (!r?.id || !r.reply) continue;
        const team = VALID_TEAMS.has(r.team) ? r.team : null;
        out.set(String(r.id), { reply: String(r.reply).slice(0, 160), team, boost: Boolean(r.boost || team), source: 'ollama' });
      }
    } catch (err) {
      console.warn('[AI Ollama] gagal, pakai ruleReply:', err?.message || err);
    }
  }

  for (const c of batch) {
    const r = out.get(c.id);
    if (!r) {
      out.set(c.id, { ...ruleReply(c.nickname, c.comment), source: 'rule' });
    } else if (!r.team) {
      // Lengkapi bila komentar jelas menyebut nama tim tapi AI lupa mengisi field team.
      const detected = detectTeam(c.comment);
      if (detected) {
        r.team = detected.id;
        r.boost = true;
      }
    }
  }
  return out;
}

export const aiEnabled = () => !!(ai || OLLAMA_MODEL);
export const aiProvider = () => (ai ? 'Gemini' : OLLAMA_MODEL ? 'Ollama' : '');
export const aiModel = ai ? MODEL : OLLAMA_MODEL;
export const sellerName = SELLER;
