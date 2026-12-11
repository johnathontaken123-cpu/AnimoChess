
const $ = id => document.getElementById(id);
const SIZE = 10;
const FILES = "abcdefghij";
const VALUES = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 0, anime: 4 };
const GLYPHS = { king: "♚", queen: "♛", rook: "♜", bishop: "♝", knight: "♞", pawn: "♟" };

const ROSTER = [
  { id:"gojo", name:"Gojo Satoru", icon:"🔵", cost:8, ability:"Infinity", desc:"Block the next attack against Gojo for 2 turns.", cd:3 },
  { id:"sukuna", name:"Sukuna", icon:"🩸", cost:8, ability:"Malevolent Shrine", desc:"Damage enemy units in a 3×3 area around Sukuna.", cd:4 },
  { id:"dio", name:"DIO", icon:"⏳", cost:7, ability:"The World", desc:"Stop the opposing team's next turn.", cd:5 },
  { id:"aizen", name:"Sōsuke Aizen", icon:"🌀", cost:7, ability:"Kyōka Suigetsu", desc:"Stun a nearby enemy unit for 2 turns.", cd:3 },
  { id:"megumi", name:"Megumi Fushiguro", icon:"🐺", cost:5, ability:"Divine Dogs", desc:"Summon a temporary shadow hound beside Megumi.", cd:3 },
  { id:"isagi", name:"Yoichi Isagi", icon:"⚽", cost:5, ability:"Meta Vision", desc:"Reveal all legal moves for your team this turn.", cd:2 },
  { id:"crazydiamond", name:"Crazy Diamond", icon:"💎", cost:6, ability:"Restoration", desc:"Restore a captured anime ally to an empty home square.", cd:4 },
  { id:"megumin", name:"Megumin", icon:"💥", cost:7, ability:"Explosion", desc:"Blast a 3×3 area around Megumin. This can affect allies too.", cd:5 },
  { id:"yhwach", name:"Yhwach", icon:"👁️", cost:8, ability:"The Almighty", desc:"Gain a shield that blocks the next enemy ability or capture.", cd:4 },
  { id:"jotaro", name:"Jotaro Kujo", icon:"👊", cost:7, ability:"Star Platinum", desc:"Stop the opposing team's next turn.", cd:5 },
  { id:"naruto", name:"Naruto Uzumaki", icon:"🦊", cost:6, ability:"Shadow Clone", desc:"Create a temporary clone beside Naruto that can move and capture.", cd:3 }
];

const state = {
  board: [],
  turn: "white",
  selected: null,
  targets: [],
  scores: { white: 12, black: 12 },
  gameOver: false,
  message: "White moves first. Select a piece.",
  reserve: { white: [], black: [] },
  captured: { white: [], black: [] },
  cooldowns: {},
  shields: {},
  stunned: {},
  frozen: { white: 0, black: 0 },
  pendingDeploy: null,
  effects: [],
  moveCount: 0,
  nextId: 1
};

function makePiece(type, color, extra = {}) {
  return {
    id: state.nextId++,
    type, color,
    name: extra.name || `${color} ${type}`,
    anime: extra.anime || false,
    characterId: extra.characterId || null,
    icon: extra.icon || null,
    ability: extra.ability || null,
    hasMoved: false,
    temporary: extra.temporary || false
  };
}

function initialBoard() {
  state.board = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  state.turn = "white";
  state.selected = null;
  state.targets = [];
  state.scores = { white: 12, black: 12 };
  state.gameOver = false;
  state.reserve = { white: [], black: [] };
  state.captured = { white: [], black: [] };
  state.cooldowns = {};
  state.shields = {};
  state.stunned = {};
  state.frozen = { white: 0, black: 0 };
  state.pendingDeploy = null;
  state.effects = [];
  state.moveCount = 0;
  state.nextId = 1;

  const rank = ["rook","knight","bishop","queen","king","bishop","knight","rook"];
  for (let c = 1; c <= 8; c++) {
    state.board[0][c] = makePiece(rank[c - 1], "black");
    state.board[1][c] = makePiece("pawn", "black");
    state.board[8][c] = makePiece("pawn", "white");
    state.board[9][c] = makePiece(rank[c - 1], "white");
  }

  state.message = "Battle ready. Capture pieces to earn recruitment points.";
  render();
}

