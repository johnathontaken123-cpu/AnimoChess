
const boardElement = document.getElementById("board");
const statusElement = document.getElementById("status");
const messageElement = document.getElementById("message");
const whiteScoreElement = document.getElementById("whiteScore");
const blackScoreElement = document.getElementById("blackScore");
const selectedNameElement = document.getElementById("selectedName");
const selectedInfoElement = document.getElementById("selectedInfo");
const abilityButton = document.getElementById("abilityButton");
const abilityInfo = document.getElementById("abilityInfo");
const reserveElement = document.getElementById("reserve");

const SIZE = 10;
const FILES = "abcdefghij";
const PIECE_VALUES = {
  pawn: 1,
  knight: 3,
  bishop: 3,
  rook: 5,
  queen: 9,
  king: 0
};

const PIECE_SYMBOLS = {
  king: "♚",
  queen: "♛",
  rook: "♜",
  bishop: "♝",
  knight: "♞",
  pawn: "♟"
};

const state = {
  board: [],
  turn: "white",
  selected: null,
  legalTargets: [],
  scores: { white: 0, black: 0 },
  gameOver: false,
  moveCount: 0,
  captured: { white: [], black: [] },
  message: ""
};

function makePiece(type, color, name = null) {
  return {
    type,
    color,
    name: name || `${color} ${type}`,
    anime: false,
    hasMoved: false
  };
}

function setupGame() {
  state.board = Array.from({ length: SIZE }, () =>
    Array(SIZE).fill(null)
  );

  state.turn = "white";
  state.selected = null;
  state.legalTargets = [];
  state.scores = { white: 0, black: 0 };
  state.gameOver = false;
  state.moveCount = 0;
  state.captured = { white: [], black: [] };
  state.message = "White moves first. Select one of your pieces.";

  // Standard chess pieces occupy the middle eight files.
  const backRank = [
    "rook", "knight", "bishop", "queen",
    "king", "bishop", "knight", "rook"
  ];

  for (let c = 1; c <= 8; c++) {
    state.board[0][c] = makePiece(backRank[c - 1], "black");
    state.board[1][c] = makePiece("pawn", "black");
    state.board[8][c] = makePiece("pawn", "white");
    state.board[9][c] = makePiece(backRank[c - 1], "white");
  }

  // The two outer files are reserved for future anime units.
  render();
  updateSidebar();
  updateStatus();
}

function inside(r, c) {
  return r >= 0 && r < SIZE && c >= 0 && c < SIZE;
}

function sameSquare(a, b) {
  return a.r === b.r && a.c === b.c;
}

function getPiece(r, c) {
  return inside(r, c) ? state.board[r][c] : null;
}

function getPseudoMoves(r, c) {
  const piece = getPiece(r, c);
  if (!piece) return [];

  const moves = [];

  function add(nr, nc) {
    if (!inside(nr, nc)) return false;

    const target = getPiece(nr, nc);

    if (!target) {
      moves.push({ r: nr, c: nc });
      return true;
    }

    if (target.color !== piece.color) {
      moves.push({ r: nr, c: nc });
    }

    return false;
  }

  if (piece.type === "pawn") {
    const direction = piece.color === "white" ? -1 : 1;
    const nextR = r + direction;

    if (inside(nextR, c) && !getPiece(nextR, c)) {
      moves.push({ r: nextR, c });

      const startingR = piece.color === "white" ? 8 : 1;
      const doubleR = r + direction * 2;

      if (
        r === startingR &&
        inside(doubleR, c) &&
        !getPiece(doubleR, c)
      ) {
        moves.push({ r: doubleR, c });
      }
    }

    for (const dc of [-1, 1]) {
      const nr = r + direction;
      const nc = c + dc;
      const target = getPiece(nr, nc);

      if (target && target.color !== piece.color) {
        moves.push({ r: nr, c: nc });
      }
    }
  }

  if (piece.type === "knight") {
    const offsets = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1]
    ];

    for (const [dr, dc] of offsets) {
      const nr = r + dr;
      const nc = c + dc;

      if (!inside(nr, nc)) continue;

      const target = getPiece(nr, nc);

      if (!target || target.color !== piece.color) {
        moves.push({ r: nr, c: nc });
      }
    }
  }

  if (["rook", "bishop", "queen"].includes(piece.type)) {
    const directions = [];

    if (["rook", "queen"].includes(piece.type)) {
      directions.push(
        [-1, 0], [1, 0], [0, -1], [0, 1]
      );
    }

    if (["bishop", "queen"].includes(piece.type)) {
      directions.push(
        [-1, -1], [-1, 1], [1, -1], [1, 1]
      );
    }

    for (const [dr, dc] of directions) {
      let nr = r + dr;
      let nc = c + dc;

      while (inside(nr, nc)) {
        if (!add(nr, nc)) {
          if (getPiece(nr, nc)) break;
        } else {
          nr += dr;
          nc += dc;
        }

        if (getPiece(nr, nc)) break;
      }
    }
  }

  if (piece.type === "king") {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        add(r + dr, c + dc);
      }
    }
  }

  return moves;
}

