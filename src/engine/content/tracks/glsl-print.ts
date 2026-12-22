// The glsl-print track's lessons, loaded on demand (see ../index.ts).

import type { Track } from "../types.js";
import { HASH_FN, PICTURE_FN, sh, shHigh } from "./shared-glsl.js";

/** Brightness of a colour (the weights of the greyscale lesson). */
const LUM_FN =
  "// 色の明るさ（「白黒にする」と同じ重み）\n" +
  "float luminance(vec3 c) {\n" +
  "  return dot(c, vec3(0.2126, 0.7152, 0.0722));\n" +
  "}\n\n";

/** The halftone lesson's main(): `radius` sets the dot radius r from gray. */
const halftoneMain = (radius: string): string =>
  "void main() {\n" +
  "  vec2 st = gl_FragCoord.xy / u_resolution;\n" +
  "  vec2 pos = st * 20.0;\n" +
  "  vec2 center = (floor(pos) + 0.5) / 20.0;    // マスの中心\n" +
  "  float gray = luminance(picture(center));    // その場所の、絵の明るさ\n" +
  radius +
  "  float ink = 1.0 - step(r, distance(fract(pos), vec2(0.5)));  // 点の中ならインク\n" +
  "  vec3 col = mix(vec3(0.96, 0.94, 0.88), vec3(0.1, 0.12, 0.3), ink);  // 紙の色と、インクの色\n" +
  "  gl_FragColor = vec4(col, 1.0);\n}";

/** The hatching lesson's main(): `cross` adds the second set of lines. */
const hatchMain = (cross: string): string =>
  "void main() {\n" +
  "  vec2 st = gl_FragCoord.xy / u_resolution;\n" +
  "  float gray = luminance(picture(st));\n" +
  "  float ink = 0.0;\n" +
  "  // 1段目: 明るさ 0.7 より暗い所に、右下がりの斜線\n" +
  "  if (gray < 0.7) ink = step(0.7, fract((st.x + st.y) * 16.0));\n" +
  cross +
  "  vec3 col = mix(vec3(0.96, 0.94, 0.88), vec3(0.15, 0.12, 0.1), ink);  // 紙の色と、ペンの色\n" +
  "  gl_FragColor = vec4(col, 1.0);\n}";

/** The film-grain lesson's main(): `grain` changes col. */
const grainMain = (grain: string): string =>
  "void main() {\n" +
  "  vec2 st = gl_FragCoord.xy / u_resolution;\n" +
  "  vec3 col = picture(st);\n" +
  grain +
  "  gl_FragColor = vec4(col, 1.0);\n}";