function inside(r, c) {
  return r >= 0 && r < SIZE && c >= 0 && c < SIZE;
}
function pieceAt(r, c) {
  return inside(r, c) ? state.board[r][c] : null;
}
function opposite(color) {
  return color === "white" ? "black" : "white";
}
function titleCase(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function coord(r, c) {
  return `${FILES[c]}${SIZE - r}`;
}
function addEffect(r, c, kind = "burst") {
  state.effects.push({ r, c, kind, id: Date.now() + Math.random() });
  render();
  setTimeout(() => {
    state.effects = state.effects.filter(e => !(e.r === r && e.c === c && e.kind === kind));
    render();
  }, 750);
}

function getPseudoMoves(r, c) {
  const p = pieceAt(r, c);
  if (!p) return [];
  const out = [];
  const add = (nr, nc) => {
    if (!inside(nr, nc)) return false;
    const target = pieceAt(nr, nc);
    if (!target) {
      out.push({ r: nr, c: nc });
      return true;
    }
    if (target.color !== p.color && target.type !== "king") {
      out.push({ r: nr, c: nc });
    }
    return false;
  };

  if (p.type === "pawn") {
    const d = p.color === "white" ? -1 : 1;
    const nr = r + d;
    if (inside(nr, c) && !pieceAt(nr, c)) {
      out.push({ r: nr, c });
      const home = p.color === "white" ? 8 : 1;
      if (r === home && !pieceAt(r + 2*d, c)) out.push({ r: r + 2*d, c });
    }
    for (const dc of [-1, 1]) {
      const target = pieceAt(nr, c + dc);
      if (target && target.color !== p.color && target.type !== "king") {
        out.push({ r: nr, c: c + dc });
      }
    }
  } else if (p.type === "knight") {
    for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
      add(r + dr, c + dc);
    }
  } else if (p.type === "king" || p.type === "anime") {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr || dc) add(r + dr, c + dc);
      }
    }
    // Anime units can move up to two squares orthogonally.
    if (p.type === "anime") {
      for (const [dr, dc] of [[-2,0],[2,0],[0,-2],[0,2]]) {
        const nr = r + dr, nc = c + dc;
        if (inside(nr, nc) && (!pieceAt(nr, nc) || pieceAt(nr, nc).color !== p.color)) {
          if (!pieceAt(nr, nc) || pieceAt(nr, nc).type !== "king") out.push({ r: nr, c: nc });
        }
      }
    }
  } else {
    const dirs = [];
    if (["rook","queen"].includes(p.type)) dirs.push([-1,0],[1,0],[0,-1],[0,1]);
    if (["bishop","queen"].includes(p.type)) dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
    for (const [dr, dc] of dirs) {
      let nr = r + dr, nc = c + dc;
      while (inside(nr, nc)) {
        if (!add(nr, nc)) break;
        nr += dr; nc += dc;
      }
    }
  }
  return out;
}

function findKing(color) {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const p = pieceAt(r, c);
      if (p?.type === "king" && p.color === color) return { r, c };
    }
  }
  return null;
}

function isAttacked(r, c, byColor) {
  for (let pr = 0; pr < SIZE; pr++) {
    for (let pc = 0; pc < SIZE; pc++) {
      const p = pieceAt(pr, pc);
      if (!p || p.color !== byColor) continue;
      if (p.type === "pawn") {
        const d = p.color === "white" ? -1 : 1;
        if (pr + d === r && Math.abs(pc - c) === 1) return true;
      } else if (getPseudoMoves(pr, pc).some(m => m.r === r && m.c === c)) {
        return true;
      }
    }
  }
  return false;
}

function inCheck(color) {
  const king = findKing(color);
  return king ? isAttacked(king.r, king.c, opposite(color)) : false;
}

function safeAfterMove(from, to) {
  const moving = pieceAt(from.r, from.c);
  const captured = pieceAt(to.r, to.c);
  state.board[to.r][to.c] = moving;
  state.board[from.r][from.c] = null;
  const safe = !inCheck(moving.color);
  state.board[from.r][from.c] = moving;
  state.board[to.r][to.c] = captured;
  return safe;
}

