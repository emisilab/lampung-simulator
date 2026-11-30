// Nama berkas rekaman dihitung dari pembicara + kalimat. Dipakai pembuat suara dan game.
export function voiceKey(speaker, text) {
  let a = 0x811c9dc5, b = 0x1000193;
  for (const ch of `${speaker}|${text}`) {
    const c = ch.codePointAt(0);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x5bd1e995) >>> 0;
  }
  return a.toString(36) + b.toString(36);
}
