import type { MazeInput } from "@/utilities/research/maze-chase"

export const roundupStoryInputs: MazeInput[] = [
  {
    "tick": 5,
    "direction": "up"
  },
  {
    "tick": 13,
    "direction": "right"
  },
  {
    "tick": 17,
    "direction": "up"
  },
  {
    "tick": 33,
    "direction": "right"
  },
  {
    "tick": 57,
    "direction": "down"
  },
  {
    "tick": 73,
    "direction": "left"
  },
  {
    "tick": 89,
    "direction": "down"
  },
  {
    "tick": 97,
    "direction": "left"
  },
  {
    "tick": 101,
    "direction": "right"
  },
  {
    "tick": 129,
    "direction": "up"
  },
  {
    "tick": 161,
    "direction": "left"
  },
  {
    "tick": 177,
    "direction": "up"
  },
  {
    "tick": 185,
    "direction": "right"
  },
  {
    "tick": 189,
    "direction": "left"
  },
  {
    "tick": 205,
    "direction": "right"
  },
  {
    "tick": 209,
    "direction": "down"
  },
  {
    "tick": 217,
    "direction": "left"
  },
  {
    "tick": 233,
    "direction": "down"
  },
  {
    "tick": 257,
    "direction": "right"
  },
  {
    "tick": 265,
    "direction": "up"
  },
  {
    "tick": 273,
    "direction": "right"
  }
]
export const roundupEndlessInputs: MazeInput[] = [
  {
    "tick": 5,
    "direction": "up"
  },
  {
    "tick": 9,
    "direction": "down"
  },
  {
    "tick": 13,
    "direction": "up"
  },
  {
    "tick": 21,
    "direction": "right"
  },
  {
    "tick": 29,
    "direction": "left"
  },
  {
    "tick": 33,
    "direction": "right"
  },
  {
    "tick": 41,
    "direction": "down"
  },
  {
    "tick": 45,
    "direction": "right"
  },
  {
    "tick": 49,
    "direction": "down"
  },
  {
    "tick": 53,
    "direction": "right"
  },
  {
    "tick": 69,
    "direction": "up"
  },
  {
    "tick": 77,
    "direction": "right"
  },
  {
    "tick": 81,
    "direction": "left"
  },
  {
    "tick": 89,
    "direction": "up"
  },
  {
    "tick": 105,
    "direction": "left"
  },
  {
    "tick": 117,
    "direction": "down"
  },
  {
    "tick": 125,
    "direction": "right"
  },
  {
    "tick": 129,
    "direction": "left"
  },
  {
    "tick": 141,
    "direction": "down"
  },
  {
    "tick": 145,
    "direction": "up"
  },
  {
    "tick": 149,
    "direction": "left"
  },
  {
    "tick": 153,
    "direction": "up"
  },
  {
    "tick": 161,
    "direction": "right"
  },
  {
    "tick": 165,
    "direction": "up"
  },
  {
    "tick": 173,
    "direction": "left"
  },
  {
    "tick": 177,
    "direction": "right"
  },
  {
    "tick": 185,
    "direction": "up"
  },
  {
    "tick": 193,
    "direction": "left"
  },
  {
    "tick": 197,
    "direction": "right"
  },
  {
    "tick": 205,
    "direction": "down"
  },
  {
    "tick": 209,
    "direction": "right"
  },
  {
    "tick": 213,
    "direction": "down"
  },
  {
    "tick": 217,
    "direction": "right"
  },
  {
    "tick": 233,
    "direction": "up"
  },
  {
    "tick": 241,
    "direction": "left"
  },
  {
    "tick": 257,
    "direction": "down"
  },
  {
    "tick": 261,
    "direction": "left"
  },
  {
    "tick": 269,
    "direction": "down"
  },
  {
    "tick": 273,
    "direction": "left"
  },
  {
    "tick": 289,
    "direction": "up"
  },
  {
    "tick": 293,
    "direction": "down"
  },
  {
    "tick": 309,
    "direction": "right"
  },
  {
    "tick": 317,
    "direction": "down"
  },
  {
    "tick": 329,
    "direction": "right"
  }
]

