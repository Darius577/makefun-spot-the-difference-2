// FAKEFRAME — every scale number in the title, the dossier and the
// gallery map is computed from this file and nowhere else, so the
// claim and the generator can never drift apart.
//
// The premise: a forger works the museum at night. Every gallery
// hangs two versions of one painting — the ORIGINAL on the left,
// last night's FORGERY on the right. The forger is brilliant and
// careless in exactly fourteen ways. You are the night authenticator:
// find every tell before the alarm sweep reaches the room.

export const GAME_NAME = 'FAKEFRAME';
export const TAGLINE = 'one painting in every gallery is fake — find the forger\u2019s tells';

// The fourteen tells. Each painting uses distinct tells, so a player
// learns to read a forgery the way a conservator reads craquelure.
export const TELLS = [
  { id: 'vanish',  name: 'Painted Out',   blurb: 'the forger simply left it out' },
  { id: 'appear',  name: 'Painted In',    blurb: 'an extra thing that was never there' },
  { id: 'recolor', name: 'Wrong Pigment', blurb: 'same shape, a pigment the master never owned' },
  { id: 'resize',  name: 'Wrong Scale',   blurb: 'copied too big, or too small' },
  { id: 'shift',   name: 'Moved',         blurb: 'it stands where the master never put it' },
  { id: 'flip',    name: 'Mirrored',      blurb: 'the forger worked from a mirror' },
  { id: 'tilt',    name: 'Leaning',       blurb: 'the copy leans like wet canvas' },
  { id: 'pattern', name: 'Overworked',    blurb: 'stripes and spots the original never had' },
  { id: 'glow',    name: 'Lit Wrong',     blurb: 'a light burning that should be dark — or the reverse' },
  { id: 'twin',    name: 'Doubled',       blurb: 'one became two under the brush' },
  { id: 'outline', name: 'Heavy Outline', blurb: 'a cartoon outline the master never drew' },
  { id: 'fade',    name: 'Washed Out',    blurb: 'thin paint, already fading' },
  { id: 'crackle', name: 'Fake Craquelure', blurb: 'cracks baked in to fake the age' },
  { id: 'gild',    name: 'Too Much Gold', blurb: 'gilded to impress, and it shows' },
];

