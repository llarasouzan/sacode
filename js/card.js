// O presente viaja inteiro no link, depois do "#". Essa parte do endereço nunca é enviada ao servidor.
export const SCENE_IDS = ['vila', 'floresta', 'praia'];
export const LIMITS = { to: 24, from: 24, message: 240 };

const clean = (value, max) => [...String(value ?? '')].slice(0, max).join('');

export function encodeCard({ to, from, message, scene, song }) {
  const bytes = new TextEncoder().encode(JSON.stringify([1, to, from, message, scene, song]));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Devolve null quando o texto não é um presente válido. */
export function decodeCard(text, songCount = 2) {
  if (!text || text.length > 3000) return null;
  try {
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
    if (!Array.isArray(data) || data[0] !== 1) return null;
    const [, to, from, message, scene, song] = data;
    return {
      to: clean(to, LIMITS.to), from: clean(from, LIMITS.from), message: clean(message, LIMITS.message),
      scene: SCENE_IDS.includes(scene) ? scene : SCENE_IDS[0],
      song: Number.isInteger(song) && song >= 0 && song < songCount ? song : 0,
    };
  } catch { return null; }
}
