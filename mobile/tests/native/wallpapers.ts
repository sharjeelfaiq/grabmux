import { TONES, type Tones } from '../../modules/grabmux-engine/tones'

/**
 * What Android makes of fifteen wallpapers, in the order of TONES. Calculated with version 0.4.0 of Google's
 * @material/material-color-utilities, and with each of the ways that Android offers for it, from strong colours to grey.
 */
const WALLPAPERS = {
  red: 'ffdad5 ffb4aa 73342c 3b0906 fffbff ffedea f1dedc 504442 392e2c 231918 f5ddda d8c2be a08c89 84726f 6b5a58 534341',
  orange:
    'ffdbc8 ffb68a 743500 321300 fffbff ffede5 f8ddd0 554339 3d2d24 261910 fbdccc dec1b1 a68b7d 897163 705a4d 574236',
  yellow:
    'fae287 ddc66e 544600 221b00 fffbff f7f0e2 e9e2d4 4a473d 333027 1e1b13 eae2cf cdc6b4 969080 7b7666 635e50 4b4739',
  strong:
    'ffdf9a f8be00 5a4300 251a00 fffbff fdefd8 eee1ca 4e4635 373020 211b0d f0e1c5 d3c5aa 9c8f77 81755e 685d47 4f4631',
  lime: 'ffd9de ffb2be 75303f 3d0416 f9fef1 edf3e6 dfe4d8 43483f 2c3229 181d15 dbe6d2 bfcab7 899483 6e7969 576152 3f4a3b',
  green:
    'b8f0b8 9dd49e 1e5027 002108 fafef5 eef2e9 e0e4db 434842 2d322c 181d18 dee5d9 c1c9be 8c9389 71786f 596057 424940',
  teal: '74f8e5 53dbc9 005048 00201c fcfcfc f1f1f1 e2e2e2 474747 303030 1b1b1b e2e2e2 c6c6c6 919191 767676 5e5e5e 474747',
  cyan: '9fefff 00daf5 004e59 001f24 f7fdff e6f3f6 d8e5e8 3c494c 263235 111d20 d4e6ea b8cacd 839497 68797d 516165 3a494d',
  blue: 'd8e2ff adc7ff 2a4678 001a41 fefbff f0f0f7 e2e2e9 45474c 2f3036 1a1b20 e1e2ec c4c6d0 8e9099 73767e 5c5e66 44474f',
  indigo:
    'bee9ff 68d3ff 004d64 001f2a fefbff f0effe e2e1ef 454651 2f303a 1a1b25 e0e1f9 c3c5dd 8d8fa6 72758a 5b5d72 434659',
  purple:
    'f0dbff deb7ff 6900b2 2c0050 fffbff f9edfc eadfed 4b4450 342e39 1f1923 ebdef0 cec2d4 988d9d 7c7382 645b6a 4c4452',
  pink: 'c4e7ff 85cffa 004c69 001e2c fffbff ffeced f3dddf 524345 3a2d2e 24181a fbdbde debfc2 a58a8d 897072 70585b 574144',
  brown:
    'ffdbcf ebbcac 603f33 2e150b fffbff f8efec e9e1de 4b4644 342f2e 1e1b1a f1dfd9 d4c3bd 9d8d88 81736e 695b57 504440',
  sand: 'f1e0c5 d4c5aa 504531 231a0a fffbff f6f0eb e7e1dd 494643 32302d 1d1b19 e7e1dd cbc6c1 94908c 797572 615e5a 494643',
  grey: 'e2e2e2 c6c6c6 474747 1b1b1b fcfcfc f1f1f1 e2e2e2 474747 303030 1b1b1b e2e2e2 c6c6c6 919191 767676 5e5e5e 474747',
}

export const wallpapers = Object.fromEntries(
  Object.entries(WALLPAPERS).map(([name, line]) => {
    const tones = line.split(' ').map((colour, index) => [TONES[index], `#${colour}`])
    return [name, Object.fromEntries(tones) as Tones]
  }),
)
