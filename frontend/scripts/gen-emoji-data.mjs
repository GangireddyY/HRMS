import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cats = [
  {
    id: 'smileys',
    label: 'Smileys',
    icon: '😀',
    ranges: [
      [0x1f600, 0x1f64f],
      [0x1f910, 0x1f92f],
      [0x1f970, 0x1f97a],
      [0x1f47b, 0x1f480],
      [0x1f63a, 0x1f63f],
    ],
    extras: ['☺️', '☹', '☠', '🤯', '🤠', '🥳', '🥸', '🫠', '🫡', '🫢', '🫣', '🫤', '🫥', '😮‍💨', '😵‍💫', '🤡', '💩', '🤖', '👽', '👾', '👻', '💀'],
  },
  {
    id: 'gestures',
    label: 'Gestures',
    icon: '👍',
    ranges: [
      [0x1f44a, 0x1f450],
      [0x1f91a, 0x1f91f],
      [0x1f64c, 0x1f64f],
      [0x1f4aa, 0x1f4aa],
      [0x1f442, 0x1f445],
      [0x1f440, 0x1f441],
    ],
    extras: ['👋', '🤚', '🖐️', '✋', '🖖', '👌', '🤌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '👇', '☝️', '👍', '👎', '✊', '👊', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '✍️', '💅', '🤳', '💪', '🧠', '👀', '👅', '👄', '💋'],
  },
  {
    id: 'people',
    label: 'People',
    icon: '🧑',
    ranges: [
      [0x1f466, 0x1f478],
      [0x1f9d1, 0x1f9df],
    ],
    extras: ['👮', '👷', '💂', '🕵️', '🎅', '🤶', '👼', '💃', '🕺', '🚶', '🏃', '👫', '👬', '👭', '💑', '💏', '👪', '🤰', '🤱', '🦸', '🦹', '🧙', '🧚', '🧛', '🧜', '🧝', '🧞', '🧟'],
  },
  {
    id: 'animals',
    label: 'Animals & nature',
    icon: '🐶',
    ranges: [
      [0x1f400, 0x1f43f],
      [0x1f980, 0x1f9a2],
      [0x1f330, 0x1f341],
      [0x1f337, 0x1f33f],
    ],
    extras: ['✨', '⭐', '🌟', '💫', '🔥', '🌈', '☀️', '⛅', '☁️', '⚡', '❄️', '⛄', '🌊', '🌙', '🪐', '🌍', '🌎', '🌏', '🌵', '🎄', '🌲', '🌳', '🌴', '🍀', '🍁', '🍂', '🍃', '🍄', '🌸', '🌹', '🌺', '🌻', '🌼', '🌷'],
  },
  {
    id: 'food',
    label: 'Food & drink',
    icon: '🍕',
    ranges: [
      [0x1f345, 0x1f37f],
      [0x1f950, 0x1f96f],
      [0x1f9c0, 0x1f9cb],
    ],
    extras: ['☕', '🫖', '🧋', '🧃', '🧉', '🧊', '🍼', '🥛'],
  },
  {
    id: 'travel',
    label: 'Travel',
    icon: '✈️',
    ranges: [
      [0x1f680, 0x1f6c5],
      [0x1f3e0, 0x1f3f0],
    ],
    extras: ['✈️', '🚀', '🛸', '🏠', '🏡', '⛪', '🕌', '🛕', '🕍', '🕋', '⛩️', '⛺', '🌋', '⛰️', '🌅', '🌄', '🌃', '🌌', '🗽', '🗼', '🏰', '🏯', '🎡', '🎢', '🎠', '🏖️', '🏝️', '🏜️'],
  },
  {
    id: 'activities',
    label: 'Activity',
    icon: '⚽',
    ranges: [
      [0x1f3a0, 0x1f3d3],
      [0x1f3f8, 0x1f3ff],
      [0x1f945, 0x1f94f],
    ],
    extras: ['⚽', '🏀', '🏈', '⚾', '🎾', '🏐', '🏉', '🎱', '🏓', '🏸', '⛳', '🎯', '🎮', '🎰', '🎲', '♟️', '🧩', '🎨', '🎬', '🎤', '🎧', '🎼', '🎹', '🥁', '🎷', '🎺', '🎸', '🎻', '🏆', '🥇', '🥈', '🥉'],
  },
  {
    id: 'objects',
    label: 'Objects',
    icon: '💡',
    ranges: [
      [0x1f4a1, 0x1f4a1],
      [0x1f4bb, 0x1f4ce],
      [0x1f4d0, 0x1f4fc],
      [0x1f50d, 0x1f527],
      [0x1f381, 0x1f38a],
      [0x1f4b0, 0x1f4b8],
    ],
    extras: ['⌚', '📱', '💻', '⌨️', '🖥️', '📷', '🎥', '📺', '📻', '🔋', '🔌', '💡', '🔦', '🕯️', '🪔', '💸', '💳', '💎', '🔧', '🔨', '🔑', '🚪', '🛋️', '🛏️', '🧸', '🛒', '🎁', '🎈', '🎀', '🎉', '🎊', '✉️', '📦', '📁', '📅', '📌', '📎', '✂️', '✏️', '🖊️', '🔒', '🔓'],
  },
  {
    id: 'symbols',
    label: 'Symbols',
    icon: '❤️',
    ranges: [
      [0x1f493, 0x1f4a2],
      [0x1f7e0, 0x1f7eb],
    ],
    extras: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '✅', '❌', '❗', '❓', '💯', '💢', '💤', '🎵', '🎶', '➕', '➖', '➗', '✖️', '♾️', '💲', '©️', '®️', '™️', '🔴', '🟠', '🟡', '🟢', '🔵', '🟣', '⚫', '⚪', '🟤', '🔺', '🔻', '🔸', '🔹', '🔶', '🔷', '⬛', '⬜', '🔈', '🔇', '🔉', '🔊', '🔔', '🔕', '💬', '💭'],
  },
  {
    id: 'flags',
    label: 'Flags',
    icon: '🏁',
    ranges: [],
    extras: [
      '🏁', '🚩', '🎌', '🏴', '🏳️', '🏳️‍🌈', '🏳️‍⚧️', '🏴‍☠️', '🇮🇳', '🇺🇸', '🇬🇧', '🇨🇦', '🇦🇺', '🇩🇪', '🇫🇷', '🇯🇵', '🇨🇳', '🇰🇷', '🇧🇷', '🇲🇽',
      '🇪🇸', '🇮🇹', '🇷🇺', '🇸🇦', '🇦🇪', '🇸🇬', '🇲🇾', '🇹🇭', '🇮🇩', '🇵🇭', '🇻🇳', '🇧🇩', '🇵🇰', '🇱🇰', '🇳🇵', '🇧🇹', '🇿🇦', '🇳🇬', '🇪🇬', '🇰🇪',
      '🇳🇿', '🇮🇪', '🇳🇱', '🇧🇪', '🇨🇭', '🇸🇪', '🇳🇴', '🇩🇰', '🇫🇮', '🇵🇱', '🇺🇦', '🇹🇷', '🇬🇷', '🇵🇹', '🇦🇷', '🇨🇱', '🇨🇴', '🇵🇪', '🇪🇺', '🇺🇳',
    ],
  },
];

function fromRanges(ranges) {
  const out = [];
  for (const [a, b] of ranges) {
    for (let cp = a; cp <= b; cp++) {
      const s = String.fromCodePoint(cp);
      if (/\p{Extended_Pictographic}/u.test(s)) out.push(s);
    }
  }
  return out;
}

const built = cats.map((c) => {
  // Drop accidental latin/hangul placeholders from extras
  const extras = c.extras.filter((e) => !/[A-Za-z\uAC00-\uD7A3]/.test(e));
  const set = new Set([...fromRanges(c.ranges), ...extras]);
  return { id: c.id, label: c.label, icon: c.icon, emojis: [...set] };
});

const dir = dirname(fileURLToPath(import.meta.url));
const out = join(dir, '../src/modules/engagement/emoji-data.ts');
const ts = `/** Curated emoji sets by category (WhatsApp-style) for the wish composer. */
export const WISH_EMOJI_CATEGORIES = ${JSON.stringify(built, null, 2)} as const;

export type WishEmojiCategoryId = (typeof WISH_EMOJI_CATEGORIES)[number]['id'];
`;
writeFileSync(out, ts);
console.log(built.map((c) => `${c.id}:${c.emojis.length}`).join(', '));
