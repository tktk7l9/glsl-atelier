// The three-motion track's lessons, loaded on demand (see ../index.ts).

import type { Track } from "../types.js";

/** The frame-rate lessons: the same second on two screens; `step` moves `ball`
 *  in one frame of `delta` seconds. */
const twoScreens = (seconds: string, step: string): string =>
  "// 1秒に描く回数（fps）の違う 2つの画面で、同じ時間だけ動かしてみる\n" +
  "const run = (fps, y, color) => {\n" +
  "  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 16), new THREE.MeshBasicMaterial({ color }));\n" +
  "  ball.position.set(-2, y, 0);\n" +
  "  scene.add(ball);\n" +
  "  const delta = 1 / fps;  // 前のフレームからの秒数\n" +
  `  for (let frame = 0; frame < fps * ${seconds}; frame++) {\n` +
  step +
  "  }\n" +
  "};\n" +
  "run(60, 1, 'tomato');       // 上: 毎秒 60 回\n" +
  "run(20, -1, 'deepskyblue');  // 下: 毎秒 20 回\n";

/** The simulation lessons: a thrown ball leaving after-images; `step` is one
 *  frame of `delta` seconds. */
const thrown = (setup: string, frames: string, every: string, step: string): string =>
  "const delta = 1 / 60;  // 1フレームの秒数\n" +
  setup +
  "\n" +
  `for (let frame = 0; frame <= ${frames}; frame++) {\n` +
  `  // ${every}フレームごとに、いまの位置へ残像を置く\n` +
  `  if (frame % ${every} === 0) {\n` +
  "    const ghost = new THREE.Mesh(new THREE.SphereGeometry(0.25, 24, 12), new THREE.MeshBasicMaterial({ color: 'orange' }));\n" +
  "    ghost.position.copy(position);\n" +
  "    scene.add(ghost);\n" +
  "  }\n" +
  step +
  "}\n";

const GRAVITY_SETUP =
  "const position = new THREE.Vector3(-2, -2, 0);   // いまの位置\n" +
  "const velocity = new THREE.Vector3(2.45, 8, 0);  // 速度（1秒に進む量）。右上へ投げる\n";

const BOUNCE_SETUP =
  "const floor = new THREE.Mesh(new THREE.BoxGeometry(6, 0.3, 1), new THREE.MeshBasicMaterial({ color: 'slategray' }));\n" +
  "floor.position.y = -2.15;  // 上の面が y = -2 の床\n" +
  "scene.add(floor);\n\n" +
  "const radius = 0.25;  // ボールの半径\n" +
  "const position = new THREE.Vector3(-2.4, 2, 0);\n" +
  "const velocity = new THREE.Vector3(1.5, 0, 0);\n";

const FALL = "  velocity.y -= 9.8 * delta;                   // 重力が、速度を変える\n" + "  position.addScaledVector(velocity, delta);  // 速度が、位置を変える\n";