function isSquareAttacked(r, c, byColor) {
  for (let pr = 0; pr < SIZE; pr++) {
    for (let pc = 0; pc < SIZE; pc++) {
      const piece = getPiece(pr, pc);
      if (!piece || piece.color !== byColor) continue;

      if (piece.type === "pawn") {
        const direction = piece.color === "white" ? -1 : 1;

        if (
          pr + direction === r &&
          Math.abs(pc - c) === 1
        ) {
          return true;
        }
      } else {
        if (getPseudoMoves(pr, pc).some(m => m.r === r && m.c === c)) {
          return true;
        }
      }
    }
  }

  return false;
}

function isInCheck(color) {
  let king = null;

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const p = getPiece(r, c);

      if (p && p.type === "king" && p.color === color) {
        king = { r, c };
      }
    }
  }

  return king
    ? isSquareAttacked(
        king.r,
        king.c,
        color === "white" ? "black" : "white"
      )
    : false;
}

function simulateMove(from, to) {
  const moving = getPiece(from.r, from.c);
  const captured = getPiece(to.r, to.c);

  state.board[to.r][to.c] = moving;
  state.board[from.r][from.c] = null;

  const safe = !isInCheck(moving.color);

  state.board[from.r][from.c] = moving;
  state.board[to.r][to.c] = captured;

  return safe;
}

function getLegalMoves(r, c) {
  return getPseudoMoves(r, c).filter(to =>
    simulateMove({ r, c }, to)
  );
}

function selectSquare(r, c) {
  if (state.gameOver) return;

  const piece = getPiece(r, c);

  if (state.selected) {
    const destination = state.legalTargets.find(
      m => m.r === r && m.c === c
    );

    if (destination) {
      movePiece(state.selected, destination);
      return;
    }
  }

  if (piece && piece.color === state.turn) {
    state.selected = { r, c };
    state.legalTargets = getLegalMoves(r, c);
    state.message = `${piece.name} selected. Choose a highlighted square.`;
  } else {
    state.selected = null;
    state.legalTargets = [];
    state.message = "Select one of your own pieces first.";
  }

  render();
  updateSidebar();
  updateStatus();
}

