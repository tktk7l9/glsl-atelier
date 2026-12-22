// The glsl-starfield track's lessons, loaded on demand (see ../index.ts).

import type { Track } from "../types.js";
import { HASH_FN, shHigh } from "./shared-glsl.js";

/** One star per cell; `place` sets the star's place c in the cell, `light` its brightness b. */
const starMain = (place: string, light = ""): string =>
  "void main() {\n" +
  "  vec2 st = gl_FragCoord.xy / u_resolution;\n" +
  "  vec2 pos = st * 8.0;\n" +
  "  vec2 i = floor(pos);  // マスの番号\n" +
  "  vec2 f = fract(pos);  // マスの中の位置（0〜1）\n" +
  place +
  "  float star = 1.0 - smoothstep(0.0, 0.25, distance(f, c));  // c を中心にした、半径 0.25 の星\n" +
  light +
  "  vec3 col = vec3(0.02, 0.03, 0.1) + vec3(0.9, 0.95, 1.0) * star;\n" +
  "  gl_FragColor = vec4(col, 1.0);\n}";

const PLACE = "  vec2 c = 0.25 + 0.5 * vec2(random(i), random(i + 57.0));  // マスごとに違う星の位置\n";

/** The layers lesson: stars() is the whole star map of the earlier lessons. */
const STARS_FN =
  "// 座標 pos の星の明るさ（1 マスに 1つ。位置も明るさもマスごとに違う）\n" +
  "float stars(vec2 pos) {\n" +
  "  vec2 i = floor(pos);\n" +
  "  vec2 f = fract(pos);\n" +
  "  vec2 c = 0.25 + 0.5 * vec2(random(i), random(i + 57.0));\n" +
  "  float b = pow(random(i + 113.0), 2.0);\n" +
  "  return b * (1.0 - smoothstep(0.0, 0.25, distance(f, c)));\n" +
  "}\n\n";

const layersMain = (layers: string): string =>
  "void main() {\n" +
  "  vec2 st = gl_FragCoord.xy / u_resolution;\n" +
  layers +
  "  vec3 col = vec3(0.02, 0.03, 0.1) + vec3(0.9, 0.95, 1.0) * light;\n" +
  "  gl_FragColor = vec4(col, 1.0);\n}";