function legalMoves(r, c) {
  const p = pieceAt(r, c);
  if (!p || state.stunned[p.id] > 0) return [];
  return getPseudoMoves(r, c).filter(m => safeAfterMove({ r, c }, m));
}

function render() {
  const board = $("board");
  board.innerHTML = "";

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const square = document.createElement("button");
      square.type = "button";
      square.className = `square ${(r + c) % 2 === 0 ? "light" : "dark"}`;
      square.setAttribute("aria-label", coord(r, c));

      if (state.selected?.r === r && state.selected?.c === c) square.classList.add("selected");
      if (state.targets.some(m => m.r === r && m.c === c)) {
        square.classList.add(pieceAt(r,c) ? "capture-target" : "legal-target");
      }
      if (state.pendingDeploy && !pieceAt(r,c) && validDeploySquare(r,c,state.turn)) {
        square.classList.add("deploy-target");
      }

      const p = pieceAt(r, c);
      if (p) {
        const glyph = document.createElement("span");
        glyph.className = `piece ${p.color}${p.anime ? " anime" : ""}`;
        glyph.textContent = p.icon || GLYPHS[p.type] || "✦";
        square.appendChild(glyph);
        if (p.shield || state.shields[p.id] > 0) square.classList.add("shielded");
      }

      if (c === 0) {
        const label = document.createElement("span");
        label.className = "coordinate";
        label.textContent = SIZE-r;
        square.appendChild(label);
      }
      if (r === 9) {
        const label = document.createElement("span");
        label.className = "coordinate coordinate-file";
        label.textContent = FILES[c];
        square.appendChild(label);
      }

      for (const e of state.effects.filter(e => e.r === r && e.c === c)) {
        const fx = document.createElement("span");
        fx.className = `tile-effect ${e.kind}`;
        fx.textContent = e.kind === "explosion" ? "💥" : e.kind === "freeze" ? "❄️" : "✨";
        square.appendChild(fx);
      }

      square.addEventListener("click", () => clickSquare(r,c));
      board.appendChild(square);
    }
  }

  $("message").textContent = state.message;
  $("status").textContent = state.gameOver ? "Battle finished" :
    `${titleCase(state.turn)} to move${state.frozen[state.turn] > 0 ? " · Time stopped" : ""}`;

  $("whiteScore").textContent = state.scores.white;
  $("blackScore").textContent = state.scores.black;
  renderSidePanel();
}

function renderSidePanel() {
  const chosen = state.selected ? pieceAt(state.selected.r, state.selected.c) : null;
  $("selectedName").textContent = chosen ? `${chosen.icon || ""} ${chosen.name}` : "Select a character";
  $("selectedInfo").textContent = chosen
    ? `${titleCase(chosen.color)} · ${chosen.type === "anime" ? "Anime character" : chosen.type}${chosen.temporary ? " · Temporary summon" : ""}`
    : "Select a piece on the battlefield to view its details.";

  const btn = $("abilityButton");
  const info = $("abilityInfo");
  btn.disabled = !chosen || !chosen.anime || chosen.color !== state.turn ||
    state.gameOver || (state.cooldowns[chosen.id] || 0) > 0 ||
    !chosen.ability || state.pendingDeploy !== null;
  btn.textContent = chosen?.ability ? `Use ${chosen.ability}` : "No Ability";

  if (chosen?.anime) {
    const cd = state.cooldowns[chosen.id] || 0;
    info.innerHTML = `<strong>${chosen.ability}</strong><br>${escapeHTML(chosen.description || "")}<br><span class="cooldown">${cd > 0 ? `Cooldown: ${cd} turn(s)` : "Ability ready"}</span>`;
  } else {
    info.textContent = "Select an anime character to see its ability and cooldown.";
  }

  const reserve = $("reserve");
  reserve.innerHTML = "";
  ROSTER.forEach(ch => {
    const card = document.createElement("div");
    card.className = "reserve-item";
    const recruited = state.reserve[state.turn].some(p => p.characterId === ch.id);
    const deployed = state.board.flat().some(p => p?.characterId === ch.id && p.color === state.turn);
    const captured = state.captured[state.turn].some(p => p.characterId === ch.id);
    const label = document.createElement("div");
    label.innerHTML = `<strong>${ch.icon} ${escapeHTML(ch.name)}</strong><small>${ch.cost} points · ${escapeHTML(ch.ability)}</small>`;
    const button = document.createElement("button");
    button.textContent = deployed ? "Deployed" : recruited ? "Deploy" : captured ? "Recover" : "Recruit";
    button.disabled = state.gameOver || (deployed && !captured) || (!recruited && !captured && state.scores[state.turn] < ch.cost) || state.pendingDeploy !== null;
    button.addEventListener("click", () => recruitOrDeploy(ch));
    card.append(label, button);
    reserve.appendChild(card);
  });
}

