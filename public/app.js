const $ = (sel) => document.querySelector(sel);

const boardEl = $("#board");
const modePill = $("#modePill");
const turnPill = $("#turnPill");
const scoreXEl = $("#scoreX");
const scoreOEl = $("#scoreO");
const scoreDEl = $("#scoreD");
const toastEl = $("#toast");
const toggleModeBtn = $("#toggleMode");
const resetRoundBtn = $("#resetRound");
const resetAllBtn = $("#resetAll");

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

const state = {
  board: Array(9).fill(null),
  turn: "X",
  locked: false,
  vsBot: false,
  scores: { X: 0, O: 0, D: 0 },
};

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("is-on");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.remove("is-on"), 1300);
}

function setMode(vsBot) {
  state.vsBot = vsBot;
  modePill.textContent = `Mode: ${vsBot ? "vs Bot" : "Two players"}`;
  toggleModeBtn.textContent = vsBot ? "Switch to 2P" : "Toggle bot";
  showToast(vsBot ? "Bot enabled (you are X)" : "Two-player mode");
}

function render() {
  const cells = boardEl.querySelectorAll(".cell");
  cells.forEach((btn, i) => {
    const v = state.board[i];
    btn.textContent = v ?? "";
    btn.dataset.v = v ?? "";
    btn.disabled = state.locked || v !== null;
    btn.classList.remove("winFlash");
  });

  turnPill.textContent = state.locked ? "Turn: —" : `Turn: ${state.turn}`;
  scoreXEl.textContent = String(state.scores.X);
  scoreOEl.textContent = String(state.scores.O);
  scoreDEl.textContent = String(state.scores.D);
}

function winnerFor(board) {
  for (const [a, b, c] of WIN_LINES) {
    const v = board[a];
    if (v && v === board[b] && v === board[c]) return { winner: v, line: [a, b, c] };
  }
  if (board.every(Boolean)) return { winner: "D", line: null };
  return null;
}

function flashWin(line) {
  if (!line) return;
  for (const idx of line) {
    const btn = boardEl.querySelector(`.cell[data-i="${idx}"]`);
    if (btn) btn.classList.add("winFlash");
  }
}

function endRound(result) {
  state.locked = true;
  if (result.winner === "D") {
    state.scores.D += 1;
    showToast("Draw. Nice defense.");
  } else {
    state.scores[result.winner] += 1;
    showToast(`${result.winner} wins!`);
  }
  render();
  flashWin(result.line);
}

function place(i, player) {
  if (state.board[i] !== null) return false;
  state.board[i] = player;
  return true;
}

function nextTurn() {
  state.turn = state.turn === "X" ? "O" : "X";
}

function humanMove(i) {
  if (state.locked) return;
  if (!place(i, state.turn)) return;

  const result = winnerFor(state.board);
  if (result) return endRound(result);

  nextTurn();
  render();

  if (state.vsBot && state.turn === "O") {
    state.locked = true;
    render();
    setTimeout(() => {
      botMove();
      const r2 = winnerFor(state.board);
      if (r2) return endRound(r2);
      nextTurn();
      state.locked = false;
      render();
    }, 260);
  }
}

function botMove() {
  const i = chooseBotMove(state.board);
  if (i === null) return;
  place(i, "O");
}

function chooseBotMove(board) {
  // Unbeatable (minimax + slight randomness among equally-best moves)
  const { moves } = minimax(board.slice(), "O", 0, -Infinity, Infinity);
  if (!moves.length) return null;
  return moves[Math.floor(Math.random() * moves.length)];
}

const _mmMemo = new Map();
function minimax(board, player, depth, alpha, beta) {
  const key = `${player}|${board.map((v) => v ?? ".").join("")}`;
  const memoHit = _mmMemo.get(key);
  if (memoHit && memoHit.depth <= depth) return memoHit.result;

  const terminal = winnerFor(board);
  if (terminal) {
    const score =
      terminal.winner === "O"
        ? 10 - depth
        : terminal.winner === "X"
          ? depth - 10
          : 0;
    const result = { score, moves: [] };
    _mmMemo.set(key, { depth, result });
    return result;
  }

  const isMax = player === "O";
  let bestScore = isMax ? -Infinity : Infinity;
  let bestMoves = [];

  for (let i = 0; i < 9; i++) {
    if (board[i] !== null) continue;
    board[i] = player;
    const nextPlayer = player === "X" ? "O" : "X";
    const child = minimax(board, nextPlayer, depth + 1, alpha, beta);
    board[i] = null;

    const score = child.score;
    if (isMax) {
      if (score > bestScore) {
        bestScore = score;
        bestMoves = [i];
      } else if (score === bestScore) {
        bestMoves.push(i);
      }
      alpha = Math.max(alpha, bestScore);
    } else {
      if (score < bestScore) {
        bestScore = score;
        bestMoves = [i];
      } else if (score === bestScore) {
        bestMoves.push(i);
      }
      beta = Math.min(beta, bestScore);
    }

    if (beta <= alpha) break;
  }

  const result = { score: bestScore, moves: bestMoves };
  _mmMemo.set(key, { depth, result });
  return result;
}

function resetRound({ silent = false } = {}) {
  state.board = Array(9).fill(null);
  state.turn = "X";
  state.locked = false;
  render();
  if (!silent) showToast("Round reset.");
}

function resetAll() {
  state.scores = { X: 0, O: 0, D: 0 };
  resetRound({ silent: true });
  render();
  showToast("Everything reset.");
}

boardEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".cell");
  if (!btn) return;
  const i = Number(btn.dataset.i);
  if (Number.isNaN(i)) return;
  if (state.locked) return;

  // In bot mode, human plays X only.
  if (state.vsBot && state.turn !== "X") return;
  humanMove(i);
});

toggleModeBtn.addEventListener("click", () => {
  setMode(!state.vsBot);
  resetRound({ silent: true });
  render();
});
resetRoundBtn.addEventListener("click", () => resetRound());
resetAllBtn.addEventListener("click", () => resetAll());

document.addEventListener("keydown", (e) => {
  if (e.key.toLowerCase() === "r") resetRound();
  if (e.key.toLowerCase() === "m") {
    setMode(!state.vsBot);
    resetRound({ silent: true });
    render();
  }
});

// Initialize
setMode(false);
render();

