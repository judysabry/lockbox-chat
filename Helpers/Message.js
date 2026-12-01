//
//  Message.js
//  LockBox
//
//  JavaScript version of Message.swift: how the computer sees each character.
//

function characterDetails(string) {
  const characters = typeof Intl !== 'undefined' && Intl.Segmenter
    ? Array.from(new Intl.Segmenter().segment(string), (s) => s.segment)
    : Array.from(string);
  return characters.map((character) => {
    const value = character.codePointAt(0);
    return { character, decimal: String(value), unicode: 'U+' + value.toString(16).toUpperCase().padStart(4, '0') };
  });
}