function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, ch => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[ch]);
}

function validDeploySquare(r,c,color) {
  return c === 0 || c === 9 ||
    (color === "white" ? r >= 5 : r <= 4);
}

function recruitOrDeploy(ch) {
  if (state.gameOver) return;
  const color = state.turn;
  const existing = state.reserve[color].find(p => p.characterId === ch.id);
  const captured = state.captured[color].find(p => p.characterId === ch.id);
  const deployed = state.board.flat().some(p => p?.characterId === ch.id && p.color === color);

  if (deployed && !captured) {
    state.message = `${ch.name} is already on the battlefield.`;
    render(); return;
  }

  if (captured) {
    state.captured[color] = state.captured[color].filter(p => p.id !== captured.id);
    state.pendingDeploy = captured;
  } else if (existing) {
    state.pendingDeploy = existing;
    state.reserve[color] = state.reserve[color].filter(p => p.id !== existing.id);
  } else {
    if (state.scores[color] < ch.cost) {
      state.message = `You need ${ch.cost} points to recruit ${ch.name}.`;
      render(); return;
    }
    state.scores[color] -= ch.cost;
    const piece = makePiece("anime", color, {
      name: ch.name, anime: true, characterId: ch.id,
      icon: ch.icon, ability: ch.ability
    });
    piece.description = ch.desc;
    piece.cooldownLength = ch.cd;
    state.pendingDeploy = piece;
  }

  state.selected = null;
  state.targets = [];
  state.message = `Choose an empty square to deploy ${state.pendingDeploy.name}.`;
  render();
}

function clickSquare(r,c) {
  if (state.gameOver) return;

  if (state.pendingDeploy) {
    if (!pieceAt(r,c) && validDeploySquare(r,c,state.turn)) {
      const p = state.pendingDeploy;
      state.board[r][c] = p;
      state.pendingDeploy = null;
      state.message = `${p.name} deployed!`;
      endTurn();
    } else {
      state.message = "Choose an empty square on your side or an outer file.";
      render();
    }
    return;
  }

  const piece = pieceAt(r,c);
  if (state.selected) {
    const target = state.targets.find(m => m.r === r && m.c === c);
    if (target) {
      movePiece(state.selected, target);
      return;
    }
  }

  if (piece && piece.color === state.turn) {
    state.selected = { r, c };
    state.targets = legalMoves(r,c);
    state.message = `${piece.icon || ""} ${piece.name}: choose a highlighted square.`;
  } else {
    state.selected = null;
    state.targets = [];
    state.message = "Select one of your own pieces.";
  }
  render();
}

function movePiece(from,to) {
  const p = pieceAt(from.r,from.c);
  const captured = pieceAt(to.r,to.c);
  if (!p || p.color !== state.turn) return;

  if (captured) {
    if (state.shields[captured.id] > 0) {
      state.shields[captured.id] = 0;
      state.message = `${captured.name}'s shield blocked the capture!`;
      addEffect(to.r,to.c,"shield");
      render();
      return;
    }
    state.captured[state.turn].push(captured);
    state.scores[state.turn] += VALUES[captured.type] || 0;
    state.message = `${p.name} captured ${captured.name}. +${VALUES[captured.type] || 0} points.`;
    addEffect(to.r,to.c,"burst");
  } else {
    state.message = `${p.name} moved to ${coord(to.r,to.c)}.`;
  }

  state.board[to.r][to.c] = p;
  state.board[from.r][from.c] = null;
  p.hasMoved = true;

  if (p.type === "pawn" && (to.r === 0 || to.r === 9)) {
    p.type = "queen";
    p.name = `${p.color} promoted queen`;
    state.message += " Promotion!";
    addEffect(to.r,to.c,"explosion");
  }

  state.selected = null;
  state.targets = [];
  state.moveCount++;

  const enemy = opposite(state.turn);
  if (inCheck(enemy)) state.message += ` ${titleCase(enemy)} is in check!`;
  if (isCheckmate(enemy)) {
    state.gameOver = true;
    state.message += ` Checkmate! ${titleCase(state.turn)} wins!`;
    render(); return;
  }
  if (isStalemate(enemy)) {
    state.gameOver = true;
    state.message += " Stalemate — draw.";
    render(); return;
  }
  endTurn();
}

