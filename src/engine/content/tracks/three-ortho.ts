// The three-ortho track's lessons, loaded on demand (see ../index.ts).

import type { Track } from "../types.js";
import { BACKGROUND } from "./shared-three.js";

/** The three faces of a cube seen from (d, d, d), as MeshNormalMaterial draws them. */
const GREEN_TOP: [number, number, number] = [0.5, 0.91, 0.79];
const PINK_SIDE: [number, number, number] = [0.86, 0.29, 0.79];
const BLUE_FRONT: [number, number, number] = [0.15, 0.29, 0.79];
const GOLD: [number, number, number] = [1, 0.84, 0];
const SEA_GREEN: [number, number, number] = [0.24, 0.7, 0.44];
const TOMATO: [number, number, number] = [1, 0.39, 0.28];

/** The first lesson: four posters of one size, each further away; `camera` follows. */
const posters = (camera: string): string =>
  "// 同じ大きさの板を 4枚、右へ行くほど遠くに置く\n" +
  "['tomato', 'gold', 'mediumseagreen', 'deepskyblue'].forEach((color, i) => {\n" +
  "  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 3.2), new THREE.MeshBasicMaterial({ color }));\n" +
  "  board.position.set(-2.1 + i * 1.4, 0, -i * 4);\n" +
  "  scene.add(board);\n" +
  "});\n\n" +
  camera;

/** The view box shared by the lessons: `size` from the centre to the top. */
const box = (size: string): string =>
  "const aspect = renderer.domElement.width / renderer.domElement.height;\n" +
  `const size = ${size};  // 画面の中心から上の端までの長さ\n` +
  "const ortho = new THREE.OrthographicCamera(-size * aspect, size * aspect, size, -size, 0.1, 100);\n";

/** The isometric lesson: a small staircase of cubes; `place` puts the camera. */
const stairs = (place: string): string =>
  "// 立方体を積んだ階段（面の向きで色が変わる）\n" +
  "for (let x = 0; x < 3; x++) {\n" +
  "  for (let y = 0; y <= x; y++) {\n" +
  "    const cube = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshNormalMaterial());\n" +
  "    cube.position.set(1 - x, y - 0.5, 0);\n" +
  "    scene.add(cube);\n" +
  "  }\n" +
  "}\n\n" +
  box("3") +
  place +
  "return ortho;\n";

/** The zoom lesson: a target seen by a wide orthographic camera; `change` follows. */
const target = (change: string): string =>
  "// 的（中心ほど手前にある円を 3枚重ねる）\n" +
  "[['white', 1.2], ['tomato', 0.8], ['gold', 0.4]].forEach(([color, radius], i) => {\n" +
  "  const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 64), new THREE.MeshBasicMaterial({ color }));\n" +
  "  disc.position.z = i * 0.1;\n" +
  "  scene.add(disc);\n" +
  "});\n\n" +
  box("3") +
  "ortho.position.z = 5;\n" +
  change +
  "return ortho;\n";

