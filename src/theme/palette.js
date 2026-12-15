// Existing charts and dashboards use many shades for the same roles. Match only
// inventoried literals. New styles can use the tokens or light-dark() directly.
const palette = {
  '006589': `457a9f 55deff 86d3f8 87c7ff 8fc5ff 9cd8ff`,
  '14653c': `688747 85b858 95b9a2 9cbe80 afff6d b4fa6b b6fb64 b8f57c bbff79 bbff80 bcfb80 bdf884 bdf982
    bdfa83 bdff81 bffa79 c0fa85 c3dfab c4fa90 d1ffa5 d3ecbd d8ffac d9ffa9 e3ecd9 e8efd9 f1f5f1`,
  '162237': `d9e2ef d9e3f1 dae2f0 dbe1ec dce4ef dce5f0 dce5f3 dee3ec dfe3ed dfe4ec dfe5f2 dfe7f7 e0e5f1
    e0e6f0 e0e6f4 e1e6f0 e1e6f4 e1e7f2 e1e8f4 e1e9fa e2e7f2 e2e8f4 e3e7ed e3eaf6 e4e9f2 e4e9f3
    e4e9f4 e4ebf6 e5e8f4 e5e9f1 e5e9f4 e6eaf2 e6ebf4 e6ecf9 e6edf9 e7eaf0 e7ebf8 e7ecf6 e7edf5
    e7edf7 e8ebee e8ebf3 e8ecf5 e8eef8 e9edf6 e9eef8 ebeff5 ebeff7 ebf1fa ecefff ecf0f8 edf1fa
    edf2fb edf2fc edf2fe eee eef0f6 eef1f7 eef2f8 eef2fa eef3fb eef3fc eef3ff eff3ff f0f3f8
    f0f3fa f1f3f8 f1f3fa f1f3fc f1f4fe f1f5ff f2f5fc f3f5fd fafafa fff ffffff`,
  '29384f': `bfcbdb bfcbdf c0cbdb c3ccdb c3cce0 c3cddf c4cbd7 c4cfe1 c5ccdb c5cfdf c6cddd c6cedd c6cfdc
    c6cfdd c6cfe0 c6d1e4 c7cfdf c7cfe0 c7d0de c9d1df cad5e7 cdd5e5 cdd9e7 ced5e1 d0d7e3 d3dae6
    d3dae7 d3deec d4ddea d4deed d5dbe7 d5dce7 d5dcec d7dce5 d7deea d7deec d7dfee d7dfef d8dce6
    d8dfe9 d8dfeb d9dfea`,
  '404e66': `a9b5ce aab5c7 aab5c8 aab6cb abb5c7 abb6ca acb6c8 adb8cc afb6c5 b1bbcc b4bfd2 b4c2d6 b5bed1
    b5bfd1 b6c0d0 b6c1d5 b7c1d2 b7c1d3 b7c3d6 b8c5dc b9c3d5 b9c9e6 bac4d6 bac6db bcc5d5 bec7dc
    bec8d9 bec8db bec9dc bec9dd c1cad8 c3cade`,
  '526179': `546175 546277 5c6779 647085 65728a 687387 697385 69788f 727e93 808ca1 8492ac 8493ad 8590a3
    8995a8 8995aa 909bad 94a3b8 96a5bf 9aa8c2 9ba4b5 9ba5b7 9caabe 9caaff 9daac1 a0abc1 a3aec2
    a4aebe a5afc3 a7b3c6 a7b3c9`,
  '5b3ca6': `a59bdc ad9bfd af8aff b29afa b29bff b694ff b69cff b7a3ef b7ade8 bba8f1 bbacff bca5ff bea8ff
    bf9fff c0aaff c1abff c1acff c2aeff c3adff c3aeff c3b0ff c5b2ff c5b3ff c6aafb c7acff c7afff
    c7b5ff c9b5ff c9b8ff cbb0ff cbbaff ccb5ff cebcff d1c5f7 d3c3ff d3c8f3 d5c7ff d6b7ff dacafa
    ded6fa e3ddfe e8e3fc eeeaff`,
  '7caa8c': `284716 304038 425636 495d38 506c3b 516b38 516e3a 526c43 52723d 53713d 54743d 556b43`,
  '904600': `f4c38e f6af76 f6cc92 f9b578 fac18c fbce86 ffbd93 ffc17d ffc190 ffc265 ffc381 ffc493 ffc992
    ffcb82 ffcb8a ffcc89 ffd187 ffd18d ffd392 ffda84`,
  '93a1b5': `434d60 444b58 454c57 475265 485266 485269 495162 495263 495268 4b546b 565e71`,
  'b23823': `efc29c faa285 fda891 ff9175 ff9b83 ffa089 ffa08a ffa187 ffa488 ffa48b ffa48c ffa78f ffa88b
    ffab91 ffab95 ffac91 ffad8b ffad9d ffae94 ffb19a ffb397 ffb6a7 ffbfa2`,
  'c4cedc': `2d3443 303442 303444 303543 303747 303845 303846 313744 313846 323745 323a4a 323b48 333946
    333947 333a47 333c49 343946 343b48 343b49 343c4b 353c48 353d49 353d4c 363e50 38404e 384151
    3a4252 3b4355 3c4353`,
  'd6dfea': `242c39 252d3b 262c38 262c39 262d3b 272e3d 282c37 282d38 282f3e 282f40 292e3b 292f3b 29303b
    29303d 293044 29313e 2b303d 2b3240`,
  'e2e8f1': `202630 202632 202733 212635 222734 222735 222834 222836 222935 232836 232937 232938 232939
    242835 242934 242a35 242a36 252938 252b35 252b38`,
  'e5f4e7': `161e1c 182017 18201d 18221b 19221b 19251c 1a231e 1b2221 1b241f 1b251e 1c2320 1d281d 202b22
    202b23 222c22 243126 243422 253224 263528 27362c 28301f 293920`,
  'edf1f7': `171c26 171d2f 181c25 181d28 191e27 191e28 191e29 191e2a 191f29 1a1c29 1a1e2b 1a1f2a 1a202b
    1b1e2b 1b202b 1b212a 1b2227 1b222d 1b222e 1c212c 1c222d 1c2330`,
  'eee9ff': `211e31 22202f 242237 282239 29253d 2b2a3c 302942 33304e 35314a 675e80`,
  'f4f6fa': `0a0c11`,
  'f6f8fc': `080a0f 080b10 080b11 090c12 0a0d13 0a0e14 0a0e15 0b0e14 0b0e15 0b0f15 0b0f16 0c0f15 0c0f16
    0c1016 0c1017 0c1018 0d1016 0d1017 0d1018 0d1019 0d1119 0e1118 111`,
  'f9eae4': `241e1f 34281f 392722 3a282a 402b2a 43391f`,
  'f9fafe': `0f121a 10131a 10131b 10141d 101522 11141d 11151c 12161e 131721 131823 131a1d 141522 141720
    14181f 141821 141923 141a24 151923 151a22 161a25`,
  'ffffff': `080e14 0e1016 10141b 10141c 10150b 101518 11151d 11151e 111a0a 12151c 12151d 13200c 141d0e
    141d13 15200c 15200f 152108`,
}
const tones = new Map(Object.entries(palette).flatMap(([light, colors]) =>
  colors.split(/\s+/).map(dark => [dark, light])))

export function themeValue(value) {
  if (value.includes('light-dark(')) return value
  return value.replace(/url\([^)]*\)|"[^"]*"|'[^']*'|#([a-f\d]{6}|[a-f\d]{3})([a-f\d]{2})?\b|\bwhite\b/gi,
    (literal, hex, alpha = '') => {
      const color = literal.toLowerCase() === 'white' ? 'fff' : hex?.toLowerCase()
      const light = tones.get(color)
      return light ? 'light-dark(#' + light + alpha + ', ' + literal + ')' : literal
    })
}

export const themeStyles = {
  postcssPlugin: 'qwentum-legacy-palette',
  Once(root, { result }) {
    const file = (result.opts.from ?? '').replaceAll('\\', '/')
    if (!file.includes('/src/') || file.includes('/node_modules/') || file.includes('/src/theme/')) return
    root.walkDecls(declaration => {
      declaration.value = themeValue(declaration.value)
    })
  },
}
