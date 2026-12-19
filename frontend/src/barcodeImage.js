// Prepares grey pictures for the zxing reader and checks what it read. Nothing here needs a browser.
// A picture is { grey, width, height }, with one brightness from 0 to 255 for each point.

const picture = (grey, width, height) => ({ grey, width, height })

// A quarter turn to the right, for a barcode that is printed sideways.
export function turned({ grey, width, height }) {
  const out = new Uint8ClampedArray(grey.length)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) out[x * height + height - 1 - y] = grey[y * width + x]
  return picture(out, height, width)
}

// Left and right swapped, because some front cameras give a mirror image.
export function flipped({ grey, width, height }) {
  const out = new Uint8ClampedArray(grey.length)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) out[(y + 1) * width - 1 - x] = grey[y * width + x]
  return picture(out, width, height)
}

// Half the size. Square codes are large enough for this, and it is four times faster.
export function halved({ grey, width, height }) {
  const [w, h] = [width >> 1, height >> 1]
  const out = new Uint8ClampedArray(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const at = 2 * y * width + 2 * x
    out[y * w + x] = (grey[at] + grey[at + 1] + grey[at + width] + grey[at + width + 1]) / 4
  }
  return picture(out, w, h)
}

// Laptop cameras cannot focus on something close, so the bars are blurred. The bars look the same in every row:
// averaging 21 rows removes the noise, and raising each point above its surroundings makes the edges sharp again.
const rowsAround = 10
export function sharpened({ grey, width, height }, radius) {
  const out = new Uint8ClampedArray(grey.length)
  const sums = new Float64Array(width)
  const row = new Float64Array(width)
  let count = 0
  const add = (y, sign) => {
    if (y < 0 || y >= height) return
    count += sign
    for (let x = 0; x < width; x++) sums[x] += sign * grey[y * width + x]
  }
  for (let y = 0; y < rowsAround; y++) add(y, 1)
  for (let y = 0; y < height; y++) {
    add(y + rowsAround, 1)
    add(y - rowsAround - 1, -1)
    for (let x = 0; x < width; x++) row[x] = sums[x] / count
    let near = 0
    let points = 0
    for (let x = 0; x < Math.min(radius, width); x++) { near += row[x]; points++ }
    for (let x = 0; x < width; x++) {
      if (x + radius < width) { near += row[x + radius]; points++ }
      if (x - radius > 0) { near -= row[x - radius - 1]; points-- }
      out[y * width + x] = row[x] + 2 * (row[x] - near / points)
    }
  }
  return picture(out, width, height)
}

// The bars of an EAN-13, EAN-8 or UPC-A number. 1 is a dark bar.
const left = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
const right = left.map(bits => bits.replace(/./g, bit => bit === '1' ? '0' : '1'))
const even = right.map(bits => [...bits].reverse().join(''))
const parity = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']
export function barsOf(code) {
  const digits = [...(code.length === 12 ? `0${code}` : code)].map(Number)
  const long = digits.length === 13
  const half = long ? 7 : 4
  return '101' + digits.slice(long ? 1 : 0, half).map((digit, index) => (long && parity[digits[0]][index] === 'G' ? even : left)[digit]).join('')
    + '01010' + digits.slice(half).map(digit => right[digit]).join('') + '101'
}

function likeness(one, two) {
  const mean = list => list.reduce((sum, value) => sum + value, 0) / list.length
  const [a, b] = [mean(one), mean(two)]
  let [both, first, second] = [0, 0, 0]
  one.forEach((value, index) => {
    both += (value - a) * (two[index] - b)
    first += (value - a) ** 2
    second += (two[index] - b) ** 2
  })
  return first && second ? both / Math.sqrt(first * second) : 0
}

// zxing can read a blurred barcode as a different number with a correct check digit, which would show another product.
// This draws the bars of the number it read, with the empty space beside them, and compares them with the picture.
// Returns up to 1. In 90 generated pictures most right readings gave 0.9 or more, and most wrong ones less than 0.87.
export const leastLikeness = 0.87
export function likenessOf({ grey, width, height }, code, points) {
  const empty = 5
  const steps = 4
  const bits = '0'.repeat(empty) + barsOf(code) + '0'.repeat(empty)
  // The reader gives the middle of the first and of the last three bars.
  const [from, to] = points.map(point => point.getX()).sort((a, b) => a - b)
  const middle = Math.round(points[0].getY())
  const bar = (to - from) / (bits.length - 2 * empty - 3)
  const seen = Array.from({ length: bits.length * steps }, (_, index) => {
    const x = Math.floor(from + ((index + .5) / steps - empty - 1.5) * bar)
    const rows = [-6, -3, 0, 3, 6].map(step => middle + step).filter(y => y >= 0 && y < height)
    return x < 0 || x >= width ? null : -rows.reduce((sum, y) => sum + grey[y * width + x], 0) / rows.length
  })
  // Space outside the picture counts as empty.
  const brightest = Math.min(...seen.filter(value => value !== null))
  const found = seen.map(value => value ?? brightest)
  return Math.max(...[0, 1, 3, 5].map(blur => likeness(found, found.map((_, index) => {
    let dark = 0
    for (let step = -blur; step <= blur; step++) dark += Number(bits[Math.floor((index + step) / steps)] ?? 0)
    return dark
  }))))
}