export const track: Track = {
  id: "three-motion",
  domain: "three",
  title: "速度と重力で動かす",
  summary: "経過時間を掛けてどの画面でも同じ速さにし、重力で放物線を描かせ、床で弾ませ、damp でなめらかに追いかける。",
  icon: "🏀",
  lessons: [
    {
      id: "three-delta-time",
      title: "どの画面でも同じ速さ: 経過時間を掛ける",
      explanation:
        "<p>描画ループで <code>x += 0.05</code> のように「1フレームに進む量」を書くと、毎秒 120 回描く画面では 2倍の速さになり、重くて描画が遅れると" +
        "遅くなります。速さは<b>「1秒に進む量」</b>で決めて、<b>前のフレームからの秒数</b> <code>delta</code> を掛けます。描く回数が少ない画面では " +
        "<code>delta</code> が大きくなって 1歩が広がるので、同じ時間に同じだけ進みます。実際のアプリでは <code>THREE.Timer</code> の " +
        "<code>getDelta()</code> で受け取ります。ここでは、毎秒 60 回と 20 回の画面で 1秒間動かした結果を並べています。</p>",
      challenge: {
        starterCode: twoScreens("1", "    // ここで、描く回数に関係なく 1秒で 4 進むようにしよう（いまは、毎秒 60 回の画面でしか正しくない）\n    ball.position.x += 4 / 60;\n"),
        task: "1フレームに進む量を 4 * delta にして、2つのボールが 1秒で同じ所まで進むようにしよう。",
        validators: [
          { kind: "noError" },
          // Both balls 4 to the right of where they started.
          {
            kind: "allOf",
            of: [
              { kind: "objectAt", position: [2, 1, 0], tol: 0.1 },
              { kind: "objectAt", position: [2, -1, 0], tol: 0.1 },
            ],
            message: "1秒後の位置がそろっていません。ball.position.x += 4 * delta; と、1フレームの秒数 delta を掛けましょう（4 / 60 は、毎秒 60 回の画面専用の値です）",
          },
        ],
        hints: ["1秒に進む量（4）に、このフレームの秒数を掛ける", "ball.position.x += 4 * delta;"],
        solution: twoScreens("1", "    ball.position.x += 4 * delta;  // 1秒に 4 進む速さ × 経過した秒数\n"),
      },
    },
    {
      id: "three-gravity",
      title: "投げ上げる: 速度と重力",
      explanation:
        "<p>物の動きは 2段で計算します。<b>速度</b>が位置を変え、<b>重力</b>が速度を変えます。重力は、下向きの速さを 1秒ごとに 9.8 ずつ増やす" +
        "はたらきなので、毎フレーム <code>velocity.y -= 9.8 * delta</code> とします。上向きだった速度は少しずつ減って 0 になり（いちばん高い所）、" +
        "そこから下向きに変わるので、位置は自然に<b>放物線</b>を描きます。軌道の式を覚えなくても、風や摩擦も「速度を変える 1行」を足すだけで表せます。" +
        "速度を先に、位置を後に更新する順番だと、ばねのような動きでも勢いが増えすぎず安定します。</p>",
      challenge: {
        starterCode: thrown(
          GRAVITY_SETUP,
          "98",
          "7",
          "  // ここで、毎フレーム速度の y から 9.8 * delta を引いて、重力をはたらかせよう（いまはまっすぐ飛んでいく）\n" +
            "  position.addScaledVector(velocity, delta);  // 速度が、位置を変える\n",
        ),
        task: "位置を進める前に velocity.y -= 9.8 * delta を足して、投げ上げたボールに放物線を描かせよう。",
        validators: [
          { kind: "noError" },
          // The after-images at the top of the curve (frame 49) and at its end.
          {
            kind: "allOf",
            of: [
              { kind: "objectAt", position: [0, 1.2, 0], tol: 0.3 },
              { kind: "objectAt", position: [2, -2, 0], tol: 0.35 },
            ],
            message: "ボールが放物線を描いていません。位置を進める前に velocity.y -= 9.8 * delta; で、速度を下向きに変えましょう（位置から引くと、まっすぐ落ちるだけです）",
          },
        ],
        hints: ["重力が変えるのは位置ではなく速度", "velocity.y -= 9.8 * delta;"],
        solution: thrown(GRAVITY_SETUP, "98", "7", FALL),
      },
    },
    {
      id: "three-bounce",
      title: "床で弾ませる: 速度を反転する",
      explanation:
        "<p>床に当たったら、縦の速度の<b>符号を反転</b>すると跳ね返ります。そのとき 1 より小さい数を掛けると、弾むたびに勢いが減って低くなります" +
        "（<b>反発係数</b>。0.8 なら、高さは 0.8² = 0.64 倍）。忘れやすいのが、<b>めり込みを直す</b>ことです。1フレームで床の下まで進んでしまうので、" +
        "位置を床の上に戻さないと、次のフレームでも「床の下」と判定されて、もう一度反転し、床に張り付いたり沈んだりします。" +
        "判定は中心ではなく、ボールの下の端 <code>position.y - radius</code> で行います。</p>",
      challenge: {
        starterCode: thrown(BOUNCE_SETUP, "192", "4", FALL + "  // ここで、ボールの下の端が床（y = -2）より下に来たら、床の上に戻して、縦の速度を反転しよう\n"),
        task: "position.y が -2 + radius より小さくなったら、position.y をその高さに戻し、velocity.y に -0.8 を掛けて弾ませよう。",
        validators: [
          { kind: "noError" },
          // The after-images at the tops of the first and second bounce (0.64 and 0.41 of the drop).
          {
            kind: "allOf",
            of: [
              { kind: "objectAt", position: [-0.05, 0.55, 0], tol: 0.15 },
              { kind: "objectAt", position: [1.8, -0.3, 0], tol: 0.15 },
            ],
            message: "弾み方が違います。床に着いたら position.y = -2 + radius; で戻し、velocity.y *= -0.8; で向きを逆にしましょう（-1 だと同じ高さまで弾み続けます）",
          },
        ],
        hints: ["if (position.y < -2 + radius) { … } の中で、位置を戻してから速度を反転する", "position.y = -2 + radius;\nvelocity.y *= -0.8;"],
        solution: thrown(
          BOUNCE_SETUP,
          "192",
          "4",
          FALL +
            "  if (position.y < -2 + radius) {              // 下の端が、床より下に来たら\n" +
            "    position.y = -2 + radius;                  // めり込んだ分を、床の上に戻す\n" +
            "    velocity.y *= -0.8;                        // 向きを逆に。勢いは 0.8 倍に減る\n" +
            "  }\n",
        ),
      },
    },
    {
      id: "three-damp",
      title: "なめらかに追いかける: damp",
      explanation:
        "<p>カメラやカーソルに、少し遅れてなめらかについてくる動きは、「残りの距離の 1割だけ近づく」を毎フレームくり返して作れます" +
        "（<code>lerp(x, 目標, 0.1)</code>）。ところがこれも、<b>描く回数が多い画面ほど速く</b>追いつきます。割合は足し算ではなく掛け算で効くので、" +
        "<code>0.1 * delta</code> のように掛けても正しくなりません。<code>THREE.MathUtils.damp(x, 目標, lambda, delta)</code> は、経過した秒数に合わせて" +
        "割合を計算し直す（<code>1 - exp(-lambda * delta)</code>）ので、どの画面でも同じ時間で追いつきます。<code>lambda</code> が大きいほど、すばやく追いかけます。</p>",
      challenge: {
        starterCode: twoScreens(
          "0.5",
          "    // ここで、damp を使って、どちらの画面でも同じ速さで x = 2 を追いかけよう（いまは、描く回数が多いほど速い）\n" +
            "    ball.position.x = THREE.MathUtils.lerp(ball.position.x, 2, 0.1);\n",
        ),
        task: "lerp の代わりに THREE.MathUtils.damp(ball.position.x, 2, 6, delta) を使って、2つのボールが 0.5秒で同じ所まで追いつくようにしよう。",
        validators: [
          { kind: "noError" },
          // Half a second of damp with lambda 6 leaves exp(-3) = 5 % of the way.
          {
            kind: "allOf",
            of: [
              { kind: "objectAt", position: [1.8, 1, 0], tol: 0.1 },
              { kind: "objectAt", position: [1.8, -1, 0], tol: 0.1 },
            ],
            message: "0.5秒後の位置がそろっていません。ball.position.x = THREE.MathUtils.damp(ball.position.x, 2, 6, delta); と、経過した秒数を渡しましょう",
          },
        ],
        hints: ["damp(いまの値, 目標, 速さ, 経過した秒数)", "ball.position.x = THREE.MathUtils.damp(ball.position.x, 2, 6, delta);"],
        solution: twoScreens("0.5", "    ball.position.x = THREE.MathUtils.damp(ball.position.x, 2, 6, delta);  // 経過した秒数に合わせて近づく\n"),
      },
    },
  ],
};
