const algoSelect = document.getElementById("algo");
const rowsInput = document.getElementById("rows");
const keysInput = document.getElementById("keys");
const speedInput = document.getElementById("speed");
const regenerateBtn = document.getElementById("regenerate");
const stepBtn = document.getElementById("step");
const runBtn = document.getElementById("run");
const resetBtn = document.getElementById("reset");
const statusEl = document.getElementById("status");
const metricsEl = document.getElementById("metrics");
const canvas = document.getElementById("arena");
const ctx = canvas.getContext("2d");

let left = [];
let right = [];
let state = null;
let timer = null;

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function delayMs() {
  return Math.max(0, 180 - Number(speedInput.value) * 1.6);
}

function generateTables() {
  const n = Number(rowsInput.value);
  const keyRange = Number(keysInput.value);

  left = Array.from({ length: n }, (_, i) => ({
    rid: `L${i}`,
    key: randInt(1, keyRange),
    val: randInt(10, 99),
  }));

  right = Array.from({ length: n }, (_, i) => ({
    rid: `R${i}`,
    key: randInt(1, keyRange),
    val: randInt(10, 99),
  }));

  initState();
}

function initState() {
  const algo = algoSelect.value;

  state = {
    algo,
    done: false,
    ops: 0,
    matches: [],
    i: 0,
    j: 0,
    phase: "scan",
    hash: {},
    leftView: left.map((r, idx) => ({ ...r, idx })),
    rightView: right.map((r, idx) => ({ ...r, idx })),
    hiL: -1,
    hiR: -1,
    mergeI: 0,
    mergeJ: 0,
  };

  if (algo === "merge") {
    state.leftView.sort((a, b) => a.key - b.key || a.idx - b.idx);
    state.rightView.sort((a, b) => a.key - b.key || a.idx - b.idx);
  }

  statusEl.textContent = "Ready";
  render();
}

function stepNested() {
  const L = state.leftView;
  const R = state.rightView;

  if (state.i >= L.length) {
    state.done = true;
    return;
  }

  const lrow = L[state.i];
  const rrow = R[state.j];
  state.hiL = state.i;
  state.hiR = state.j;
  state.ops += 1;

  if (lrow.key === rrow.key) {
    state.matches.push([lrow, rrow]);
  }

  state.j += 1;
  if (state.j >= R.length) {
    state.j = 0;
    state.i += 1;
  }
}

function stepHash() {
  const L = state.leftView;
  const R = state.rightView;

  if (state.phase === "build") {
    if (state.j >= R.length) {
      state.phase = "probe";
      state.i = 0;
      state.hiR = -1;
      return;
    }

    const r = R[state.j];
    state.hiR = state.j;
    if (!state.hash[r.key]) state.hash[r.key] = [];
    state.hash[r.key].push(r);
    state.ops += 1;
    state.j += 1;
    return;
  }

  if (state.i >= L.length) {
    state.done = true;
    return;
  }

  const l = L[state.i];
  state.hiL = state.i;
  state.ops += 1;
  const bucket = state.hash[l.key] || [];
  bucket.forEach((r) => state.matches.push([l, r]));
  state.i += 1;
}

function stepMerge() {
  const L = state.leftView;
  const R = state.rightView;

  if (state.mergeI >= L.length || state.mergeJ >= R.length) {
    state.done = true;
    return;
  }

  const l = L[state.mergeI];
  const r = R[state.mergeJ];
  state.hiL = state.mergeI;
  state.hiR = state.mergeJ;
  state.ops += 1;

  if (l.key === r.key) {
    state.matches.push([l, r]);
    state.mergeI += 1;
    state.mergeJ += 1;
  } else if (l.key < r.key) {
    state.mergeI += 1;
  } else {
    state.mergeJ += 1;
  }
}