function endTurn() {
  const previous = state.turn;
  state.turn = opposite(state.turn);
  state.selected = null;
  state.targets = [];

  // Cooldowns and status effects decrease at the start of their owner's turn.
  for (const p of state.board.flat().filter(Boolean)) {
    if (p.color === state.turn && state.cooldowns[p.id] > 0) state.cooldowns[p.id]--;
    if (p.color === state.turn && state.stunned[p.id] > 0) state.stunned[p.id]--;
    if (p.color === state.turn && state.shields[p.id] > 0) state.shields[p.id]--;
  }

  if (state.frozen[state.turn] > 0) {
    state.frozen[state.turn]--;
    state.message = `${titleCase(state.turn)}'s turn is stopped by time manipulation!`;
    state.turn = previous;
    setTimeout(() => {
      state.turn = opposite(previous);
      render();
      if (state.frozen[state.turn] > 0) endTurn();
    }, 900);
  }

  render();
}

function selectedCharacter() {
  if (!state.selected) return null;
  const p = pieceAt(state.selected.r,state.selected.c);
  return p?.anime ? p : null;
}

function useAbility() {
  const p = selectedCharacter();
  if (!p || p.color !== state.turn || state.gameOver) return;
  if ((state.cooldowns[p.id] || 0) > 0) return;

  const pos = state.selected;
  const enemy = opposite(p.color);
  const nearby = [];
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
    const other = pieceAt(r,c);
    if (other && other.id !== p.id && Math.max(Math.abs(pos.r-r),Math.abs(pos.c-c)) <= 1) {
      nearby.push({ piece: other, r, c });
    }
  }

  let used = true;
  switch (p.characterId) {
    case "gojo":
      state.shields[p.id] = 2;
      state.message = "🔵 Infinity activates! Gojo is protected.";
      addEffect(pos.r,pos.c,"shield");
      break;

    case "sukuna":
      for (const t of nearby.filter(t => t.piece.color === enemy)) damageUnit(t.r,t.c,p.color);
      state.message = "🩸 Malevolent Shrine tears through the surrounding area!";
      addEffect(pos.r,pos.c,"explosion");
      break;

    case "dio":
    case "jotaro":
      state.frozen[enemy] = Math.max(state.frozen[enemy],1);
      state.message = p.characterId === "dio"
        ? "⏳ ZA WARUDO! The opposing turn is stopped."
        : "👊 Star Platinum stops time!";
      addEffect(pos.r,pos.c,"freeze");
      break;

    case "aizen": {
      const target = nearby.find(t => t.piece.color === enemy);
      if (!target) {
        state.message = "🌀 Aizen needs an adjacent enemy to hypnotize.";
        used = false; break;
      }
      state.stunned[target.piece.id] = 2;
      state.message = `🌀 ${target.piece.name} is caught in an illusion!`;
      addEffect(target.r,target.c,"freeze");
      break;
    }

    case "megumi": {
      const spot = findEmptyNear(pos.r,pos.c);
      if (!spot) { state.message = "No empty square nearby to summon a Divine Dog."; used = false; break; }
      const dog = makePiece("anime",p.color,{name:"Divine Dog",anime:true,icon:"🐺",temporary:true});
      dog.description = "Temporary summon.";
      state.board[spot.r][spot.c] = dog;
      state.message = "🐺 Divine Dog joins the battle!";
      addEffect(spot.r,spot.c,"burst");
      break;
    }

    case "isagi":
      state.targets = [];
      for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
        const unit = pieceAt(r,c);
        if (unit?.color === p.color && unit.id !== p.id) {
          state.targets.push(...legalMoves(r,c));
        }
      }
      state.message = "⚽ Meta Vision: your team's available moves are highlighted.";
      addEffect(pos.r,pos.c,"shield");
      break;

    case "crazydiamond": {
      const ally = state.captured[p.color].find(unit => unit.anime && !unit.temporary);
      const spot = findHomeEmpty(p.color);
      if (!ally || !spot) {
        state.message = "💎 No captured anime ally or empty home square to restore.";
        used = false; break;
      }
      state.captured[p.color] = state.captured[p.color].filter(unit => unit.id !== ally.id);
      state.board[spot.r][spot.c] = ally;
      state.message = `💎 Restoration brings ${ally.name} back!`;
      addEffect(spot.r,spot.c,"burst");
      break;
    }

    case "megumin":
      for (const t of nearby) damageUnit(t.r,t.c,p.color);
      state.message = "💥 EXPLOSION! The surrounding 3×3 area is blasted!";
      addEffect(pos.r,pos.c,"explosion");
      break;

    case "yhwach":
      state.shields[p.id] = 2;
      state.message = "👁️ The Almighty predicts danger. Shield activated.";
      addEffect(pos.r,pos.c,"shield");
      break;

    case "naruto": {
      const spot = findEmptyNear(pos.r,pos.c);
      if (!spot) { state.message = "No empty square nearby for a Shadow Clone."; used = false; break; }
      const clone = makePiece("anime",p.color,{name:"Shadow Clone",anime:true,icon:"🦊",temporary:true});
      clone.description = "Temporary clone.";
      state.board[spot.r][spot.c] = clone;
      state.message = "🦊 Shadow Clone created!";
      addEffect(spot.r,spot.c,"burst");
      break;
    }

    default:
      used = false;
      state.message = "This character's ability is not configured yet.";
  }

  if (used) {
    state.cooldowns[p.id] = p.cooldownLength || 3;
    state.selected = null;
    state.targets = [];
    endTurn();
  } else {
    render();
  }
}