export const track: Track = {
  id: "glsl-starfield",
  domain: "glsl",
  title: "星空を作る",
  summary: "マスごとの乱数で星をまき、明るい星を少なくし、ばらばらにまたたかせ、速さの違う層を重ねて奥行きを出す。",
  icon: "🌌",
  lessons: [
    {
      id: "glsl-star-scatter",
      title: "星をまく: マスごとに位置をずらす",
      explanation:
        "<p>シェーダーには「星のリスト」がありません。代わりに画面をマスに区切り、<b>1 マスに 1つ</b>星を置きます。星をマスの真ん中に置くと碁盤の目に" +
        "並んでしまうので、<b>マスの番号 <code>i</code> から作った乱数</b>で位置をずらします。x と y に同じ乱数を使うと斜めに並ぶので、片方は " +
        "<code>i + 57.0</code> のように番号をずらして、別の乱数にします。<code>0.25 + 0.5 * 乱数</code> で 0.25〜0.75 に収めているのは、半径 0.25 の星が" +
        "マスの端で切れないようにするためです。</p>",
      challenge: {
        starterCode: shHigh(HASH_FN + starMain("  // ここで、星の位置 c をマスごとの乱数でずらそう（いまは全部がマスの真ん中）\n  vec2 c = vec2(0.5);\n")),
        task: "c を 0.25 + 0.5 * vec2(random(i), random(i + 57.0)) にして、碁盤の目に並んだ星を、ばらばらの位置に散らそう。",
        validators: [
          { kind: "compiles" },
          // Two cell centres left empty, then two stars that moved there.
          {
            kind: "allOf",
            of: [
              { kind: "pixelApprox", x: 0.9375, y: 0.4375, rgb: [0.02, 0.03, 0.1] },
              { kind: "pixelApprox", x: 0.1875, y: 0.8125, rgb: [0.02, 0.03, 0.1] },
              { kind: "pixelApprox", x: 0.1042, y: 0.1875, rgb: [0.48, 0.51, 0.61] },
              { kind: "pixelApprox", x: 0.6875, y: 0.1458, rgb: [0.43, 0.46, 0.56] },
            ],
            message: "星の位置が違います。c = 0.25 + 0.5 * vec2(random(i), random(i + 57.0)) です（x と y に同じ乱数を使うと、斜めに並びます）",
          },
        ],
        hints: ["乱数にはマスの番号 i を渡す。x 用が random(i)、y 用が random(i + 57.0)", "vec2 c = 0.25 + 0.5 * vec2(random(i), random(i + 57.0));"],
        solution: shHigh(HASH_FN + starMain(PLACE)),
      },
    },
    {
      id: "glsl-star-magnitude",
      title: "明るい星は少しだけ: 乱数を累乗する",
      explanation:
        "<p>どの星も同じ明るさだと、夜空ではなく水玉模様に見えます。マスごとの乱数 <code>b</code> を掛ければ明るさがばらつきますが、" +
        "一様な乱数では、明るい星と暗い星が同じくらいの数になります。本物の空は<b>暗い星ほど多い</b>ので、乱数を <code>pow(b, 3.0)</code> のように累乗して、" +
        "値を 0 のほうへ寄せます。0.5 は 0.125 に、0.9 は 0.73 になり、明るいまま残るのは 1 に近い乱数を引いた星だけです。" +
        "乱数の偏りを累乗で変えるこの方法は、粒の大きさや草の高さにも使えます。</p>",
      challenge: {
        starterCode: shHigh(
          HASH_FN +
            starMain(PLACE, "  float b = random(i + 113.0);  // マスごとの明るさ（0〜1）\n  // ここで、b を 3乗してから star に掛けよう（いまは全部の星が同じ明るさ）\n"),
        ),
        task: "star に pow(b, 3.0) を掛けて、暗い星が多く、明るい星が少しだけの夜空にしよう。",
        validators: [
          { kind: "compiles" },
          // A star that stays bright (0.8 cubed), then three that all but vanish.
          {
            kind: "allOf",
            of: [
              { kind: "pixelApprox", x: 0.4375, y: 0.3125, rgb: [0.44, 0.48, 0.57] },
              { kind: "pixelApprox", x: 0.9375, y: 0.0625, rgb: [0.04, 0.05, 0.12] },
              { kind: "pixelApprox", x: 0.8125, y: 0.3125, rgb: [0.06, 0.07, 0.14] },
              { kind: "pixelApprox", x: 0.8125, y: 0.9375, rgb: [0.07, 0.09, 0.16] },
            ],
            message: "星の明るさの散らばり方が違います。star *= pow(b, 3.0); と、マスごとの b を 3乗して掛けましょう（b のままだと、暗い星が足りません）",
          },
        ],
        hints: ["star *= …; で、星の明るさを変えられる", "star *= pow(b, 3.0);"],
        solution: shHigh(
          HASH_FN +
            starMain(PLACE, "  float b = random(i + 113.0);  // マスごとの明るさ（0〜1）\n  star *= pow(b, 3.0);          // 累乗で、明るい星を少なくする\n"),
        ),
      },
    },
    {
      id: "glsl-star-twinkle",
      title: "またたかせる: 位相をずらす",
      explanation:
        "<p><code>sin(u_time)</code> で明るさを変えると星は明滅しますが、同じ式を全部の星に使うと、空全体がいっせいに点いたり消えたりします。" +
        "<code>sin</code> の中に、マスごとに違う値を足すと、明滅の始まる時刻（<b>位相</b>）が星ごとにずれます。<code>sin</code> は 2π でひとまわりするので、" +
        "0〜1 の乱数に <code>6.2832</code> を掛ければ、ひとまわりのどこから始まるかが均等にばらけます。0 まで暗くすると星が消えてしまうので、" +
        "<code>0.6 + 0.4 * sin(…)</code> で 0.2〜1.0 の間を行き来させています。</p>",
      challenge: {
        starterCode: shHigh(
          HASH_FN +
            starMain(
              PLACE,
              "  // ここで、sin の中にマスごとの位相 random(i + 31.0) * 6.2832 を足そう（いまは全部がいっせいに明滅する）\n" +
                "  star *= 0.6 + 0.4 * sin(u_time * 3.0);\n",
            ),
        ),
        task: "sin の中に random(i + 31.0) * 6.2832 を足して、星が 1つずつ別々にまたたくようにしよう。",
        validators: [
          { kind: "compiles" },
          // At u_time = 1: two stars near their brightest, then three near their darkest.
          {
            kind: "allOf",
            of: [
              { kind: "pixelApprox", x: 0.6875, y: 0.3125, rgb: [0.85, 0.9, 1] },
              { kind: "pixelApprox", x: 0.1875, y: 0.6875, rgb: [0.51, 0.55, 0.64] },
              { kind: "pixelApprox", x: 0.4375, y: 0.3125, rgb: [0.17, 0.18, 0.26] },
              { kind: "pixelApprox", x: 0.0625, y: 0.9375, rgb: [0.15, 0.16, 0.24] },
              { kind: "pixelApprox", x: 0.8125, y: 0.3125, rgb: [0.18, 0.2, 0.28] },
            ],
            message: "星の明滅のずれ方が違います。sin(u_time * 3.0 + random(i + 31.0) * 6.2832) と、sin の中にマスごとの位相を足しましょう",
          },
        ],
        hints: ["足すのは sin の中。sin(u_time * 3.0 + 位相)", "star *= 0.6 + 0.4 * sin(u_time * 3.0 + random(i + 31.0) * 6.2832);"],
        solution: shHigh(
          HASH_FN +
            starMain(
              PLACE,
              "  float phase = random(i + 31.0) * 6.2832;         // マスごとに違う位相（0〜2π）\n" +
                "  star *= 0.6 + 0.4 * sin(u_time * 3.0 + phase);\n",
            ),
        ),
      },
    },
    {
      id: "glsl-star-layers",
      title: "奥行きを出す: 速さの違う層を重ねる",
      explanation:
        "<p>電車の窓から見る景色は、近くのものほど速く、遠くのものほどゆっくり流れます（<b>視差</b>）。星空も、<b>細かくて暗く、ゆっくり動く層</b>と、" +
        "<b>大きくて明るく、速く動く層</b>を重ねると、平らな絵なのに奥へ広がって見えます。座標を <code>scale</code> 倍するとマスが細かくなって" +
        "星が小さく多くなり、<code>u_time</code> を足すと模様が横へ流れます。拡大した座標では同じ量を足しても画面上の動きが 1 / <code>scale</code> に" +
        "なるので、細かい層は自然にゆっくり動きます。<code>k * 19.0</code> は、層ごとに違う星を見せるためのずらしです。</p>",
      challenge: {
        starterCode: shHigh(
          HASH_FN +
            STARS_FN +
            layersMain(
              "  // ここで、scale が 4・7・10 の 3つの層を足し合わせよう（いまは手前の 1層だけ）\n" +
                "  float light = stars(st * 4.0 + vec2(u_time * 0.5, 0.0));\n",
            ),
        ),
        task: "for ループで k を 0・1・2 と変えて scale = 4.0 + k * 3.0 の層を作り、奥の層ほど暗くなるよう (k + 1.0) で割って足し合わせよう。",
        validators: [
          { kind: "compiles" },
          // A front star with a deeper one over it, then one star of each deeper layer.
          {
            kind: "allOf",
            of: [
              { kind: "pixelApprox", x: 0.5208, y: 0.6458, rgb: [0.43, 0.46, 0.55] },
              { kind: "pixelApprox", x: 0.8125, y: 0.0625, rgb: [0.21, 0.23, 0.31] },
              { kind: "pixelApprox", x: 0.2708, y: 0.5208, rgb: [0.24, 0.25, 0.34] },
              { kind: "pixelApprox", x: 0.2708, y: 0.6875, rgb: [0.28, 0.31, 0.39] },
            ],
            message: "層の重なり方が違います。k = 0・1・2 の 3回、stars(st * (4.0 + k * 3.0) + vec2(u_time * 0.5, k * 19.0)) / (k + 1.0) を light に足しましょう",
          },
        ],
        hints: [
          "float light = 0.0; から始めて、for (int n = 0; n < 3; n++) { … } の中で light += … とする。float k = float(n);",
          "light += stars(st * scale + vec2(u_time * 0.5, k * 19.0)) / (k + 1.0);",
        ],
        solution: shHigh(
          HASH_FN +
            STARS_FN +
            layersMain(
              "  float light = 0.0;\n" +
                "  for (int n = 0; n < 3; n++) {\n" +
                "    float k = float(n);           // 0 = 手前、2 = いちばん奥\n" +
                "    float scale = 4.0 + k * 3.0;  // 奥ほど細かく（そのぶん、画面ではゆっくり動く）\n" +
                "    light += stars(st * scale + vec2(u_time * 0.5, k * 19.0)) / (k + 1.0);\n" +
                "  }\n",
            ),
        ),
      },
    },
  ],
};
