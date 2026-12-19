// Compares words by sound, so Telugu and Hindi written in English letters match the Telugu and Hindi word lists.
// Speech services and people spell these in many ways: "chakkera", "chakera" and చక్కెర get one short form.

// Telugu and Devanagari letters have the same order in Unicode, so one table serves both. Numbers count from the first letter.
const letters = {
  5: 'a', 6: 'a', 7: 'i', 8: 'i', 9: 'u', 10: 'u', 11: 'ri', 13: 'e', 14: 'e', 15: 'e', 16: 'ai', 17: 'o', 18: 'o', 19: 'o', 20: 'au',
  21: 'k', 22: 'k', 23: 'g', 24: 'g', 25: 'n', 26: 'ch', 27: 'ch', 28: 'j', 29: 'j', 30: 'n', 31: 't', 32: 't', 33: 'd', 34: 'd', 35: 'n',
  36: 't', 37: 't', 38: 'd', 39: 'd', 40: 'n', 42: 'p', 43: 'p', 44: 'b', 45: 'b', 46: 'm', 47: 'y', 48: 'r', 49: 'r', 50: 'l', 51: 'l', 52: 'l',
  53: 'v', 54: 's', 55: 's', 56: 's', 57: 'h',
  62: 'a', 63: 'i', 64: 'i', 65: 'u', 66: 'u', 67: 'ri', 69: 'e', 70: 'e', 71: 'e', 72: 'ai', 73: 'o', 74: 'o', 75: 'o', 76: 'au',
}
const [nasal, silent] = [2, 77]

function inEnglishLetters(word) {
  return word.replace(/[\u0901-\u094d\u0c01-\u0c4d]/g, (letter, place) => {
    const index = letter.codePointAt(0) % 0x80
    const next = (word.codePointAt(place + 1) || 0) % 0x80
    if (index === silent) return ''
    // The dot sounds like m before p, b and m, and at the end of a Telugu word.
    if (index === nasal) return (next >= 42 && next <= 46) || (!word[place + 1] && letter > '\u0c00') ? 'm' : 'n'
    const spoken = letters[index] ?? ''
    // A consonant without a vowel sign has an "a".
    return index >= 21 && index <= 57 && !(next >= 62 && next <= silent && word[place + 1]) ? `${spoken}a` : spoken
  })
}

// The same short form for all spellings of one sound.
export function soundOf(word) {
  return inEnglishLetters(word)
    .replace(/ck/g, 'k').replace(/ch+/g, 'C').replace(/[cq]/g, 'k').replace(/x/g, 'ks')
    .replace(/([kgjtdpbs])h/g, '$1').replace(/f/g, 'p').replace(/w/g, 'v').replace(/z/g, 'j')
    .replace(/^ye/, 'e').replace(/ee|ii/g, 'i').replace(/oo|uu/g, 'u').replace(/au/g, 'o').replace(/[ae]i|ay(?![aeiou])/g, 'e')
    .replace(/([^aeiou])y$/, '$1i')
    // A short "a" is often left out in writing, and a long one is often written short.
    .replace(/(?<=.)a/g, '')
    .replace(/(.)\1+/g, '$1')
    // "home" and హోమ్
    .replace(/(?<=..)e$/, '')
}
