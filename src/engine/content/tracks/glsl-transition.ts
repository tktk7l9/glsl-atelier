// The glsl-transition track's lessons, loaded on demand (see ../index.ts).

import type { Track } from "../types.js";
import { HILL, NOISE_FN, PICTURE_FN, SUN, sh, shHigh } from "./shared-glsl.js";

/** The second picture: the same hill at night, under a moon. */
const NIGHT_FN =
  "// 切り替え先の絵: 夜空・月・同じ丘\n" +
  "vec3 night(vec2 uv) {\n" +
  "  vec3 col = mix(vec3(0.25, 0.15, 0.45), vec3(0.03, 0.04, 0.18), uv.y);                 // 夜空\n" +
  "  col = mix(col, vec3(0.95, 0.95, 0.85), 1.0 - step(0.12, distance(uv, vec2(0.27, 0.73))));  // 月\n" +
  "  col = mix(col, vec3(0.03, 0.14, 0.12), 1.0 - step(0.3 + 0.1 * sin(uv.x * 6.0), uv.y));     // 丘\n" +
  "  return col;\n" +
  "}\n\n";

/** A transition lesson's main(): `mask` sets m, 0 = the day picture, 1 = the night one. */
const transitionMain = (mask: string, after = ""): string =>
  "void main() {\n" +
  "  vec2 st = gl_FragCoord.xy / u_resolution;\n" +
  "  float p = 0.5 - 0.5 * cos(u_time * 2.0);  // 進み具合。0〜1 を行ったり来たり\n" +
  mask +
  "  vec3 col = mix(picture(st), night(st), m);  // m が 0 なら昼、1 なら夜\n" +
  after +
  "  gl_FragColor = vec4(col, 1.0);\n}";

/** The dissolve lesson's glowing edge: where n has just been reached by p. */
const EMBER =
  "  // 切り替わる直前の所を、燃えるふちのように光らせる\n" +
  "  float ember = (1.0 - m) * (1.0 - step(p + 0.08, n));\n" +
  "  col = mix(col, vec3(1.0, 0.5, 0.1), ember);\n";