function stepOnce() {
  if (!state || state.done) return;

  if (state.algo === "nested") stepNested();
  if (state.algo === "hash") stepHash();
  if (state.algo === "merge") stepMerge();

  if (state.done) {
    statusEl.textContent = `Done | matches=${state.matches.length}`;
    stopRun();
  } else {
    statusEl.textContent = `Running ${state.algo}`;
  }

  render();
}

function stopRun() {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
  runBtn.textContent = "Run";
}

function toggleRun() {
  if (timer) {
    stopRun();
    return;
  }
  timer = setInterval(stepOnce, delayMs());
  runBtn.textContent = "Stop";
}

function drawTable(title, rows, x, y, hi) {
  const rowH = 22;
  const colW = [68, 70, 70];
  const totalW = colW.reduce((a, b) => a + b, 0);

  ctx.fillStyle = "#d8e8ff";
  ctx.font = "bold 13px Sora, sans-serif";
  ctx.fillText(title, x, y - 8);

  const headers = ["rid", "key", "val"];
  let cx = x;
  headers.forEach((h, i) => {
    ctx.fillStyle = "#1b2f4f";
    ctx.fillRect(cx, y, colW[i], rowH);
    ctx.strokeStyle = "#3b5a87";
    ctx.strokeRect(cx, y, colW[i], rowH);
    ctx.fillStyle = "#eaf2ff";
    ctx.font = "12px Sora, sans-serif";
    ctx.fillText(h, cx + 8, y + 15);
    cx += colW[i];
  });

  rows.forEach((r, idx) => {
    let xx = x;
    const yy = y + rowH * (idx + 1);
    const highlight = idx === hi;

    [r.rid, r.key, r.val].forEach((value, c) => {
      ctx.fillStyle = highlight ? "#2f4f7c" : "#10213a";
      ctx.fillRect(xx, yy, colW[c], rowH);
      ctx.strokeStyle = "#3b5a87";
      ctx.strokeRect(xx, yy, colW[c], rowH);
      ctx.fillStyle = "#eaf2ff";
      ctx.font = "12px Sora, sans-serif";
      ctx.fillText(String(value), xx + 8, yy + 15);
      xx += colW[c];
    });
  });

  return { w: totalW, h: rowH * (rows.length + 1) };
}

function render() {
  ctx.fillStyle = "#040b16";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (!state) return;

  drawTable("Left Table", state.leftView, 32, 48, state.hiL);
  drawTable("Right Table", state.rightView, 370, 48, state.hiR);

  ctx.fillStyle = "#d8e8ff";
  ctx.font = "bold 13px Sora, sans-serif";
  ctx.fillText(`Matches (${state.matches.length})`, 720, 40);

  const maxRows = 22;
  state.matches.slice(-maxRows).forEach((m, idx) => {
    const yy = 62 + idx * 22;
    ctx.fillStyle = "#10213a";
    ctx.fillRect(720, yy, 360, 20);
    ctx.strokeStyle = "#3b5a87";
    ctx.strokeRect(720, yy, 360, 20);
    ctx.fillStyle = "#eaf2ff";
    ctx.font = "12px Sora, sans-serif";
    ctx.fillText(`${m[0].rid}(k=${m[0].key})  <>  ${m[1].rid}(k=${m[1].key})`, 728, yy + 14);
  });

  metricsEl.innerHTML = [
    `Algorithm: ${state.algo}`,
    `Operations: ${state.ops}`,
    `Matches: ${state.matches.length}`,
    `Phase: ${state.phase}`,
    `Left Rows: ${state.leftView.length}`,
    `Right Rows: ${state.rightView.length}`,
  ]
    .map((m) => `<span class="pill">${m}</span>`)
    .join("");
}

regenerateBtn.addEventListener("click", generateTables);
resetBtn.addEventListener("click", initState);
stepBtn.addEventListener("click", stepOnce);
runBtn.addEventListener("click", toggleRun);
algoSelect.addEventListener("change", initState);

generateTables();