export const track: Track = {
  id: "three-ortho",
  domain: "three",
  title: "平行投影のカメラ",
  summary: "遠くの物も小さくならない OrthographicCamera。図面やゲームのように見せ、斜め上から見下ろし、zoom で拡大する。",
  icon: "📐",
  lessons: [
    {
      id: "three-ortho-camera",
      title: "遠近をなくす: OrthographicCamera",
      explanation:
        "<p>いつもの <code>PerspectiveCamera</code> は、人の目と同じように遠い物ほど小さく写します。図面・グラフ・2D の UI・パズルゲームでは、" +
        "距離に関係なく<b>同じ大きさ</b>で写る平行投影が向いています。<code>new THREE.OrthographicCamera(left, right, top, bottom, near, far)</code> は、" +
        "角度の代わりに<b>写す範囲の箱</b>を長さで決めます。縦を <code>size</code>、横を <code>size * aspect</code>（画面の縦横比を掛けた長さ）にするのが定番で、" +
        "縦横比を掛け忘れると絵が横に伸びます。この練習環境では、最後に <code>return ortho;</code> で返したカメラで描きます" +
        "（自分のアプリでは <code>renderer.render(scene, ortho)</code> に渡します）。</p>",
      challenge: {
        starterCode: posters(
          "// ここで、OrthographicCamera を作って return しよう（いまは、いつものカメラなので遠い板ほど小さい）\n" +
            "const aspect = renderer.domElement.width / renderer.domElement.height;\n" +
            "const size = 3;  // 画面の中心から上の端までの長さ\n",
        ),
        task: "範囲が横 ±size * aspect、縦 ±size の OrthographicCamera を作り、z = 5 に置いて return し、4枚の板を同じ大きさで写そう。",
        validators: [
          { kind: "noError" },
          { kind: "sourceMatches", pattern: "new\\s+THREE\\.OrthographicCamera\\(", message: "new THREE.OrthographicCamera(…) で、平行投影のカメラを作りましょう" },
          // The second and third boards at y = ±1.3 (the usual camera draws them too
          // small to reach there), and nothing above them.
          {
            kind: "allOf",
            of: [
              { kind: "pixelApprox", x: 0.4063, y: 0.2813, rgb: GOLD },
              { kind: "pixelApprox", x: 0.4063, y: 0.7188, rgb: GOLD },
              { kind: "pixelApprox", x: 0.5938, y: 0.2813, rgb: SEA_GREEN },
              { kind: "pixelApprox", x: 0.5938, y: 0.7188, rgb: SEA_GREEN },
              { kind: "pixelApprox", x: 0.4063, y: 0.8438, rgb: BACKGROUND },
            ],
            message: "奥の板が手前の板と同じ大きさになっていません。範囲は (-size * aspect, size * aspect, size, -size, 0.1, 100) です。最後に return ortho; で、作ったカメラを返しましょう",
          },
        ],
        hints: [
          "const ortho = new THREE.OrthographicCamera(-size * aspect, size * aspect, size, -size, 0.1, 100);",
          "ortho.position.z = 5;\nreturn ortho;",
        ],
        solution: posters(box("3") + "ortho.position.z = 5;  // 手前に下がる（近づけても遠ざけても、写る大きさは同じ）\n" + "return ortho;          // このカメラで描く\n"),
      },
    },
    {
      id: "three-ortho-isometric",
      title: "斜め上から見る: アイソメトリック",
      explanation:
        "<p>街づくりゲームや部屋のイラストでよく見る、斜め上からの絵は<b>アイソメトリック</b>（等角投影）です。平行投影のカメラを " +
        "<code>(10, 10, 10)</code> のように x・y・z が<b>同じ</b>位置へ置き、<code>lookAt(0, 0, 0)</code> で原点へ向けると、立方体の 3つの面が同じ大きさに見え、" +
        "3方向の辺も同じ長さで写ります。遠近がないので、画面のどこに置いた物も同じ形になり、マスの上に並べやすくなります。" +
        "平行投影では距離を変えても大きさは変わらないので、10 は「物に埋まらない距離」なら何でもかまいません。</p>",
      challenge: {
        starterCode: stairs("ortho.position.set(0, 0, 10);  // ここで、斜め上の (10, 10, 10) から原点を見下ろそう（いまは真正面）\northo.lookAt(0, 0, 0);\n"),
        task: "カメラを (10, 10, 10) に置いて原点へ向け、階段を斜め上から見下ろそう。",
        validators: [
          { kind: "noError" },
          {
            kind: "cameraPositioned",
            position: [10, 10, 10],
            tol: 9, // any (d, d, d) from (5, 5, 5) to (15, 15, 15) draws the same picture
            message: "カメラを斜め上の (10, 10, 10) に置きましょう: ortho.position.set(10, 10, 10);",
          },
          // Down the middle: the right side of the second step, its top, and the front of the first.
          {
            kind: "allOf",
            of: [
              { kind: "pixelApprox", x: 0.4688, y: 0.7188, rgb: PINK_SIDE },
              { kind: "pixelApprox", x: 0.4688, y: 0.8438, rgb: GREEN_TOP },
              { kind: "pixelApprox", x: 0.4688, y: 0.6563, rgb: GREEN_TOP },
              { kind: "pixelApprox", x: 0.5313, y: 0.4688, rgb: PINK_SIDE },
              { kind: "pixelApprox", x: 0.4688, y: 0.4688, rgb: BLUE_FRONT },
            ],
            message: "斜め上からの見え方になっていません。ortho.position.set(10, 10, 10); のあとに ortho.lookAt(0, 0, 0); で原点を向けましょう",
          },
        ],
        hints: ["position を (10, 10, 10) に変える。向きは lookAt(0, 0, 0) のまま", "ortho.position.set(10, 10, 10);\northo.lookAt(0, 0, 0);"],
        solution: stairs("ortho.position.set(10, 10, 10);  // x・y・z を同じにすると、3つの面が同じ大きさに見える\northo.lookAt(0, 0, 0);\n"),
      },
    },
    {
      id: "three-ortho-zoom",
      title: "近づいても大きくならない: zoom",
      explanation:
        "<p>平行投影では、カメラを近づけても写る範囲が変わらないので、<b>大きさは変わりません</b>（近づけすぎると、物がカメラの後ろへ回って消えるだけです）。" +
        "拡大するには、カメラの <code>zoom</code> を変えます。<code>2</code> にすると写す範囲が半分になり、物が 2倍の大きさに写ります。" +
        "<code>zoom</code> は「視野角」と同じく投影の設定なので、変えたあとに <code>updateProjectionMatrix()</code> を呼ばないと反映されません。" +
        "地図や図面のホイール拡大は、この値をホイールの量で変えて作ります。</p>",
      challenge: {
        starterCode: target("ortho.position.z = 2;  // 近づけてみたけれど、大きさは変わらない。ここで zoom を使って 2倍に拡大しよう\n"),
        task: "ortho.zoom を 2 にして updateProjectionMatrix() を呼び、的を 2倍の大きさで写そう。",
        validators: [
          { kind: "noError" },
          {
            kind: "sourceMatches",
            pattern: "updateProjectionMatrix\\(",
            message: "zoom を変えたら ortho.updateProjectionMatrix(); を呼んで、投影を計算し直しましょう",
          },
          // Twice as large: white out to 0.4 of the height from the middle, red to 0.27.
          {
            kind: "allOf",
            of: [
              { kind: "pixelApprox", x: 0.4688, y: 0.2188, rgb: [1, 1, 1] },
              { kind: "pixelApprox", x: 0.4688, y: 0.7813, rgb: [1, 1, 1] },
              { kind: "pixelApprox", x: 0.5313, y: 0.2813, rgb: TOMATO },
              { kind: "pixelApprox", x: 0.5313, y: 0.7188, rgb: TOMATO },
              { kind: "pixelApprox", x: 0.5313, y: 0.9688, rgb: BACKGROUND },
            ],
            message: "的が 2倍の大きさになっていません。ortho.zoom = 2; にしましょう",
          },
        ],
        hints: ["拡大率は ortho.zoom。変えたら投影を計算し直す", "ortho.zoom = 2;\northo.updateProjectionMatrix();"],
        solution: target("ortho.zoom = 2;                  // 写す範囲を半分に = 2倍に拡大\northo.updateProjectionMatrix();  // 投影の設定を変えたら、計算し直す\n"),
      },
    },
  ],
};