// A verified long-run solution with 500 actual rescues.
export const roundupMasteryTick = 3588
const masteryRoute = `
5u 9d 13u 21r 29l 33r 41d 45r 49d 53r 69u 77r 81l 89u 105l 117d 125r 129l 141d 145u 149l 153u 161r
165u 173l 177r 185u 193l 197r 205d 209r 213d 217r 233u 241l 257d 261l 269d 273l 289u 293d 309r 317d
329r 353u 365r 373u 385l 389u 397l 409d 413l 421d 425l 429d 433l 437d 453r 457u 461r 477d 485l 489d
493l 501u 505d 513l 529r 545u 553l 557u 565r 573u 581r 589u 597r 609d 641l 645u 653l 657r 661l 673r
677u 685r 689u 701l 705u 709l 713u 717l 725d 729l 733d 741l 745d 761l 769u 793r 797l 801u 809r 825d
833r 841u 849r 865l 869d 877l 881d 897l 909u 917l 929d 937u 941l 949d 961r 965d 969u 973r 989d 993r
997d 1001l 1005u 1013r 1029d 1037u 1041d 1045r 1049u 1069l 1077u 1081l 1089r 1093u 1101l 1117d 1121l
1125u 1129l 1133u 1141d 1145l 1149u 1153r 1169d 1173r 1181u 1185r 1197d 1205r 1209d 1233l 1257d
1265l 1277u 1281l 1285u 1289r 1297u 1301r 1305u 1309r 1329u 1333r 1337l 1341u 1353l 1365u 1369l
1373u 1377l 1389r 1393l 1397d 1405r 1409d 1413r 1417d 1421l 1425d 1429l 1437d 1449r 1453d 1461r
1473u 1477d 1481r 1501u 1509l 1513u 1525r 1533u 1545l 1549u 1557l 1577d 1581r 1589l 1593d 1597r
1605d 1613r 1617d 1625l 1645d 1653r 1657d 1661r 1665u 1669r 1677u 1681r 1685d 1689r 1697d 1701l
1705d 1709u 1717l 1721r 1729u 1741l 1749u 1753l 1777u 1785l 1789u 1793l 1797d 1813r 1817l 1821d
1837r 1841d 1845r 1857u 1865r 1873d 1877u 1881r 1889u 1893l 1897u 1901r 1905u 1913l 1917u 1925l
1929u 1937r 1945l 1973d 1981r 1985l 1993d 2017r 2029u 2037r 2045u 2053l 2061u 2069r 2073u 2077r
2085d 2089r 2093d 2097r 2101u 2105r 2113u 2117d 2153l 2189u 2197r 2201u 2213l 2217r 2221u 2225r
2237d 2245r 2257d 2261u 2269r 2277u 2293l 2297u 2301l 2313d 2317u 2321l 2329d 2337l 2345d 2357l
2361r 2365d 2377r 2385d 2389r 2397d 2401u 2409r 2413u 2417r 2421d 2425r 2433d 2437l 2441d 2445l
2477u 2485l 2489u 2521r 2541d 2549l 2553r 2565d 2569r 2573d 2585l 2589d 2597l 2609d 2613r 2617d
2621r 2637u 2645r 2649u 2673l 2693u 2701l 2705d 2713l 2717d 2721l 2725u 2729l 2733u 2737l 2741d
2745u 2753r 2769d 2773r 2781u 2785r 2789l 2793d 2801r 2817u 2821d 2857l 2893u 2901l 2905u 2917r
2921l 2925u 2937r 2945d 2949r 2953l 2957d 2961r 2985u 2993r 2997u 3001r 3005d 3033l 3057d 3061r
3065d 3069l 3073u 3081l 3089u 3113l 3117r 3129u 3137r 3141d 3149r 3161d 3181u 3185l 3205d 3213r
3217d 3225l 3229r 3241u 3245d 3249l 3273u 3277r 3281u 3285l 3289u 3313r 3321d 3325r 3329u 3333r
3337u 3345l 3349r 3373d 3377r 3381d 3409l 3417u 3421d 3425l 3429u 3433d 3437l 3441d 3445l 3453u
3457l 3461u 3469d 3473l 3477u 3485l 3493u 3509r 3513u 3517r 3529d 3537l 3541d 3545l 3549d 3553u
3557r 3561d 3565r 3585u
`
const directionByInitial = { u: 'up', d: 'down', l: 'left', r: 'right' } as const
export const roundupMasteryInputs: MazeInput[] = masteryRoute.trim().split(/\s+/).map(token => ({ tick: Number(token.slice(0,-1)), direction: directionByInitial[token.slice(-1) as keyof typeof directionByInitial] }))