export const track: Track = {
  id: "glsl-print",
  domain: "glsl",
  title: "印刷と手描きの質感",
  summary: "絵の明るさを、点の大きさ（網点）や線の重なり（ハッチング）に置きかえ、乱数でフィルムの粒子をのせる。",
  icon: "📰",
  lessons: [
    {
      id: "glsl-halftone",
      title: "網点: 暗い所ほど大きな点",
      explanation:
        "<p>新聞の写真やポップアートを近くで見ると、同じ濃さのインクの<b>点の大きさ</b>だけで濃淡を出しています（<b>網点</b>、ハーフトーン）。" +
        "シェーダーでは、マスに区切ってマスの中心の明るさを読み、暗いほど大きな円を描きます。インクの量は円の<b>面積</b>で決まり、面積は半径の 2乗に" +
        "比例するので、半径は <code>sqrt(1.0 - gray)</code> に比例させます。まっすぐ <code>1.0 - gray</code> にすると、中くらいの明るさが白っぽくなりすぎます。" +
        "<code>0.6</code> は、いちばん暗い所で隣の点とくっつく大きさです。</p>",
      challenge: {
        starterCode: sh(
          PICTURE_FN +
            LUM_FN +
            halftoneMain("  // ここで、暗い所ほど大きな点になる半径 r を求めよう（いまはどこも同じ大きさ）\n  float r = 0.3;\n"),
        ),
        task: "r を 0.6 * sqrt(1.0 - gray) にして、点の大きさで空・太陽・丘の濃淡を描こう。",
        validators: [
          { kind: "compiles" },
          // Between the dots of the dark hill, between those of the bright sun, and
          // at the edge of a mid-grey dot in the sky (paper without the square root).
          {
            kind: "allOf",
            of: [
              { kind: "pixelApprox", x: 0.1042, y: 0.0208, rgb: [0.1, 0.12, 0.3] },
              { kind: "pixelApprox", x: 0.6042, y: 0.0208, rgb: [0.1, 0.12, 0.3] },
              { kind: "pixelApprox", x: 0.6042, y: 0.5625, rgb: [0.96, 0.94, 0.88] },
              { kind: "pixelApprox", x: 0.6458, y: 0.5625, rgb: [0.96, 0.94, 0.88] },
              { kind: "pixelApprox", x: 0.0625, y: 0.7292, rgb: [0.1, 0.12, 0.3] },
              { kind: "pixelApprox", x: 0.3125, y: 0.7292, rgb: [0.1, 0.12, 0.3] },
            ],
            message: "点の大きさが違います。r = 0.6 * sqrt(1.0 - gray); と、暗さ（1.0 - gray）の平方根に比例させましょう",
          },
        ],
        hints: ["暗さは 1.0 - gray。面積を暗さに合わせるには平方根", "float r = 0.6 * sqrt(1.0 - gray);"],
        solution: sh(PICTURE_FN + LUM_FN + halftoneMain("  float r = 0.6 * sqrt(1.0 - gray);           // 面積が暗さに比例する半径\n")),
      },
    },
    {
      id: "glsl-hatching",
      title: "ハッチング: 斜線を重ねて暗くする",
      explanation:
        "<p>ペン画では、影を塗りつぶす代わりに<b>斜線</b>を引き、もっと暗い所には<b>逆向きの斜線を重ねます</b>（クロスハッチング）。" +
        "<code>st.x + st.y</code> が同じ点は右下がりの斜めに並ぶので、その <code>fract</code> を <code>step</code> で切れば右下がりの縞になります。" +
        "引き算の <code>st.x - st.y</code> にすると、向きが逆の右上がりの縞です。2組の線は <code>max</code> で重ねます。足し算だと、線が交わる所だけ 1 を" +
        "超えてしまいます。</p>",
      challenge: {
        starterCode: sh(PICTURE_FN + LUM_FN + hatchMain("  // ここで、明るさ 0.4 より暗い所に、逆向き（右上がり）の斜線を重ねよう\n\n")),
        task: "gray が 0.4 より小さい所で、ink を max(ink, step(0.7, fract((st.x - st.y) * 16.0))) にして、暗い所の斜線を交差させよう。",
        validators: [
          { kind: "compiles" },
          // In the dark hill: two points on the new lines and two on the first ones.
          {
            kind: "allOf",
            of: [
              { kind: "pixelApprox", x: 0.3125, y: 0.1458, rgb: [0.15, 0.12, 0.1] },
              { kind: "pixelApprox", x: 0.5625, y: 0.2708, rgb: [0.15, 0.12, 0.1] },
              { kind: "pixelApprox", x: 0.1875, y: 0.1042, rgb: [0.15, 0.12, 0.1] },
              { kind: "pixelApprox", x: 0.6875, y: 0.1042, rgb: [0.15, 0.12, 0.1] },
            ],
            message: "丘の斜線が交差していません。gray < 0.4 の所で ink = max(ink, step(0.7, fract((st.x - st.y) * 16.0))); と、1段目の線を残したまま重ねましょう",
          },
          // Paper between the lines, and a sky point where only the new lines would be.
          {
            kind: "allOf",
            of: [
              { kind: "pixelApprox", x: 0.0208, y: 0.0625, rgb: [0.96, 0.94, 0.88] },
              { kind: "pixelApprox", x: 0.6875, y: 0.2708, rgb: [0.96, 0.94, 0.88] },
            ],
            message: "2段目の斜線は、明るさ 0.4 より暗い所（丘）だけに引きましょう（空まで交差させたり、塗りつぶしたりしない）",
          },
        ],
        hints: ["1段目と同じ形で、条件を gray < 0.4 に、st.x + st.y を st.x - st.y に替える", "if (gray < 0.4) ink = max(ink, step(0.7, fract((st.x - st.y) * 16.0)));"],
        solution: sh(
          PICTURE_FN +
            LUM_FN +
            hatchMain(
              "  // 2段目: 明るさ 0.4 より暗い所に、右上がりの斜線を重ねる\n" +
                "  if (gray < 0.4) ink = max(ink, step(0.7, fract((st.x - st.y) * 16.0)));\n",
            ),
        ),
      },
    },
    {
      id: "glsl-film-grain",
      title: "フィルムの粒子: ピクセルごとの乱数を足す",
      explanation:
        "<p>フィルム写真のざらつき（<b>グレイン</b>）は、ピクセルごとの乱数を色に足して作ります。0〜1 の乱数をそのまま足すと全体が明るくなるので、" +
        "<code>random(…) - 0.5</code> で -0.5〜0.5 にして、明るくなる点と暗くなる点を同じだけ作ります。乱数に渡すのは 0〜1 の <code>st</code> ではなく、" +
        "ピクセルの番号そのものの <code>gl_FragCoord.xy</code> です。<code>u_time</code> で番号をずらすと、映画のように粒子が毎コマ入れ替わります。" +
        "少し足すと、なめらかすぎるグラデーションの縞（バンディング）を目立たなくする効果もあります。</p>",
      challenge: {
        starterCode: shHigh(
          PICTURE_FN +
            HASH_FN +
            grainMain(
              "  float n = random(floor(gl_FragCoord.xy) + floor(u_time * 12.0));  // ピクセルごとの乱数。1秒に 12回入れ替わる\n" +
                "  // ここで、-0.5〜0.5 にした乱数を 0.4 倍して、col に足そう\n",
            ),
        ),
        task: "col に (n - 0.5) * 0.4 を足して、絵全体の明るさは変えずに、フィルムのようにざらつかせよう。",
        validators: [
          { kind: "compiles" },
          // Two points the grain brightens, two it darkens.
          {
            kind: "allOf",
            of: [
              { kind: "pixelApprox", x: 0.4375, y: 0.7708, rgb: [0.7, 0.92, 1] },
              { kind: "pixelApprox", x: 0.7708, y: 0.0208, rgb: [0.3, 0.6, 0.35] },
              { kind: "pixelApprox", x: 0.3958, y: 0.4375, rgb: [0.15, 0.35, 0.64] },
              { kind: "pixelApprox", x: 0.9375, y: 0.8125, rgb: [0.32, 0.55, 0.75] },
            ],
            message: "粒子の強さか、中心が違います。col += (n - 0.5) * 0.4; と、0.5 を引いてから足しましょう（引かないと、全体が明るくなります）",
          },
        ],
        hints: ["0.5 を引いてから足すと、全体の明るさは変わらない", "col += (n - 0.5) * 0.4;"],
        solution: shHigh(
          PICTURE_FN +
            HASH_FN +
            grainMain(
              "  float n = random(floor(gl_FragCoord.xy) + floor(u_time * 12.0));  // ピクセルごとの乱数。1秒に 12回入れ替わる\n" +
                "  col += (n - 0.5) * 0.4;  // 明るくなる点と暗くなる点が、同じだけできる\n",
            ),
        ),
      },
    },
  ],
};