function movePiece(from, to) {
  const piece = getPiece(from.r, from.c);
  const captured = getPiece(to.r, to.c);

  if (!piece || piece.color !== state.turn) return;

  if (captured) {
    state.captured[state.turn].push(captured);

    // Each capture awards points only once.
    state.scores[state.turn] += PIECE_VALUES[captured.type] || 0;

    state.message =
      `${piece.name} captured ${captured.name}. ` +
      `+${PIECE_VALUES[captured.type] || 0} points.`;
  } else {
    state.message = `${piece.name} moved.`;
  }

  state.board[to.r][to.c] = piece;
  state.board[from.r][from.c] = null;
  piece.hasMoved = true;

  // Promote a pawn that reaches the far end to a queen.
  if (
    piece.type === "pawn" &&
    ((piece.color === "white" && to.r === 0) ||
     (piece.color === "black" && to.r === 9))
  ) {
    piece.type = "queen";
    piece.name = `${piece.color} promoted queen`;
    state.message += " Pawn promoted to queen!";
  }

  state.moveCount++;
  state.selected = null;
  state.legalTargets = [];

  state.turn = state.turn === "white" ? "black" : "white";

  if (isInCheck(state.turn)) {
    state.message += ` ${capitalize(state.turn)} is in check!`;
  }

  if (isCheckmate(state.turn)) {
    state.gameOver = true;
    state.message += ` Checkmate! ${capitalize(
      piece.color
    )} wins!`;
  } else if (isStalemate(state.turn)) {
    state.gameOver = true;
    state.message += " Stalemate! The game is a draw.";
  }

  render();
  updateSidebar();
  updateStatus();
}

function hasLegalMove(color) {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const p = getPiece(r, c);

      if (p && p.color === color && getLegalMoves(r, c).length) {
        return true;
      }
    }
  }

  return false;
}

function isCheckmate(color) {
  return isInCheck(color) && !hasLegalMove(color);
}

function isStalemate(color) {
  return !isInCheck(color) && !hasLegalMove(color);
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function render() {
  boardElement.innerHTML = "";

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const square = document.createElement("button");
      square.type = "button";
      square.className =
        `square ${(r + c) % 2 === 0 ? "light" : "dark"}`;

      square.setAttribute(
        "aria-label",
        `${FILES[c]}${SIZE - r}`
      );

      if (
        state.selected &&
        state.selected.r === r &&
        state.selected.c === c
      ) {
        square.classList.add("selected");
      }

      const target = state.legalTargets.some(
        m => m.r === r && m.c === c
      );

      if (target) {
        square.classList.add(
          getPiece(r, c) ? "capture-target" : "legal-target"
        );
      }

      const piece = getPiece(r, c);

      if (piece) {
        const glyph = document.createElement("span");
        glyph.className =
          `piece ${piece.color}` + (piece.anime ? " anime" : "");

        glyph.textContent = PIECE_SYMBOLS[piece.type];
        square.appendChild(glyph);
      }

      if (c === 0) {
        const coordinate = document.createElement("span");
        coordinate.className = "coordinate";
        coordinate.textContent = SIZE - r;
        square.appendChild(coordinate);
      }

      square.addEventListener("click", () => selectSquare(r, c));
      boardElement.appendChild(square);
    }
  }

  messageElement.textContent = state.message;
}

function updateSidebar() {
  whiteScoreElement.textContent = state.scores.white;
  blackScoreElement.textContent = state.scores.black;

  if (state.selected) {
    const piece = getPiece(state.selected.r, state.selected.c);

    selectedNameElement.textContent = piece
      ? piece.name
      : "No piece selected";

    selectedInfoElement.textContent = piece
      ? `${capitalize(piece.color)} ${piece.type}. Select a highlighted square to move.`
      : "Select a piece on the battlefield.";
  } else {
    selectedNameElement.textContent = "No piece selected";
    selectedInfoElement.textContent =
      "Select one of your pieces on the battlefield.";
  }

  abilityButton.disabled = true;
  abilityInfo.textContent =
    "Anime abilities will be added in the next development stage.";

  reserveElement.innerHTML =
    '<p class="muted">Anime recruitment will be added next. The outer files are reserved for future units.</p>';
}

function updateStatus() {
  statusElement.textContent = state.gameOver
    ? "Battle finished"
    : `${capitalize(state.turn)} to move`;
}

document.getElementById("restart").addEventListener("click", setupGame);

document.getElementById("cancelDeploy").addEventListener("click", () => {
  state.selected = null;
  state.legalTargets = [];
  state.message = "Selection cleared.";
  render();
  updateSidebar();
  updateStatus();
});

setupGame();
