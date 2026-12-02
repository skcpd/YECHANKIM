// 도트 그림 데이터. 한 글자가 한 픽셀이고, '.' 은 투명입니다.
// palette 의 글자에 색을 정합니다. 게임이 시작할 때 이 격자를 이미지로 만들어 씁니다.
// 그림 크기(격자 칸 수)는 자유롭게 바꿔도 되며, 게임 속 크기(충돌 범위)에 맞춰 정수 배로 확대됩니다.
window.GAME_SPRITES = {
  // 마법사: 오른쪽을 보고 있음(왼쪽으로 움직이면 뒤집음)
  player: {
    palette: { H: 0x4a2f8f, h: 0x9b7bff, b: 0xffd166, s: 0xffd8b0, e: 0x1b1530, r: 0x7a52d6, R: 0x4a2f8f, t: 0x8b5a2b, o: 0x7fd3ff, w: 0xffffff },
    rows: [
      '......H........',
      '.....HHh.......',
      '....HHhhh....o.',
      '...HHHhhhh..owo',
      '..bbbbbbbbb..o.',
      '....sssssss..t.',
      '....sesssse..t.',
      '....sssssss..t.',
      '...rrrrrrrr..t.',
      '..rrRrrrrRrrst.',
      '..rrRrrrrRrr.t.',
      '..rrRrrrrRrr.t.',
      '..rrrrrrrrrr.t.',
      '...RR....RR....',
      '...............',
    ],
  },

  // 기본형: 초록 슬라임
  'enemy-basic': {
    palette: { g: 0x2f8f4e, G: 0x5fd17a, l: 0xa8f0b8, w: 0xffffff, k: 0x1b1530, m: 0x1b1530 },
    rows: [
      '.............',
      '.....ggg.....',
      '...ggGlGgg...',
      '..gGGllGGGg..',
      '.gGGGGGGGGGg.',
      '.gGwkGGGwkGg.',
      'gGGwkGGGwkGGg',
      'gGGGGGGGGGGGg',
      'gGGGGmmmGGGGg',
      'gGGGGGGGGGGGg',
      '.gGGGGGGGGGg.',
      '..ggggggggg..',
      '.............',
    ],
  },

  // 돌진형: 뿔 달린 주황 임프
  'enemy-charger': {
    palette: { o: 0xb85c12, O: 0xffa94d, w: 0xff4d4d, k: 0x1b1530, y: 0xffffff },
    rows: [
      '.o........o.',
      '.oo......oo.',
      '..oOOOOOOo..',
      '..OOOOOOOO..',
      '.OOwkOOwkOO.',
      '.OOOOOOOOOO.',
      '.OOkyykyykO.',
      '..OOkkkkOO..',
      '..OOOOOOOO..',
      '.OO.OOOO.OO.',
      '.o........o.',
      '............',
    ],
  },

  // 단단한 형: 보라 돌 골렘
  'enemy-tank': {
    palette: { P: 0x3d3280, p: 0x8c7ae6, l: 0xb9adf5, w: 0xffe066, k: 0x1b1530, m: 0x2a1f55 },
    rows: [
      '...PPPPPP...',
      '..PplppppP..',
      '.PpllppppPP.',
      '.PpwkppwkpP.',
      'PPpppppppppP',
      'PppPPPPPPppP',
      'PpPmmmmmmPpP',
      'PppPPPPPPppP',
      'PPpppppppppP',
      '.PPpppppppP.',
      '..PPP..PPP..',
      '..PP....PP..',
    ],
  },

  // 중간 보스: 저주받은 골렘(분홍 돌, 금이 간 몸)
  'enemy-midboss': {
    palette: { M: 0x7a1d4f, m: 0xe84393, l: 0xff8cc0, c: 0x4a0f2f, w: 0xffffff, k: 0x1b1530, y: 0xffd166 },
    rows: [
      '...MMMMMMMMM...',
      '..MmmlmmmmmmM..',
      '.MmlmMmmmcMmmM.',
      '.MmwwkmmmwwkmM.',
      '.MmwwkmcmwwkmM.',
      '.MmmmmmcmmmmmM.',
      'MMmmMMMMMMMmmMM',
      'MmmMyyyyyyyMmmM',
      'MmmMMMMMMMMMmmM',
      'MmmmmcmmmmmmmmM',
      '.MMmmmcmmmmmMM.',
      '..MmmMMMMMmmM..',
      '..MmM.....MmM..',
      '.MMM.......MMM.',
      '...............',
    ],
  },

  // 보스: 어둠의 대마녀(검붉은 로브와 모자, 붉은 눈)
  'enemy-boss': {
    palette: { K: 0x3a0b26, k: 0x9b1d5a, p: 0xff4dd2, G: 0xffd166, S: 0xc9b6d9, r: 0xff2a2a, m: 0x2a0a1a },
    rows: [
      '.......KK.......',
      '......KKKk......',
      '.....KKpKkK.....',
      '....KKKKKKkK....',
      '..GGGGGGGGGGGG..',
      '....SSSSSSSS....',
      '....SrrSSrrS....',
      '....SSSSSSSS....',
      '...KKSSmmSSKK...',
      '..KKKKKpKKKKKK..',
      '.KKKkKKKKKKkKKK.',
      '.KKkKKKKKKKKkKK.',
      'KKKkKKKKKKKKKkKK',
      'KKKKKKKKKKKKKKKK',
      '.KK.KKK..KKK.KK.',
      '................',
    ],
  },

  // 마법탄
  bolt: {
    palette: { y: 0xffb020, W: 0xfff7c2 },
    rows: [
      '..yy..',
      '.yWWy.',
      'yWWWWy',
      'yWWWWy',
      '.yWWy.',
      '..yy..',
    ],
  },

  // 회전 구체
  orbit: {
    palette: { b: 0x3a8fd0, B: 0x7fd3ff, W: 0xffffff },
    rows: [
      '...bbb...',
      '..bBBBb..',
      '.bBWWBBb.',
      'bBWWBBBBb',
      'bBWBBBBBb',
      'bBBBBBBBb',
      '.bBBBBBb.',
      '..bBBBb..',
      '...bbb...',
    ],
  },

  // 경험치 보석
  orb: {
    palette: { c: 0x2a6fb0, C: 0x6cc4ff, W: 0xffffff },
    rows: [
      '..c..',
      '.cCc.',
      'cCWCc',
      '.cCc.',
      '..c..',
    ],
  },

  // 서리 파편
  frost: {
    palette: { i: 0x5aa9e6, I: 0xdff4ff },
    rows: [
      '..i...',
      '.iIi..',
      'iIIIi.',
      '.iIIIi',
      '..iIi.',
      '...i..',
    ],
  },

  // 보스 탄
  shot: {
    palette: { p: 0xb0167a, P: 0xff4dd2, W: 0xffffff },
    rows: [
      '..pppp..',
      '.pPPPPp.',
      'pPPWWPPp',
      'pPWWPPPp',
      'pPPPPPPp',
      'pPPPPPPp',
      '.pPPPPp.',
      '..pppp..',
    ],
  },

  // 상자
  chest: {
    palette: { b: 0x5a3416, B: 0x8b5a2b, l: 0xb07a42, y: 0xffd166, k: 0x3a2410 },
    rows: [
      '..bbbbbbbbbb..',
      '.bBlllllllllb.',
      'bBBBBBBBBBBBBb',
      'yyyyyyyyyyyyyy',
      'bBBBBBykyBBBBb',
      'bBBBBBykyBBBBb',
      'bBBBBBBBBBBBBb',
      'bBBBBBBBBBBBBb',
      'bBBBBBBBBBBBBb',
      'bbbbbbbbbbbbbb',
    ],
  },
};
