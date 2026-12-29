// Avatars are picked on the phone and travel as one small number. Animals come from Bible stories.
export const animals = ['🦁', '🐑', '🕊️', '🐋', '🐪', '🦅', '🐂', '🐎', '🦌', '🐐', '🐝', '🐓', '🦊', '🐻', '🐟', '🐸']
export const colors = ['#efc981', '#7fb2ec', '#ef8f77', '#8fd0a4', '#c3a2e6', '#f3a9c4', '#6fcaca', '#c9d3e6']
export const looks = animals.length * colors.length
export const validLook = (n) => Number.isInteger(n) && n >= 0 && n < looks
// Older phones send no avatar. Spread the defaults so neighbours in the list differ.
export const lookOf = (p) => (validLook(p?.look) ? p.look : ((p?.id ?? 0) * 25) % looks)
export const animal = (n) => animals[n % animals.length]
export const color = (n) => colors[Math.floor(n / animals.length)]
// The face is drawn by CSS, so a name's text stays just the name.
export const face = (n) => ' data-face="' + animal(n) + '" style="--c:' + color(n) + '"'
export const cheers = ['👏', '😂', '😮', '🙏']
