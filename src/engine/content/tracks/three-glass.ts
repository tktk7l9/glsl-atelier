// The three-glass track's lessons, loaded on demand (see ../index.ts).

import type { Track } from "../types.js";

/** The glass lessons' wall: two colours, split down the middle. */
const WALL =
  "// 奥の壁: 左が赤、右が青\n" +
  "[['tomato', -5], ['royalblue', 5]].forEach(([color, x]) => {\n" +
  "  const wall = new THREE.Mesh(new THREE.PlaneGeometry(10, 12), new THREE.MeshBasicMaterial({ color }));\n" +
  "  wall.position.set(x, 0, -3);\n" +
  "  scene.add(wall);\n" +
  "});\n\n";

const glassBall = (material: string): string =>
  WALL + "const ball = new THREE.Mesh(\n" + "  new THREE.SphereGeometry(1, 64, 32),\n" + material + ");\n" + "scene.add(ball);\n";

/** The coloured-glass lesson: one material on a large and a small ball, one
 *  above the other so that both are on the centre line at any aspect. */
const colouredGlass = (options: string): string =>
  "scene.background = new THREE.Color('white');\n\n" +
  "const glass = new THREE.MeshPhysicalMaterial({\n" +
  "  transmission: 1,\n" +
  "  roughness: 0,\n" +
  "  ior: 1.2,\n" +
  "  thickness: 1,\n" +
  options +
  "});\n\n" +
  "// 同じマテリアルの、大きい玉と小さい玉\n" +
  "[[0.7, 1.6], [-1.9, 0.5]].forEach(([y, scale]) => {\n" +
  "  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), glass);\n" +
  "  ball.position.y = y;\n" +
  "  ball.scale.setScalar(scale);\n" +
  "  scene.add(ball);\n" +
  "});\n";

/** The mirror lesson: a mirror ball among four coloured boxes; `shoot` fills its map. */
const mirrorBall = (shoot: string): string =>
  "scene.background = new THREE.Color('midnightblue');\n\n" +
  "// 鏡の玉のまわりに置いた、4つの物\n" +
  "[['tomato', 6, 0, 2], ['gold', -6, 0, 2], ['mediumseagreen', 0, 6, 2], ['deepskyblue', 0, -6, 2]].forEach(([color, x, y, z]) => {\n" +
  "  const block = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 5), new THREE.MeshBasicMaterial({ color }));\n" +
  "  block.position.set(x, y, z);\n" +
  "  scene.add(block);\n" +
  "});\n\n" +
  "// まわりを写す先（6面の画像）と、そこへ 6方向を撮るカメラ\n" +
  "const target = new THREE.WebGLCubeRenderTarget(256);\n" +
  "const cubeCamera = new THREE.CubeCamera(0.1, 50, target);\n\n" +
  "const mirror = new THREE.Mesh(\n" +
  "  new THREE.SphereGeometry(1.8, 64, 32),\n" +
  "  new THREE.MeshBasicMaterial({ envMap: target.texture }),  // まわりの画像をそのまま映す\n" +
  ");\n" +
  "scene.add(mirror);\n" +
  shoot;