// Eighteen galleries. Each is a school of painting with its own
// palette, wall colour and cast of motifs in three bands of the
// canvas: sky, middle distance, foreground. `water` galleries get a
// reflective foreground band instead of ground.
export const GALLERIES = [
  { id: 'seascape', name: 'Seascapes', wall: '#1c2b3a', sky: ['#2b4a7a', '#f2a65a'], hill: '#35506e', ground: '#27435f', water: '#1d4e5f', accent: '#ffd98a',
    skyKinds: ['sun', 'cloud', 'bird', 'kite'], midKinds: ['lighthouse', 'house', 'pine', 'lamp'],
    foreKinds: ['boat', 'wave', 'buoy', 'crate', 'gull'] },
  { id: 'pastoral', name: 'Pastorals', wall: '#2e3a26', sky: ['#7fb2d9', '#f7e3b0'], hill: '#5d8a5a', ground: '#4a7a4c', accent: '#fff3c4',
    skyKinds: ['sun', 'cloud', 'bird', 'balloon'], midKinds: ['house', 'pine', 'windmill', 'tower'],
    foreKinds: ['tree', 'fence', 'flower', 'mushroom', 'cat', 'lamp'] },
  { id: 'nocturne', name: 'Nocturnes', wall: '#241f38', sky: ['#1d2340', '#5a3a6e'], hill: '#2c2a4a', ground: '#3a3358', accent: '#ffb35c',
    skyKinds: ['moon', 'star', 'lantern', 'bird'], midKinds: ['stall', 'house', 'tower', 'lamp'],
    foreKinds: ['crate', 'lantern', 'umbrella', 'cat', 'flower', 'stool'] },
  { id: 'desert', name: 'Desert School', wall: '#4a3520', sky: ['#e8a34e', '#f7d9a0'], hill: '#d9a05b', ground: '#c98f45', water: '#3a9a8c', accent: '#fff0c0',
    skyKinds: ['sun', 'cloud', 'bird'], midKinds: ['palm', 'tent', 'rock', 'cactus'],
    foreKinds: ['cactus', 'rock', 'flower', 'jar', 'cat', 'palm'] },
  { id: 'winter', name: 'Winter Rooms', wall: '#33404e', sky: ['#a8c4de', '#eef4fa'], hill: '#cfe0ee', ground: '#e8f1f8', accent: '#ffffff',
    skyKinds: ['moon', 'cloud', 'star', 'bird'], midKinds: ['house', 'pine', 'lamp', 'tower'],
    foreKinds: ['snowman', 'pine', 'fence', 'mushroom', 'cat', 'lantern'] },
  { id: 'coral', name: 'Coral Studies', wall: '#17383e', sky: ['#3a8ab5', '#bfe8dd'], hill: '#2a7a8c', ground: '#f0dcb0', water: '#1f7a94', accent: '#ffe9a8',
    skyKinds: ['sun', 'cloud', 'gull', 'kite'], midKinds: ['palm', 'lighthouse', 'rock', 'umbrella'],
    foreKinds: ['shell', 'boat', 'wave', 'fish', 'crab', 'buoy'] },
  { id: 'harvest', name: 'Harvest Wing', wall: '#42301e', sky: ['#d98a5a', '#f7e0b0'], hill: '#a86a3a', ground: '#8a5a30', accent: '#ffd98a',
    skyKinds: ['sun', 'cloud', 'bird', 'kite'], midKinds: ['tree', 'house', 'windmill', 'fence'],
    foreKinds: ['pumpkin', 'mushroom', 'crate', 'cat', 'flower', 'stool'] },
  { id: 'festival', name: 'Festival Hall', wall: '#331d3d', sky: ['#2a1e4a', '#7a3a5e'], hill: '#3a2a5e', ground: '#46356e', water: '#2a3a6e', accent: '#ffcf7a',
    skyKinds: ['moon', 'star', 'lantern', 'balloon'], midKinds: ['pagoda', 'bridge', 'lamp', 'tree'],
    foreKinds: ['lantern', 'boat', 'wave', 'flower', 'cat', 'umbrella'] },
  { id: 'astronomy', name: 'Astronomy Room', wall: '#1a2138', sky: ['#141c3a', '#3a4a7a'], hill: '#2c3a5e', ground: '#243254', accent: '#cfe4ff',
    skyKinds: ['moon', 'star', 'star', 'bird'], midKinds: ['observatory', 'pine', 'tower', 'lamp'],
    foreKinds: ['pine', 'rock', 'tent', 'lantern', 'cat', 'mushroom'] },
  { id: 'canal', name: 'Canal Paintings', wall: '#2b3542', sky: ['#5a708c', '#a8bccc'], hill: '#4a5e72', ground: '#54687c', water: '#3a5a72', accent: '#ffe2a0',
    skyKinds: ['cloud', 'cloud', 'bird', 'lamp'], midKinds: ['house', 'bridge', 'lamp', 'tower'],
    foreKinds: ['boat', 'wave', 'umbrella', 'cat', 'crate', 'buoy'] },
  { id: 'meadow', name: 'Meadow Wing', wall: '#2f422a', sky: ['#8ec9e8', '#fdf3c8'], hill: '#7ab56a', ground: '#5f9e52', accent: '#fff7d0',
    skyKinds: ['sun', 'cloud', 'kite', 'balloon', 'bird'], midKinds: ['tree', 'windmill', 'house', 'fence'],
    foreKinds: ['flower', 'mushroom', 'umbrella', 'cat', 'stool', 'jar'] },
  { id: 'clockwork', name: 'Clockwork Gallery', wall: '#382a3e', sky: ['#4a3a5e', '#c47a4e'], hill: '#5e4a6e', ground: '#4e3e5e', accent: '#ffd98a',
    skyKinds: ['moon', 'cloud', 'balloon', 'star'], midKinds: ['clocktower', 'house', 'windmill', 'tower'],
    foreKinds: ['lamp', 'crate', 'cat', 'fence', 'jar', 'stool'] },
  { id: 'volcano', name: 'Volcano Room', wall: '#3d2126', sky: ['#5e2430', '#e8845a'], hill: '#6e3440', ground: '#4a2830', water: '#7a3a2e', accent: '#ffc46b',
    skyKinds: ['sun', 'cloud', 'bird', 'star'], midKinds: ['volcano', 'pine', 'rock', 'tower'],
    foreKinds: ['rock', 'crate', 'lantern', 'cat', 'jar'] },
  { id: 'bamboo', name: 'Bamboo Scrolls', wall: '#22382c', sky: ['#bfe3d0', '#f2f7e0'], hill: '#5e9e78', ground: '#3f7a58', water: '#4a8a7a', accent: '#fff8d0',
    skyKinds: ['sun', 'cloud', 'bird', 'kite'], midKinds: ['pagoda', 'bridge', 'pine', 'house'],
    foreKinds: ['bamboo', 'rock', 'lantern', 'cat', 'flower'] },
  { id: 'arctic', name: 'Arctic Wing', wall: '#26384a', sky: ['#2a4a6e', '#a8d8e8'], hill: '#7ab0cc', ground: '#dceef6', water: '#3a7a9e', accent: '#b8f0e0',
    skyKinds: ['moon', 'star', 'cloud', 'bird'], midKinds: ['iceberg', 'pine', 'tent', 'lighthouse'],
    foreKinds: ['penguin', 'iceberg', 'rock', 'lantern', 'crate'] },
  { id: 'vineyard', name: 'Vineyard Hall', wall: '#3a2c34', sky: ['#e8b07a', '#fbe8c8'], hill: '#8a7a4a', ground: '#6e5e34', accent: '#ffe0a8',
    skyKinds: ['sun', 'cloud', 'bird', 'balloon'], midKinds: ['house', 'tree', 'windmill', 'fence'],
    foreKinds: ['barrel', 'crate', 'flower', 'cat', 'jar', 'stool'] },
  { id: 'harbour', name: 'Harbour Lights', wall: '#1e2e42', sky: ['#24365e', '#e07a4e'], hill: '#2f4460', ground: '#22364e', water: '#1a4258', accent: '#ffd98a',
    skyKinds: ['moon', 'star', 'cloud', 'gull'], midKinds: ['lighthouse', 'house', 'tower', 'lamp'],
    foreKinds: ['boat', 'wave', 'buoy', 'lantern', 'gull', 'crate'] },
  { id: 'garden', name: 'Garden Room', wall: '#2c3d2a', sky: ['#a8d8b8', '#fdf6d8'], hill: '#6eaa6a', ground: '#4e8a4c', water: '#5eaa9e', accent: '#fff2b8',
    skyKinds: ['sun', 'cloud', 'bird', 'kite'], midKinds: ['tree', 'house', 'bridge', 'lamp'],
    foreKinds: ['flower', 'mushroom', 'cat', 'umbrella', 'jar', 'stool'] },
];

