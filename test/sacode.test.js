import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeCard, encodeCard } from '../js/card.js';
import { MusicBox, SONGS, noteToHz, timeline } from '../js/music.js';

const card = { to: 'Vó Ângela 🎄', from: 'João', message: 'Feliz Natal!\nCom "aspas" & <b>tags</b>', scene: 'praia', song: 1 };

test('o presente chega igual, com acento e emoji', () => {
  const text = encodeCard(card);
  assert.match(text, /^[\w-]+$/);
  assert.deepEqual(decodeCard(text), card);
});
test('links quebrados são recusados', () => {
  for (const bad of ['', null, 'abc', '%%%', encodeCard(card).slice(0, -6), btoa('{"a":1}'), btoa('[2]')]) assert.equal(decodeCard(bad), null);
});
test('campos longos ou desconhecidos são contidos', () => {
  const out = decodeCard(encodeCard({ ...card, to: 'a'.repeat(99), scene: '__proto__', song: 42 }));
  assert.equal(out.to.length, 24);
  assert.equal(out.scene, 'vila');
  assert.equal(out.song, 0);
});
test('cada melodia fecha os compassos da harmonia', () => {
  for (const song of SONGS) {
    const { beats, events } = timeline(song);
    assert.equal(beats, song.bar * song.chords.length, song.name);
    assert.ok(events.every((e) => Number.isFinite(e.hz) && e.beat < beats));
  }
});
test('Lá 4 fica em 440 Hz', () => assert.equal(noteToHz('A4'), 440));
test('a música desacelera quando a corda acaba', () => {
  const box = new MusicBox();
  box.tension = 1; assert.equal(box.speed, 1);
  box.tension = 0.05; assert.ok(box.speed < 0.5 && box.speed > 0.3);
  box.tension = 0; assert.equal(box.speed, 0);
});
