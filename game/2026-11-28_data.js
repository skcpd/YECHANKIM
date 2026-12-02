// 게임 수치 데이터. 수치를 바꿀 때는 이 파일만 고칩니다.
// 기준 문서: docs/features/*/2026-11-28_design.md
// 같은 방식의 적·마법·계약은 아래 목록에 항목을 추가해 늘립니다.
window.GAME_DATA = {
  // 시작 화면에 쓰는 게임 제목(확정). 브라우저 탭 제목은 2026-11-28_index.html 의 <title> 에 따로 있습니다.
  title: {
    name: '마녀의 계약서',
    tagline: '강한 힘에는 대가가 따른다',
  },

  player: {
    maxHp: 100,          // HP
    speed: 180,          // px/s
    invincibleSec: 0.8,  // 피격 후 무적 시간(초)
    radius: 14,          // 충돌 반경(px)
    color: 0x9b7bff,
  },

  input: {
    dragDeadzone: 10,    // 이 거리(px)보다 짧은 드래그는 무시
  },

  ui: {
    pickDelaySec: 0.5,   // 선택 화면이 열린 뒤 이 시간 동안은 누를 수 없음
  },

  // 공격 마법(메인 무기). 판을 시작할 때 하나를 고릅니다(Lv 1).
  // '메인 무기 강화' 계약으로 levels[레벨-1] 의 값이 위 기본값을 덮어씁니다(최대 Lv 4).
  spells: {
    bolt: {
      name: '마법탄',
      desc: '가장 가까운 적에게 발사',
      damage: 10,
      cooldownSec: 0.8,  // 발사 주기(초)
      range: 350,        // 사거리(px)
      speed: 520,        // 탄 속도(px/s)
      radius: 5,
      count: 1,          // 한 번에 쏘는 탄 수(각각 다른 적에게)
      color: 0xffe066,
      levels: [
        {},
        { damage: 13, cooldownSec: 0.7 },
        { damage: 15, cooldownSec: 0.65, count: 2 },
        { damage: 18, cooldownSec: 0.6, count: 3 },
      ],
    },
    orbit: {
      name: '회전 구체',
      desc: '주위를 도는 구체가 닿은 적을 공격',
      damage: 8,
      count: 2,          // 구체 개수
      orbitRadius: 70,   // 마법사로부터의 거리(px)
      degPerSec: 200,    // 회전 속도(도/초)
      rehitSec: 0.5,     // 같은 적을 다시 때리기까지(초)
      radius: 8,
      maxSizeMul: 2,     // 마법 크기 계약으로 구체가 커지는 최대 배율
      color: 0x7fd3ff,
      levels: [
        {},
        { damage: 10, count: 3 },
        { damage: 12, count: 3, orbitRadius: 80 },
        { damage: 14, count: 4, orbitRadius: 85 },
      ],
    },
    nova: {
      name: '주변 폭발',
      desc: '주기적으로 주변의 모든 적을 공격',
      damage: 15,
      cooldownSec: 2.0,
      radius: 110,       // 폭발 반경(px)
      color: 0xff8a5c,
      levels: [
        {},
        { damage: 19, cooldownSec: 1.8, radius: 120 },
        { damage: 23, cooldownSec: 1.7, radius: 130 },
        { damage: 28, cooldownSec: 1.5, radius: 140 },
      ],
    },
  },

  // 보조무기. 레벨업 때 '보조무기 계약'으로 얻고, 같은 계약을 다시 고르면 다음 레벨이 됩니다(최대 3).
  // 공격력·공격 주기·마법 크기 계약이 모두 적용됩니다.
  subWeapons: {
    chain: {
      name: '번개 사슬',
      color: 0xfff36b,
      levels: [ // chains: 한 번에 맞히는 적 수, chainRange: 다음 적으로 튀는 거리(px)
        { id: 'chain', damage: 12, cooldownSec: 2.0, range: 320, chainRange: 150, chains: 3 },
        { id: 'chain', damage: 16, cooldownSec: 1.8, range: 320, chainRange: 150, chains: 4 },
        { id: 'chain', damage: 20, cooldownSec: 1.6, range: 340, chainRange: 160, chains: 5 },
      ],
    },
    frost: {
      name: '서리 파편',
      color: 0xbfe6ff,
      levels: [ // count 방향으로 관통 파편 발사. slow: 둔화 비율, slowSec: 둔화 시간
        { id: 'frost', damage: 6, cooldownSec: 1.6, count: 3, speed: 380, range: 300, slow: 0.4, slowSec: 1.5 },
        { id: 'frost', damage: 8, cooldownSec: 1.5, count: 4, speed: 380, range: 300, slow: 0.45, slowSec: 1.5 },
        { id: 'frost', damage: 10, cooldownSec: 1.4, count: 5, speed: 380, range: 320, slow: 0.5, slowSec: 1.8 },
      ],
    },
    flame: {
      name: '화염 장판',
      color: 0xff7a3d,
      levels: [ // 서 있던 자리에 radius 크기 불길을 durationSec 동안 남기고 tickSec 마다 피해
        { id: 'flame', damage: 5, cooldownSec: 3.0, radius: 60, durationSec: 2.5, tickSec: 0.5 },
        { id: 'flame', damage: 7, cooldownSec: 2.7, radius: 70, durationSec: 2.5, tickSec: 0.5 },
        { id: 'flame', damage: 9, cooldownSec: 2.4, radius: 80, durationSec: 3.0, tickSec: 0.5 },
      ],
    },
  },

  // behavior: 'chase' 는 따라오기만, 'charge' 는 가까우면 멈춰 신호를 준 뒤 돌진
  enemies: {
    basic: {
      hp: 20, speed: 100, contactDamage: 10, xp: 1, score: 10,
      radius: 12, color: 0x5fd17a, behavior: 'chase',
    },
    charger: {
      hp: 15, speed: 90, contactDamage: 15, xp: 1, score: 15,
      radius: 11, color: 0xffa94d, behavior: 'charge',
      dash: { triggerDist: 200, windupSec: 0.6, dashSec: 0.5, cooldownSec: 3, speed: 360 },
    },
    tank: {
      hp: 60, speed: 70, contactDamage: 20, xp: 3, score: 30,
      radius: 18, color: 0x8c7ae6, behavior: 'chase',
    },
    // 중간 보스: 쓰러뜨리면 상자를 떨어뜨립니다(dropsChest).
    midboss: {
      name: '저주받은 골렘',
      hp: 300, speed: 140, contactDamage: 25, xp: 0, score: 200,
      radius: 30, color: 0xe84393, behavior: 'charge', showBar: true, dropsChest: true,
      // 마법사(180)보다 항상 느림. 뒤에서 따라잡는 대신, 멀어지면 앞쪽으로 다시 옮겨져 길을 막음(spawn.bossLeashDist)
      // recoverSec: 돌진이 끝난 뒤 멈춰 있는 시간(피하거나 때릴 빈틈)
      dash: { triggerDist: 300, windupSec: 0.8, dashSec: 0.5, cooldownSec: 3.5, speed: 440, recoverSec: 0.6 },
    },
    // 보스: 3:00에 나오고, 쓰러뜨리면 클리어 후 무한 모드가 시작됩니다(isBoss).
    boss: {
      name: '어둠의 대마녀',
      hp: 3000, speed: 140, contactDamage: 35, xp: 0, score: 2000,
      radius: 48, color: 0x9b1d5a, behavior: 'charge', showBar: true, isBoss: true,
      dash: { triggerDist: 320, windupSec: 0.9, dashSec: 0.6, cooldownSec: 4, speed: 440, recoverSec: 0.7 },
      // 원형 탄막: everySec 마다 count 방향으로 탄을 쏩니다. warnSec 전에 고리로 예고합니다.
      ring: { everySec: 3.5, warnSec: 0.5, count: 12, speed: 170, damage: 15, radius: 7, lifeSec: 4, color: 0xff4dd2 },
    },
  },

  xp: {
    needBase: 5,         // 레벨 1 → 2에 필요한 경험치
    needPerLevel: 4,     // 레벨마다 늘어나는 필요 경험치
    pickupRadius: 60,    // 경험치 구슬을 줍는 거리(px)
    orbRadius: 4,
    color: 0x6cc4ff,
  },

  // 계약. kind: 'risky'(위험한 계약), 'small'(작은 계약), 'weapon'(보조무기 계약),
  //       'main'(메인 무기 강화 계약: 시작 때 고른 마법의 것만 나옴), 'evolved'(진화 계약)
  // effects 는 한 번 고를 때마다 쌓입니다. 이름이 Mul 로 끝나면 곱하고(1.4 = +40%, 0.8 = −20%),
  // maxHpAdd·killHeal·lowHpBonus 는 더합니다. heal 은 고른 순간 한 번만 회복합니다.
  // 진화 계약은 levels[레벨-1] 의 effects 가 그 레벨의 '합계'입니다(쌓이지 않음).
  // 카드의 이득·대가 문구는 effects 에서 자동으로 만듭니다.
  pacts: {
    maxRiskyStacks: 3,   // 위험한·보조무기·메인 무기·진화 계약을 고를 수 있는 최대 횟수
    // 카드 2장(작은 계약 제외)을 뽑을 때 종류별 가중치
    weights: { risky: 1, weapon: 1.5, main: 1.5, evolved: 1.2 },
    list: [
      { id: 'blood', name: '피의 계약', kind: 'risky', effects: { damageMul: 1.4, maxHpMul: 0.8 } },
      { id: 'glass', name: '유리 지팡이', kind: 'risky', effects: { cooldownMul: 0.75, damageTakenMul: 1.3 } },
      { id: 'giant', name: '거인의 힘', kind: 'risky', effects: { areaMul: 1.35, speedMul: 0.85 } },
      { id: 'greed', name: '탐욕의 인장', kind: 'risky', effects: { xpMul: 1.4, enemySpeedMul: 1.1 } },
      { id: 'berserk', name: '광전사의 맹세', kind: 'risky', effects: { speedMul: 1.25, damageMul: 0.8 } },
      { id: 'vamp', name: '흡혈 서약', kind: 'risky', effects: { killHeal: 1, maxHpMul: 0.9 } },
      { id: 'overload', name: '마나 폭주', kind: 'risky', effects: { damageMul: 1.25, cooldownMul: 1.12 } },
      { id: 'guard', name: '수호의 맹세', kind: 'risky', effects: { damageTakenMul: 0.85, speedMul: 0.9 } },
      { id: 'unstable', name: '불안정한 마력', kind: 'risky', effects: { areaMul: 1.2, damageTakenMul: 1.12 } },

      // 메인 무기 강화: 고를 때마다 시작 마법이 Lv 2 → 3 → 4
      { id: 'm-bolt', name: '마법탄 강화', kind: 'main', spell: 'bolt', effects: { speedMul: 0.96 } },
      { id: 'm-orbit', name: '회전 구체 강화', kind: 'main', spell: 'orbit', effects: { damageTakenMul: 1.06 } },
      { id: 'm-nova', name: '주변 폭발 강화', kind: 'main', spell: 'nova', effects: { maxHpMul: 0.95 } },

      { id: 'w-chain', name: '번개 사슬', kind: 'weapon', weapon: 'chain', effects: { damageTakenMul: 1.1 } },
      { id: 'w-frost', name: '서리 파편', kind: 'weapon', weapon: 'frost', effects: { speedMul: 0.95 } },
      { id: 'w-flame', name: '화염 장판', kind: 'weapon', weapon: 'flame', effects: { maxHpMul: 0.92 } },

      { id: 'minor-blessing', name: '작은 축복', kind: 'small', effects: { speedMul: 1.08, xpMul: 0.95 } },
      { id: 'minor-ember', name: '작은 불씨', kind: 'small', effects: { damageMul: 1.1, speedMul: 0.97 } },
      { id: 'minor-ward', name: '작은 가호', kind: 'small', effects: { maxHpAdd: 10, heal: 10, damageMul: 0.97 } },
      { id: 'minor-magnet', name: '작은 자석', kind: 'small', effects: { pickupMul: 1.2, damageMul: 0.98 } },

      // 진화 계약: evolvesFrom 의 두 계약이 모두 최대 레벨이면 다음 선택 화면에 반드시 나옵니다.
      // 고르면 두 계약은 사라지고 Lv 1부터 다시 올라갑니다. 진화하는 순간 체력을 모두 회복합니다.
      {
        id: 'evo-storm', name: '폭풍의 지팡이', kind: 'evolved', evolvesFrom: ['w-chain', 'glass'],
        note: '번개에 맞은 적이 잠시 기절 (보스 제외)',
        levels: [
          { effects: { cooldownMul: 0.42, damageTakenMul: 1.5 },
            weapon: { id: 'chain', damage: 28, cooldownSec: 1.3, range: 380, chainRange: 180, chains: 6, stunSec: 0.6 } },
          { effects: { cooldownMul: 0.38, damageTakenMul: 1.5 },
            weapon: { id: 'chain', damage: 34, cooldownSec: 1.2, range: 380, chainRange: 180, chains: 7, stunSec: 0.7 } },
          { effects: { cooldownMul: 0.34, damageTakenMul: 1.4 },
            weapon: { id: 'chain', damage: 40, cooldownSec: 1.1, range: 400, chainRange: 190, chains: 8, stunSec: 0.8 } },
        ],
      },
      {
        id: 'evo-bloodmoon', name: '핏빛 달의 맹약', kind: 'evolved', evolvesFrom: ['blood', 'vamp'],
        note: '체력이 절반 이하면 공격력이 더 오름',
        levels: [
          { effects: { damageMul: 2.8, maxHpMul: 0.6, killHeal: 3, lowHpBonus: 0.5 } },
          { effects: { damageMul: 3.0, maxHpMul: 0.6, killHeal: 4, lowHpBonus: 0.6 } },
          { effects: { damageMul: 3.3, maxHpMul: 0.65, killHeal: 5, lowHpBonus: 0.75 } },
        ],
      },
      {
        id: 'evo-icegiant', name: '얼음 거인의 심장', kind: 'evolved', evolvesFrom: ['w-frost', 'giant'],
        note: '파편에 맞은 적은 잠시 받는 피해 증가',
        levels: [
          { effects: { areaMul: 2.5, speedMul: 0.8 },
            weapon: { id: 'frost', damage: 14, cooldownSec: 1.2, count: 8, speed: 380, range: 340, slow: 0.6, slowSec: 2, vulnSec: 2, vulnMul: 1.3 } },
          { effects: { areaMul: 2.6, speedMul: 0.82 },
            weapon: { id: 'frost', damage: 17, cooldownSec: 1.1, count: 10, speed: 380, range: 340, slow: 0.6, slowSec: 2, vulnSec: 2, vulnMul: 1.35 } },
          { effects: { areaMul: 2.7, speedMul: 0.85 },
            weapon: { id: 'frost', damage: 20, cooldownSec: 1.0, count: 12, speed: 400, range: 360, slow: 0.65, slowSec: 2.2, vulnSec: 2.2, vulnMul: 1.4 } },
        ],
      },
      {
        id: 'evo-flamedash', name: '불꽃 질주', kind: 'evolved', evolvesFrom: ['w-flame', 'berserk'],
        note: '지나가는 길을 따라 불길이 남음',
        levels: [ // trail: 움직인 거리 trailSpacing(px)마다 불길을 남김
          { effects: { speedMul: 1.9, damageMul: 0.8 },
            weapon: { id: 'flame', trail: true, trailSpacing: 40, damage: 8, radius: 45, durationSec: 1.5, tickSec: 0.4 } },
          { effects: { speedMul: 1.95, damageMul: 0.85 },
            weapon: { id: 'flame', trail: true, trailSpacing: 40, damage: 10, radius: 50, durationSec: 1.8, tickSec: 0.4 } },
          { effects: { speedMul: 2.0, damageMul: 0.9 },
            weapon: { id: 'flame', trail: true, trailSpacing: 40, damage: 12, radius: 55, durationSec: 2.0, tickSec: 0.4 } },
        ],
      },
      // 메인 무기 진화: levels[].spell 이 그 레벨의 메인 무기 수치(기본값을 덮어씀)와 새 효과입니다.
      {
        id: 'evo-barrage', name: '비전 포격', kind: 'evolved', mainSpell: 'bolt', evolvesFrom: ['m-bolt', 'overload'],
        note: '마법탄이 적을 관통하고, 맞힌 자리에서 작게 폭발',
        levels: [ // pierce: 더 꿰뚫는 적 수, blastRadius·blastMul: 맞힌 자리 폭발 반경과 피해 비율
          { effects: { damageMul: 2.0, cooldownMul: 1.1 },
            spell: { damage: 22, cooldownSec: 0.55, count: 3, pierce: 2, blastRadius: 45, blastMul: 0.5 } },
          { effects: { damageMul: 2.1, cooldownMul: 1.1 },
            spell: { damage: 26, cooldownSec: 0.5, count: 4, pierce: 3, blastRadius: 50, blastMul: 0.5 } },
          { effects: { damageMul: 2.2, cooldownMul: 1.05 },
            spell: { damage: 30, cooldownSec: 0.45, count: 5, pierce: 3, blastRadius: 55, blastMul: 0.6 } },
        ],
      },
      {
        id: 'evo-starward', name: '별의 수호진', kind: 'evolved', mainSpell: 'orbit', evolvesFrom: ['m-orbit', 'guard'],
        note: '구체가 보스의 탄을 막아냄',
        levels: [
          { effects: { damageTakenMul: 0.6, speedMul: 0.9 },
            spell: { damage: 16, count: 5, orbitRadius: 90, degPerSec: 220, rehitSec: 0.4, blockShots: true } },
          { effects: { damageTakenMul: 0.58, speedMul: 0.92 },
            spell: { damage: 19, count: 6, orbitRadius: 95, degPerSec: 230, rehitSec: 0.4, blockShots: true } },
          { effects: { damageTakenMul: 0.55, speedMul: 0.95 },
            spell: { damage: 22, count: 7, orbitRadius: 100, degPerSec: 240, rehitSec: 0.35, blockShots: true } },
        ],
      },
      {
        id: 'evo-supernova', name: '초신성', kind: 'evolved', mainSpell: 'nova', evolvesFrom: ['m-nova', 'unstable'],
        note: '폭발 직후 한 번 더 폭발',
        levels: [ // echoDelaySec 뒤 같은 자리에서 echoMul 비율 피해로 한 번 더 폭발
          { effects: { areaMul: 1.8, damageTakenMul: 1.15 },
            spell: { damage: 32, cooldownSec: 1.4, radius: 150, echoDelaySec: 0.35, echoMul: 0.6 } },
          { effects: { areaMul: 1.9, damageTakenMul: 1.15 },
            spell: { damage: 38, cooldownSec: 1.3, radius: 155, echoDelaySec: 0.35, echoMul: 0.6 } },
          { effects: { areaMul: 2.0, damageTakenMul: 1.1 },
            spell: { damage: 45, cooldownSec: 1.2, radius: 160, echoDelaySec: 0.35, echoMul: 0.7 } },
        ],
      },
    ],
  },

  spawn: {
    firstDelaySec: 0.5,
    intervalStartSec: 1.2,  // 시작 시 출현 간격
    intervalEndSec: 0.28,   // 한 판이 끝날 때 출현 간격
    runSec: 180,            // 한 판 길이(초)
    maxEnemies: 80,         // 동시에 있을 수 있는 적 수(보스·중간 보스 제외)
    offscreenMargin: 40,    // 화면 밖 몇 px에서 나타날지
    aheadChance: 0.5,       // 마법사가 움직이는 중이면 이 확률로 진행 방향 앞쪽 화면 밖에서 나타남
    aheadSpread: 0.2,       // 앞쪽 출현은 진행 경로에서 화면 크기의 ±20% 안에서 나타남
    leashDist: 1000,        // 이보다 멀어진 적(보스 포함)은 마법사 앞쪽 화면 밖으로 다시 옮김(px)
    bossLeashDist: 550,     // 보스·중간 보스는 이보다 멀어지면 항상 진행 방향 앞쪽으로 다시 옮김(뒤에서 따라잡는 대신 앞을 막음)
    // 본편 동안 새로 나오는 적이 강해지는 정도. t = 경과 시간 ÷ runSec (0~1).
    // 보스(isBoss)는 둘 다 제외, 중간 보스(showBar)는 체력만 늘고 속도는 그대로
    // 체력 ×(1 + 1.0t), 속도 ×(1 + 0.3t), 떨어뜨리는 경험치 ×(1 + 1.0t): 단단해진 만큼 경험치도 더 줌
    ramp: { hpPerRun: 1.0, speedPerRun: 0.3, xpPerRun: 1.0 },
    // fromSec 이후부터 weight 비율로 섞여 나옵니다.
    table: [
      { type: 'basic', fromSec: 0, weight: 6 },
      { type: 'charger', fromSec: 45, weight: 3 },
      { type: 'tank', fromSec: 90, weight: 2 },
    ],
    midboss: { type: 'midboss', atSec: [60, 120] },     // 본편에서 중간 보스가 나오는 시각
    boss: { type: 'boss', spawnIntervalSec: 0.8 },       // runSec 에 등장. 보스전 중 일반 적 출현 간격
  },

  // 보스를 쓰러뜨린 뒤의 무한 모드. step = 1 + (무한 모드 경과 초 ÷ rampEverySec 의 몫)
  // 본편 끝(t = 1)의 강해짐 위에 아래 배율이 더 곱해집니다.
  endless: {
    rampEverySec: 30,
    hpGrowthPerStep: 1.4,     // 적 체력 ×1.4^step (곱해서 늘어남: 3분 뒤 약 7.5배, 5분 뒤 약 29배)
    speedMulPerStep: 0.07,    // 적 속도 ×(1 + 0.07 × step), 최대 maxSpeedMul
    maxSpeedMul: 1.7,
    damageMulPerStep: 0.25,   // 적 접촉 피해 ×(1 + 0.25 × step)
    scoreMul: 2,              // 처치 점수 배율
    spawnIntervalStartSec: 0.3,
    spawnIntervalMinSec: 0.12,
    spawnIntervalRampSec: 180, // 이 시간 동안 출현 간격이 최소값까지 줄어듦
    maxEnemies: 130,
    midbossEverySec: 45,
    extraMidbossEverySteps: 4, // 이 단계마다 한 번에 나오는 중간 보스가 1마리씩 늘어남
  },

  // 타격감
  feel: {
    damageNumbers: true,       // 적이 맞을 때 피해 숫자 표시
    maxDamageNumbers: 25,      // 한 번에 보이는 피해 숫자 최대 개수(너무 많으면 느려짐)
    sparks: 6,                 // 적 처치 시 튀는 파편 수
    bigSparks: 24,             // 보스·중간 보스 처치 시 파편 수
    hurtShake: { ms: 120, intensity: 0.006 },  // 맞았을 때 화면 흔들림
    bossShake: { ms: 400, intensity: 0.012 },  // 보스 등장·처치 때 화면 흔들림
    hurtFlashAlpha: 0.25,      // 맞았을 때 빨간 번쩍임 진하기
  },

  // 소리. volume 은 효과음(파일 없이 합성) 전체 크기, musicVolume 은 배경음악 크기(둘 다 0~1).
  // 배경음악은 효과음 뒤에서 깔리도록 효과음보다 작게 둡니다.
  // 측정(2026-12-02): 음악 파일은 평균 0.194·최대 1.0 이라 musicVolume 0.06 이면 평균 0.012·최대 0.06 이고,
  //   효과음은 volume 1.0 에서 최대 0.095~0.19(처치음은 0.12) · 평균 0.02~0.06 입니다.
  //   모든 효과음의 최대 크기가 음악의 1.6배 이상입니다. 효과음 크기를 바꾸면 이 값도 다시 맞추세요.
  audio: {
    volume: 1.0,
    musicVolume: 0.06,
    musicFadeMs: 800,        // 곡이 바뀔 때 앞 곡이 사라지고 새 곡이 커지는 시간
    musicStopFadeMs: 1500,   // 게임 오버 때 음악이 서서히 사라지는 시간
    musicLoopDipMs: 450,     // 곡이 끝나 처음으로 돌아갈 때 소리가 줄었다 커지는 시간(한쪽)
    // 진행 단계별 곡: main(본편) → boss(보스전) → endless(보스 처치 후 무한 모드)
    // loopEndSec: 실제 소리가 끝나는 시각(파일 끝에는 약 2.7초의 무음이 있어, 거기서 처음으로 돌아가 틈을 없앰)
    music: {
      main: { file: '2026-12-02_bgm-main.mp3', loopEndSec: 179.8 },
      boss: { file: '2026-12-02_bgm-boss.mp3', loopEndSec: 180.2 },
      endless: { file: '2026-12-02_bgm-endless.mp3', loopEndSec: 179.5 },
    },
  },

  // 중간 보스가 떨어뜨리는 상자. 주우면 레벨업처럼 계약을 하나 고릅니다.
  chest: { pickupRadius: 40 },

  // 맵 아이템: spawnEverySec 마다 마법사 주변 minDist~maxDist 에 하나 생기고 lifeSec 뒤 사라집니다.
  items: {
    spawnEverySec: 20,
    maxOnMap: 3,
    lifeSec: 30,
    blinkLastSec: 5,
    minDist: 200,
    maxDist: 450,
    pickupRadius: 32,
    types: {
      heal: { name: '회복', weight: 2, amount: 30 },
      magnet: { name: '자석', weight: 1, pullSpeed: 700 },  // 맵의 경험치 구슬을 모두 끌어옴(px/s)
    },
  },
};