function damageUnit(r,c,attackerColor) {
  const target = pieceAt(r,c);
  if (!target || target.color === attackerColor) return;
  if (target.type === "king") {
    state.message += " The king cannot be removed by an area ability.";
    return;
  }
  if (state.shields[target.id] > 0) {
    state.shields[target.id] = 0;
    state.message += ` ${target.name}'s shield absorbed the blast!`;
    return;
  }
  state.captured[attackerColor].push(target);
  state.scores[attackerColor] += VALUES[target.type] || 0;
  state.board[r][c] = null;
  addEffect(r,c,"explosion");
}

function findEmptyNear(r,c) {
  const spots = [];
  for (let dr=-1; dr<=1; dr++) for (let dc=-1; dc<=1; dc++) {
    const nr=r+dr,nc=c+dc;
    if ((dr||dc) && inside(nr,nc) && !pieceAt(nr,nc)) spots.push({r:nr,c:nc});
  }
  return spots[0] || null;
}

function findHomeEmpty(color) {
  const rows = color === "white" ? [9,8,7,6,5] : [0,1,2,3,4];
  for (const r of rows) {
    for (const c of [0,9,1,8,2,7,3,6,4,5]) {
      if (!pieceAt(r,c)) return {r,c};
    }
  }
  return null;
}

function hasAnyMove(color) {
  for (let r=0;r<SIZE;r++) for (let c=0;c<SIZE;c++) {
    const p=pieceAt(r,c);
    if (p?.color===color && legalMoves(r,c).length) return true;
  }
  return false;
}
function isCheckmate(color) {
  return inCheck(color) && !hasAnyMove(color);
}
function isStalemate(color) {
  return !inCheck(color) && !hasAnyMove(color);
}

$("abilityButton").addEventListener("click", useAbility);
$("restart").addEventListener("click", () => {
  state.message = "Battle reset.";
  initialBoard();
});
$("cancelDeploy").addEventListener("click", () => {
  state.pendingDeploy = null;
  state.selected = null;
  state.targets = [];
  state.message = "Selection cleared.";
  render();
});

initialBoard();