export const track: Track = {
  id: "three-glass",
  domain: "three",
  title: "ガラスと鏡",
  summary: "transmission で向こう側をゆがめて透かし、厚いほど濃くなる色ガラスにし、CubeCamera でまわりを撮って鏡に映す。",
  icon: "🔮",
  lessons: [
    {
      id: "three-glass-transmission",
      title: "向こう側がゆがむ: transmission",
      explanation:
        "<p><code>transparent</code> と <code>opacity</code> の半透明は、うしろの色と混ぜるだけなので、景色はゆがまず、玉は薄い膜のように見えます。" +
        "<code>MeshPhysicalMaterial</code> の <code>transmission: 1</code> は、不透明な物を先に別の画像へ描いておき、それを<b>屈折した位置で読む</b>ことで、" +
        "光を通すガラスを表します。曲がり方は <code>ior</code>（屈折率。水 1.33、ガラス 1.5）と <code>thickness</code>（中を通る長さ）で決まります。" +
        "three.js は玉に入るときの曲がりだけを計算するので、<code>thickness</code> を実際の直径より大きくすると、本物のガラス玉のように左右が逆に見えます。もう一度描く分だけ重いので、使う物は絞ります。</p>",
      challenge: {
        starterCode: glassBall(
          "  // ここで、光を通して曲げるガラスにしよう（いまは、色を混ぜるだけの半透明）\n" +
            "  new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.2, roughness: 0 }),\n",
        ),
        task: "マテリアルを transmission: 1、ior: 1.5、thickness: 12、roughness: 0 の MeshPhysicalMaterial にして、向こう側が左右逆に見えるガラス玉にしよう。",
        validators: [
          { kind: "noError" },
          { kind: "sourceMatches", pattern: "transmission\\s*[:=]", message: "MeshPhysicalMaterial の transmission を 1 にして、光を通しましょう" },
          { kind: "materialOf", material: "MeshPhysicalMaterial" },
          // Through the ball, right of the middle shows the red wall and left the blue one.
          {
            kind: "allOf",
            of: [
              { kind: "pixelApprox", x: 0.5313, y: 0.4688, rgb: [0.98, 0.38, 0.28] },
              { kind: "pixelApprox", x: 0.5313, y: 0.5938, rgb: [0.98, 0.38, 0.28] },
              { kind: "pixelApprox", x: 0.4688, y: 0.4063, rgb: [0.25, 0.4, 0.87] },
              { kind: "pixelApprox", x: 0.4688, y: 0.5313, rgb: [0.25, 0.4, 0.87] },
            ],
            message: "玉ごしの左右が逆に見えていません。transmission: 1, ior: 1.5, thickness: 12 にして、transparent と opacity は外しましょう",
          },
        ],
        hints: ["transparent と opacity は使わない。transmission が光を通す割合", "new THREE.MeshPhysicalMaterial({ transmission: 1, ior: 1.5, thickness: 12, roughness: 0 }),"],
        solution: glassBall("  new THREE.MeshPhysicalMaterial({ transmission: 1, ior: 1.5, thickness: 12, roughness: 0 }),\n"),
      },
    },
    {
      id: "three-glass-attenuation",
      title: "厚いほど濃い色: attenuationColor",
      explanation:
        "<p>色のついたガラスやジュースは、<b>厚い所ほど色が濃く</b>なります。<code>color</code> で色をつけると、厚さに関係なく同じ濃さになり、" +
        "色紙を貼ったように見えます。<code>attenuationColor</code> と <code>attenuationDistance</code> は「<code>attenuationDistance</code> だけ進むと、" +
        "白い光がこの色になる」という指定で、通る距離が長いほど色が濃くなります。通る距離は <code>thickness</code> に物の拡大率を掛けた長さなので、" +
        "同じマテリアルでも、小さい玉は淡く、大きい玉は濃くなります。</p>",
      challenge: {
        starterCode: colouredGlass("  color: 'salmon',  // ここで、厚いほど濃くなる色のつけ方に替えよう（いまは、どちらの玉も同じ濃さ）\n"),
        task: "color の代わりに attenuationColor: new THREE.Color('salmon') と attenuationDistance: 1 を指定して、大きい玉ほど濃い色ガラスにしよう。",
        validators: [
          { kind: "noError" },
          {
            kind: "sourceMatches",
            pattern: "attenuationDistance\\s*[:=]",
            message: "attenuationColor と attenuationDistance で、進むほど濃くなる色をつけましょう",
          },
          // The large ball deep, the small one pale (color alone makes both the same).
          {
            kind: "allOf",
            of: [
              { kind: "pixelApprox", x: 0.4688, y: 0.5938, rgb: [0.97, 0.32, 0.27] },
              { kind: "pixelApprox", x: 0.5313, y: 0.7188, rgb: [0.97, 0.32, 0.27] },
              { kind: "pixelApprox", x: 0.4688, y: 0.1563, rgb: [0.98, 0.71, 0.67] },
              { kind: "pixelApprox", x: 0.5313, y: 0.1563, rgb: [0.98, 0.71, 0.67] },
            ],
            message: "大きい玉が濃く、小さい玉が淡くなっていません。attenuationColor: new THREE.Color('salmon'), attenuationDistance: 1 にして、color の行は消しましょう",
          },
        ],
        hints: ["color の行を、attenuationColor と attenuationDistance の 2行に替える", "attenuationColor: new THREE.Color('salmon'),\nattenuationDistance: 1,"],
        solution: colouredGlass("  attenuationColor: new THREE.Color('salmon'),  // この色へ近づいていく\n" + "  attenuationDistance: 1,                       // 1 進むと、ちょうどその色になる\n"),
      },
    },
    {
      id: "three-cube-camera",
      title: "まわりの物を映す: CubeCamera",
      explanation:
        "<p><code>scene.environment</code> に入れた画像は背景の映り込みには便利ですが、<b>同じシーンに置いた物</b>は映りません。<code>CubeCamera</code> は、" +
        "自分のいる場所から上下左右前後の 6方向を撮って、<code>WebGLCubeRenderTarget</code> の画像に残すカメラです。その画像をマテリアルの " +
        "<code>envMap</code> に渡せば、まわりの物が映る鏡になります。撮影は <code>cubeCamera.update(renderer, scene)</code> で行います。" +
        "撮る間は <code>mirror.visible = false</code> で鏡を隠します。描き込んでいる最中の画像を、鏡が同時に読むことはできないからです。物が動くなら" +
        "毎フレーム撮り直しますが、1回で 6枚描くので、動かない場面では 1回だけにします。</p>",
      challenge: {
        starterCode: mirrorBall("\n// ここで、鏡を隠してから cubeCamera でまわりを撮り、また見せよう（いまは真っ黒）\n"),
        task: "mirror を隠し、cubeCamera.update(renderer, scene) でまわりを撮ってから、もう一度見えるようにしよう。",
        validators: [
          { kind: "noError" },
          {
            kind: "sourceMatches",
            pattern: "cubeCamera\\.update\\(",
            message: "cubeCamera.update(renderer, scene); で、まわりを撮りましょう",
          },
          // The block below and the one above, as they show in the ball, and the background in its middle.
          {
            kind: "allOf",
            of: [
              { kind: "pixelApprox", x: 0.4688, y: 0.2813, rgb: [0, 0.75, 1] },
              { kind: "pixelApprox", x: 0.5313, y: 0.2813, rgb: [0, 0.75, 1] },
              { kind: "pixelApprox", x: 0.4688, y: 0.7188, rgb: [0.24, 0.7, 0.44] },
              { kind: "pixelApprox", x: 0.5313, y: 0.7188, rgb: [0.24, 0.7, 0.44] },
              { kind: "pixelApprox", x: 0.4688, y: 0.4688, rgb: [0.1, 0.1, 0.44] },
            ],
            message: "まわりの物が映っていません。mirror.visible = false; で隠してから撮り、mirror.visible = true; で、また見えるようにしましょう",
          },
        ],
        hints: ["隠す → 撮る → 見せる の順。撮るのは cubeCamera.update(renderer, scene)", "mirror.visible = false;\ncubeCamera.update(renderer, scene);\nmirror.visible = true;"],
        solution: mirrorBall(
          "\nmirror.visible = false;              // 書き込み中の画像を読まないように隠す\n" +
            "cubeCamera.update(renderer, scene);  // 6方向を撮る\n" +
            "mirror.visible = true;               // また見せる\n",
        ),
      },
    },
  ],
};