export const track: Track = {
  id: "glsl-transition",
  domain: "glsl",
  title: "場面を切り替える",
  summary: "2枚の絵のどちらを見せるかをピクセルごとに決めて、横から拭うワイプ、丸く開くアイリス、ノイズで溶けるディゾルブを作る。",
  icon: "🎬",
  lessons: [
    {
      id: "glsl-wipe",
      title: "横から拭う: ワイプ",
      explanation:
        "<p>スライドや動画の場面転換は、2枚の絵を <code>mix(a, b, m)</code> で混ぜる計算です。混ぜる割合 <code>m</code> に進み具合 <code>p</code> を" +
        "そのまま使うと、画面全体が同じ割合で入れ替わる<b>クロスフェード</b>になります。<code>m</code> を<b>ピクセルの場所ごとに 0 か 1</b> にすれば、" +
        "切り替わった所とまだの所の境目が見えるようになります。<code>step(st.x, p)</code> は、左から <code>p</code> の割合までが 1（次の絵）、" +
        "その右が 0（前の絵）なので、<code>p</code> が 0 から 1 へ進むと、左から右へ拭うように切り替わります（ワイプ）。</p>",
      challenge: {
        starterCode: sh(
          PICTURE_FN +
            NIGHT_FN +
            transitionMain("  // ここで、左から p の割合までを夜（1）、その右を昼（0）にしよう（いまは全体が同じ割合で混ざる）\n  float m = p;\n"),
        ),
        task: "m を step(st.x, p) にして、昼の絵が左から右へ拭われるように、夜の絵に切り替わるようにしよう。",
        validators: [
          { kind: "compiles" },
          // At u_time = 1, p = 0.71: moon and hill at night on the left, sun and sky by day on the right.
          {
            kind: "allOf",
            of: [
              { kind: "pixelApprox", x: 0.2708, y: 0.7292, rgb: [0.95, 0.95, 0.85] },
              { kind: "pixelApprox", x: 0.4792, y: 0.0625, rgb: [0.03, 0.14, 0.12] },
              { kind: "pixelApprox", x: 0.7292, y: 0.6875, rgb: SUN },
              { kind: "pixelApprox", x: 0.9375, y: 0.4792, rgb: [0.36, 0.56, 0.84] },
            ],
            message: "左から p の割合までが夜、その右が昼になっていません。float m = step(st.x, p); です（step(p, st.x) だと逆になります）",
          },
        ],
        hints: ["step(境目, 値) は、値が境目以上なら 1。p が st.x 以上の所を 1 にする", "float m = step(st.x, p);"],
        solution: sh(PICTURE_FN + NIGHT_FN + transitionMain("  float m = step(st.x, p);  // 左から p の割合までが 1（夜）\n")),
      },
    },
    {
      id: "glsl-iris",
      title: "丸く開く: アイリス",
      explanation:
        "<p>境目の形は、<b>「p と何を比べるか」</b>で決まります。横の位置 <code>st.x</code> と比べればワイプ、上下の位置 <code>st.y</code> と比べれば" +
        "縦のワイプです。画面の中心からの距離と比べると、まん中から丸く開く<b>アイリス</b>（昔の映画や、アニメの最後によくある切り替え）になります。" +
        "中心から角までは 約 0.707 なので、円の半径を <code>p * 0.75</code> にすると、<code>p</code> が 1 になる前に画面全体を覆えます。" +
        "<code>step</code> を <code>smoothstep</code> に替えれば、ふちのぼけた円にもできます。</p>",
      challenge: {
        starterCode: sh(
          PICTURE_FN +
            NIGHT_FN +
            transitionMain(
              "  float d = distance(st, vec2(0.5));  // 画面の中心からの距離\n" +
                "  // ここで、中心から半径 p * 0.75 の円の中を夜（1）にしよう（いまはワイプ）\n" +
                "  float m = step(st.x, p);\n",
            ),
        ),
        task: "m を step(d, p * 0.75) にして、夜の絵が画面の中心から丸く広がるようにしよう。",
        validators: [
          { kind: "compiles" },
          // At u_time = 1 the circle has radius 0.53: night over the sun and the hill,
          // day in the corners.
          {
            kind: "allOf",
            of: [
              { kind: "pixelApprox", x: 0.7708, y: 0.7708, rgb: [0.08, 0.07, 0.24] },
              { kind: "pixelApprox", x: 0.7292, y: 0.1042, rgb: [0.03, 0.14, 0.12] },
              { kind: "pixelApprox", x: 0.0208, y: 0.8125, rgb: [0.52, 0.75, 0.95] },
              { kind: "pixelApprox", x: 0.0208, y: 0.0208, rgb: HILL },
              { kind: "pixelApprox", x: 0.9792, y: 0.9792, rgb: [0.59, 0.84, 1] },
            ],
            message: "夜の絵が、中心から丸く広がっていません。float m = step(d, p * 0.75); です（中心からの距離 d が、半径 p * 0.75 以下の所が夜）",
          },
        ],
        hints: ["st.x の代わりに、中心からの距離 d を比べる", "float m = step(d, p * 0.75);"],
        solution: sh(
          PICTURE_FN +
            NIGHT_FN +
            transitionMain(
              "  float d = distance(st, vec2(0.5));  // 画面の中心からの距離\n" +
                "  float m = step(d, p * 0.75);        // 半径 p * 0.75 の円の中が 1（夜）\n",
            ),
        ),
      },
    },
    {
      id: "glsl-dissolve",
      title: "ノイズで溶ける: ディゾルブ",
      explanation:
        "<p>比べる相手を<b>ノイズ</b>にすると、値の小さい所から虫食いのように切り替わり、溶けるような<b>ディゾルブ</b>になります。" +
        "ゲームで敵が燃え尽きて消える演出も、同じしくみです（絵を切り替える代わりに透明にします）。さらに「もうすぐ切り替わる所」、つまり " +
        "<code>n</code> が <code>p</code> から <code>p + 0.08</code> の間にある所に明るい色を塗ると、燃えるふちができます。下のコードのふちは " +
        "<code>n</code> だけから計算しているので、<code>n</code> をノイズに替えれば、いっしょにノイズの形へ変わります。</p>",
      challenge: {
        starterCode: shHigh(
          PICTURE_FN +
            NIGHT_FN +
            NOISE_FN +
            transitionMain(
              "  // ここで、比べる値 n を、8 マス分の細かさのノイズにしよう（いまは横の位置 = ワイプ）\n" +
                "  float n = st.x;\n" +
                "  float m = step(n, p);  // n が p 以下になった所から夜へ\n",
              EMBER,
            ),
        ),
        task: "n を noise(st * 8.0) にして、燃えるふちを広げながら、虫食いのように夜の絵へ溶けていくようにしよう。",
        validators: [
          { kind: "compiles" },
          // At u_time = 1: night, two holes that still show the day, and the edge about to turn.
          {
            kind: "allOf",
            of: [
              { kind: "pixelApprox", x: 0.8542, y: 0.6042, rgb: [0.12, 0.08, 0.29] },
              { kind: "pixelApprox", x: 0.3542, y: 0.4792, rgb: [0.36, 0.56, 0.84] },
              { kind: "pixelApprox", x: 0.3958, y: 0.1042, rgb: HILL },
              { kind: "pixelApprox", x: 0.1042, y: 0.4792, rgb: [1, 0.5, 0.1] },
            ],
            message: "溶け方が違います。float n = noise(st * 8.0); と、8 マス分の細かさのノイズを p と比べましょう",
          },
        ],
        hints: ["st.x の代わりに、場所ごとにばらばらな値を比べる", "float n = noise(st * 8.0);"],
        solution: shHigh(
          PICTURE_FN +
            NIGHT_FN +
            NOISE_FN +
            transitionMain(
              "  float n = noise(st * 8.0);  // 場所ごとに違う 0〜1 の値\n" + "  float m = step(n, p);       // n が p 以下になった所から夜へ\n",
              EMBER,
            ),
        ),
      },
    },
  ],
};