// Six nights per gallery. The forger gets bolder: night n hides
// 6+n tells, so one gallery holds 6+7+8+9+10+11 = 51 tells and the
// whole museum holds 18 x 51 = 918. The alarm sweep gets faster too.
export const NIGHTS = ['First Night', 'Second Night', 'Third Night', 'Fourth Night', 'Fifth Night', 'The Last Night'];
export const PAINTING_COUNT = GALLERIES.length * NIGHTS.length; // 108

export function tellsForNight(night) { return 6 + night; }
export function totalTells() {
  return GALLERIES.length * NIGHTS.reduce((sum, _n, i) => sum + tellsForNight(i), 0);
}
export function secondsForNight(night) { return 190 - night * 16; } // 190 .. 110

export function paintingInfo(index) {
  const gallery = GALLERIES[Math.floor(index / NIGHTS.length) % GALLERIES.length];
  const night = index % NIGHTS.length;
  return {
    index,
    gallery,
    night,
    nightName: NIGHTS[night],
    title: `${gallery.name} — ${NIGHTS[night]}`,
    tells: tellsForNight(night),
    seconds: secondsForNight(night),
  };
}

export function titleLine() {
  return `${GAME_NAME} — ${TAGLINE} · ${PAINTING_COUNT} paintings · ` +
    `${GALLERIES.length} galleries · ${TELLS.length} tells · ` +
    `${totalTells()} differences`;
}
