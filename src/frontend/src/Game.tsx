import { useCallback, useEffect, useRef } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

type GameState =
  | "MENU"
  | "PLAYING"
  | "LEVEL_COMPLETE"
  | "GAME_OVER"
  | "ENDING"
  | "WIN";

interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  onGround: boolean;
  facing: 1 | -1;
  invincible: number;
  dead: boolean;
}

interface Enemy {
  x: number;
  y: number;
  vx: number;
  w: number;
  h: number;
  alive: boolean;
  stomped: number;
}

interface Scroll {
  x: number;
  y: number;
  collected: boolean;
  bobTimer: number;
}

interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Flag {
  x: number;
  y: number;
  w: number;
  h: number;
  reached: boolean;
}

interface LevelDef {
  skyColor: string;
  groundColor: string;
  platforms: Platform[];
  enemies: Array<{ x: number; y: number }>;
  scrolls: Array<{ x: number; y: number }>;
  flag: { x: number; y: number };
  worldWidth: number;
}

interface GameData {
  state: GameState;
  level: number;
  score: number;
  lives: number;
  scrollsCollected: number;
  gameOverQuestionIdx: number;
  usedQuestions: number[];
  player: Player;
  enemies: Enemy[];
  scrollItems: Scroll[];
  flag: Flag | null;
  cameraX: number;
  endingTimer: number;
  endingPhase: number;
  levelCompleteTimer: number;
  winTimer: number;
  deathTimer: number;
  particles: Particle[];
  stompParticles: StompParticle[];
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface StompParticle {
  x: number;
  y: number;
  vy: number;
  life: number;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const CANVAS_W = 800;
const CANVAS_H = 600;
const GRAVITY = 1500;
const JUMP_VEL = -600;
const WALK_SPEED = 200;
const GROUND_Y = CANVAS_H - 40;
const PLAYER_W = 20;
const PLAYER_H = 32;
const ENEMY_W = 20;
const ENEMY_H = 20;
const SCROLL_SIZE = 14;

const SOCRATIC_QUESTIONS = [
  "If knowledge is your power, what are you without it?",
  "The unexamined game is not worth playing. Will you try again?",
  "I know that I know nothing — do you know how to jump?",
  "Virtue is its own reward. Was dying worth it?",
  "What is justice if not the courage to press start again?",
  "Could it be that defeat is the beginning of wisdom?",
  "He who is not contented with what he has, would not be contented with what he would like to have.",
  "Beware the barrenness of a busy life — you forgot to dodge.",
  "The secret of happiness: not in seeking more, but in developing capacity to enjoy less... lives.",
  "To find yourself, think for yourself — and try again.",
];

// ─── Level Definitions ───────────────────────────────────────────────────────

function buildLevel(n: number): LevelDef {
  if (n === 1) {
    return {
      skyColor: "#5c94fc",
      groundColor: "#c84c0c",
      worldWidth: 3200,
      platforms: [
        { x: 0, y: GROUND_Y, w: 3200, h: 40 },
        { x: 200, y: 440, w: 128, h: 24 },
        { x: 420, y: 380, w: 128, h: 24 },
        { x: 650, y: 310, w: 128, h: 24 },
        { x: 900, y: 400, w: 160, h: 24 },
        { x: 1100, y: 340, w: 128, h: 24 },
        { x: 1350, y: 420, w: 128, h: 24 },
        { x: 1600, y: 360, w: 160, h: 24 },
        { x: 1850, y: 290, w: 128, h: 24 },
        { x: 2100, y: 390, w: 128, h: 24 },
        { x: 2350, y: 330, w: 160, h: 24 },
        { x: 2650, y: 410, w: 128, h: 24 },
        { x: 2900, y: 360, w: 128, h: 24 },
      ],
      enemies: [
        { x: 350, y: GROUND_Y - ENEMY_H },
        { x: 800, y: GROUND_Y - ENEMY_H },
        { x: 1200, y: GROUND_Y - ENEMY_H },
        { x: 900, y: 400 - ENEMY_H },
        { x: 1600, y: 360 - ENEMY_H },
      ],
      scrolls: [
        { x: 250, y: 420 },
        { x: 460, y: 360 },
        { x: 680, y: 290 },
        { x: 500, y: GROUND_Y - 30 },
        { x: 700, y: GROUND_Y - 30 },
        { x: 930, y: 380 },
        { x: 1130, y: 320 },
        { x: 1000, y: GROUND_Y - 30 },
        { x: 1400, y: 400 },
        { x: 1630, y: 340 },
      ],
      flag: { x: 3050, y: GROUND_Y - 200 },
    };
  }
  if (n === 2) {
    return {
      skyColor: "#1a1a4e",
      groundColor: "#8b4513",
      worldWidth: 4000,
      platforms: [
        // Ground sections with smaller gaps
        { x: 0, y: GROUND_Y, w: 350, h: 40 },
        { x: 450, y: GROUND_Y, w: 350, h: 40 },
        { x: 900, y: GROUND_Y, w: 450, h: 40 },
        { x: 1450, y: GROUND_Y, w: 450, h: 40 },
        { x: 2000, y: GROUND_Y, w: 350, h: 40 },
        { x: 2450, y: GROUND_Y, w: 450, h: 40 },
        { x: 3000, y: GROUND_Y, w: 600, h: 40 },
        { x: 3700, y: GROUND_Y, w: 400, h: 40 },
        // Floating platforms - reachable heights
        { x: 200, y: 420, w: 120, h: 24 },
        { x: 460, y: 360, w: 120, h: 24 },
        { x: 700, y: 300, w: 120, h: 24 },
        { x: 950, y: 380, w: 128, h: 24 },
        { x: 1150, y: 320, w: 120, h: 24 },
        { x: 1350, y: 380, w: 128, h: 24 },
        { x: 1550, y: 320, w: 128, h: 24 },
        { x: 1750, y: 380, w: 120, h: 24 },
        { x: 1950, y: 320, w: 120, h: 24 },
        { x: 2150, y: 380, w: 128, h: 24 },
        { x: 2350, y: 320, w: 120, h: 24 },
        { x: 2550, y: 380, w: 128, h: 24 },
        { x: 2750, y: 320, w: 120, h: 24 },
        { x: 3000, y: 380, w: 128, h: 24 },
        { x: 3200, y: 320, w: 120, h: 24 },
      ],
      enemies: [
        { x: 500, y: GROUND_Y - ENEMY_H },
        { x: 950, y: GROUND_Y - ENEMY_H },
        { x: 1500, y: GROUND_Y - ENEMY_H },
        { x: 2050, y: GROUND_Y - ENEMY_H },
        { x: 2500, y: GROUND_Y - ENEMY_H },
        { x: 3050, y: GROUND_Y - ENEMY_H },
      ],
      scrolls: Array.from({ length: 15 }, (_, i) => ({
        x: 300 + i * 240,
        y: GROUND_Y - 30,
      })),
      flag: { x: 3800, y: GROUND_Y - 220 },
    };
  }
  return {
    skyColor: "#0a0a1a",
    groundColor: "#6b2222",
    worldWidth: 5000,
    platforms: [
      { x: 0, y: GROUND_Y, w: 200, h: 40 },
      { x: 300, y: GROUND_Y, w: 200, h: 40 },
      { x: 600, y: GROUND_Y, w: 200, h: 40 },
      { x: 900, y: GROUND_Y, w: 300, h: 40 },
      { x: 1300, y: GROUND_Y, w: 200, h: 40 },
      { x: 1600, y: GROUND_Y, w: 300, h: 40 },
      { x: 2000, y: GROUND_Y, w: 400, h: 40 },
      { x: 2500, y: GROUND_Y, w: 300, h: 40 },
      { x: 2900, y: GROUND_Y, w: 400, h: 40 },
      { x: 3400, y: GROUND_Y, w: 300, h: 40 },
      { x: 3800, y: GROUND_Y, w: 400, h: 40 },
      { x: 4300, y: GROUND_Y, w: 700, h: 40 },
      { x: 150, y: 430, w: 80, h: 24 },
      { x: 330, y: 360, w: 80, h: 24 },
      { x: 500, y: 290, w: 80, h: 24 },
      { x: 650, y: 230, w: 80, h: 24 },
      { x: 820, y: 390, w: 80, h: 24 },
      { x: 1000, y: 300, w: 80, h: 24 },
      { x: 1150, y: 230, w: 80, h: 24 },
      { x: 1350, y: 420, w: 96, h: 24 },
      { x: 1540, y: 340, w: 80, h: 24 },
      { x: 1720, y: 270, w: 80, h: 24 },
      { x: 1900, y: 210, w: 80, h: 24 },
      { x: 2100, y: 380, w: 96, h: 24 },
      { x: 2280, y: 300, w: 80, h: 24 },
      { x: 2550, y: 240, w: 80, h: 24 },
      { x: 2720, y: 380, w: 80, h: 24 },
      { x: 2950, y: 300, w: 96, h: 24 },
      { x: 3150, y: 230, w: 80, h: 24 },
      { x: 3450, y: 390, w: 80, h: 24 },
      { x: 3650, y: 310, w: 80, h: 24 },
      { x: 3850, y: 240, w: 96, h: 24 },
      { x: 4050, y: 370, w: 80, h: 24 },
      { x: 4250, y: 290, w: 80, h: 24 },
    ],
    enemies: [
      { x: 350, y: GROUND_Y - ENEMY_H },
      { x: 650, y: GROUND_Y - ENEMY_H },
      { x: 1000, y: GROUND_Y - ENEMY_H },
      { x: 1400, y: GROUND_Y - ENEMY_H },
      { x: 1700, y: GROUND_Y - ENEMY_H },
      { x: 2100, y: GROUND_Y - ENEMY_H },
      { x: 2600, y: GROUND_Y - ENEMY_H },
      { x: 330, y: 360 - ENEMY_H },
      { x: 1000, y: 300 - ENEMY_H },
      { x: 1720, y: 270 - ENEMY_H },
      { x: 2280, y: 300 - ENEMY_H },
      { x: 3150, y: 230 - ENEMY_H },
      { x: 3850, y: 240 - ENEMY_H },
    ],
    scrolls: Array.from({ length: 20 }, (_, i) => ({
      x: 200 + i * 230,
      y: GROUND_Y - 30,
    })),
    flag: { x: 4700, y: GROUND_Y - 240 },
  };
}

// ─── Drawing helpers ──────────────────────────────────────────────────────────

function drawBrickPlatform(
  ctx: CanvasRenderingContext2D,
  p: Platform,
  camX: number,
) {
  const sx = p.x - camX;
  const BRICK_W = 32;
  const BRICK_H = p.h;
  ctx.fillStyle = "#c84c0c";
  ctx.fillRect(sx, p.y, p.w, BRICK_H);
  ctx.fillStyle = "#e06020";
  ctx.fillRect(sx, p.y, p.w, 3);
  ctx.fillStyle = "#8b3000";
  for (let bx = 0; bx < p.w; bx += BRICK_W) {
    ctx.fillRect(sx + bx, p.y, 2, BRICK_H);
  }
  ctx.fillRect(sx, p.y + Math.floor(BRICK_H / 2), p.w, 2);
}

function drawGround(ctx: CanvasRenderingContext2D, p: Platform, camX: number) {
  const sx = p.x - camX;
  ctx.fillStyle = "#50b050";
  ctx.fillRect(sx, p.y, p.w, 10);
  ctx.fillStyle = "#c87820";
  ctx.fillRect(sx, p.y + 10, p.w, p.h - 10);
  ctx.fillStyle = "#9a5a10";
  for (let bx = 0; bx < p.w; bx += 32) {
    ctx.fillRect(sx + bx, p.y + 10, 2, p.h - 10);
  }
  ctx.fillRect(sx, p.y + 26, p.w, 2);
}

function drawSocrates(ctx: CanvasRenderingContext2D, p: Player, camX: number) {
  const sx = p.x - camX;
  const sy = p.y;
  const alpha =
    p.invincible > 0
      ? Math.floor(p.invincible * 10) % 2 === 0
        ? 0.4
        : 1.0
      : 1.0;
  ctx.globalAlpha = alpha;

  if (p.dead) {
    ctx.save();
    ctx.translate(sx + p.w / 2, sy + p.h / 2);
    ctx.rotate(p.invincible * 10);
    ctx.translate(-p.w / 2, -p.h / 2);
    drawSocratesBody(ctx, 0, 0, p.facing);
    ctx.restore();
  } else {
    drawSocratesBody(ctx, sx, sy, p.facing);
  }
  ctx.globalAlpha = 1.0;
}

function drawSocratesBody(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  facing: 1 | -1,
) {
  ctx.fillStyle = "#f0e8d0";
  ctx.fillRect(sx + 3, sy + 14, 14, 18);
  ctx.fillStyle = "#d4c8a8";
  ctx.fillRect(sx + 3, sy + 14, 2, 18);
  ctx.fillRect(sx + 8, sy + 16, 2, 16);
  ctx.fillRect(sx + 13, sy + 14, 2, 18);
  ctx.fillStyle = "#d4956a";
  ctx.fillRect(sx + 5, sy + 2, 10, 10);
  ctx.fillStyle = "#f0f0f0";
  ctx.fillRect(sx + 5, sy + 2, 10, 3);
  ctx.fillRect(sx + 4, sy + 3, 2, 6);
  ctx.fillRect(sx + 14, sy + 3, 2, 6);
  ctx.fillStyle = "#e8e8e8";
  ctx.fillRect(sx + 5, sy + 10, 10, 6);
  ctx.fillRect(sx + 6, sy + 14, 8, 3);
  ctx.fillRect(sx + 7, sy + 17, 6, 2);
  ctx.fillStyle = "#1a1a1a";
  if (facing === 1) {
    ctx.fillRect(sx + 11, sy + 5, 2, 2);
    ctx.fillRect(sx + 7, sy + 5, 2, 2);
  } else {
    ctx.fillRect(sx + 7, sy + 5, 2, 2);
    ctx.fillRect(sx + 11, sy + 5, 2, 2);
  }
  ctx.fillStyle = "#d4956a";
  if (facing === 1) {
    ctx.fillRect(sx + 15, sy + 16, 4, 3);
  } else {
    ctx.fillRect(sx + 1, sy + 16, 4, 3);
  }
  ctx.fillStyle = "#8b6914";
  ctx.fillRect(sx + 3, sy + 30, 6, 3);
  ctx.fillRect(sx + 11, sy + 30, 6, 3);
  ctx.fillStyle = "#6b5010";
  ctx.fillRect(sx + 2, sy + 33, 7, 2);
  ctx.fillRect(sx + 11, sy + 33, 7, 2);
}

function drawEnemy(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  camX: number,
  timer: number,
) {
  if (!e.alive && e.stomped <= 0) return;
  const sx = e.x - camX;
  const sy = e.y;

  if (!e.alive) {
    ctx.fillStyle = "#8b4513";
    ctx.fillRect(sx, sy + e.h - 6, e.w, 6);
    return;
  }

  const wobble = Math.floor(timer * 4) % 2;
  ctx.fillStyle = "#6b3a8c";
  ctx.fillRect(sx + 2, sy + 8, 16, 12);
  ctx.fillStyle = "#5a2e7a";
  ctx.fillRect(sx + 1, sy + 16, 18, 4);
  ctx.fillStyle = "#7ab878";
  ctx.fillRect(sx + 4, sy, 12, 10);
  ctx.fillStyle = "#ff2020";
  ctx.fillRect(sx + 5, sy + 3, 3, 3);
  ctx.fillRect(sx + 12, sy + 3, 3, 3);
  ctx.fillStyle = "#4a2060";
  if (wobble === 0) {
    ctx.fillRect(sx + 4, sy + 20, 5, 6);
    ctx.fillRect(sx + 11, sy + 20, 5, 4);
  } else {
    ctx.fillRect(sx + 4, sy + 20, 5, 4);
    ctx.fillRect(sx + 11, sy + 20, 5, 6);
  }
}

function drawScroll(ctx: CanvasRenderingContext2D, s: Scroll, camX: number) {
  if (s.collected) return;
  const sx = s.x - camX;
  const bob = Math.sin(s.bobTimer * 3) * 3;
  const sy = s.y + bob;
  ctx.fillStyle = "#ffe040";
  ctx.fillRect(sx - 1, sy - 1, SCROLL_SIZE + 2, SCROLL_SIZE + 2);
  ctx.fillStyle = "#ffd700";
  ctx.fillRect(sx, sy, SCROLL_SIZE, SCROLL_SIZE);
  ctx.fillStyle = "#c8a000";
  ctx.fillRect(sx + 1, sy + 1, 3, SCROLL_SIZE - 2);
  ctx.fillRect(sx + SCROLL_SIZE - 4, sy + 1, 3, SCROLL_SIZE - 2);
  ctx.fillStyle = "#ffee80";
  ctx.fillRect(sx + 4, sy + 2, SCROLL_SIZE - 8, 2);
  ctx.fillRect(sx + 4, sy + 6, SCROLL_SIZE - 8, 2);
  ctx.fillRect(sx + 4, sy + 10, SCROLL_SIZE - 8, 2);
}

function drawFlag(ctx: CanvasRenderingContext2D, f: Flag, camX: number) {
  const sx = f.x - camX;
  ctx.fillStyle = "#c0c0c0";
  ctx.fillRect(sx + f.w / 2 - 2, f.y, 4, f.h);
  ctx.fillStyle = f.reached ? "#20ff20" : "#ff2020";
  ctx.fillRect(sx + f.w / 2 + 2, f.y, 20, 14);
  ctx.fillStyle = f.reached ? "#10dd10" : "#dd1010";
  ctx.fillRect(sx + f.w / 2 + 2, f.y, 20, 3);
  ctx.fillStyle = "#ffff00";
  ctx.fillRect(sx + f.w / 2 + 10, f.y + 4, 4, 4);
}

function drawHUD(
  ctx: CanvasRenderingContext2D,
  score: number,
  lives: number,
  level: number,
  scrolls: number,
) {
  ctx.fillStyle = "rgba(0,0,0,0.7)";
  ctx.fillRect(0, 0, CANVAS_W, 36);
  ctx.font = "bold 16px monospace";
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#ffffff";
  ctx.fillText("SCORE", 16, 14);
  ctx.fillStyle = "#ffff00";
  ctx.fillText(score.toString().padStart(6, "0"), 16, 30);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("WORLD", 220, 14);
  ctx.fillStyle = "#ffff00";
  ctx.fillText(`${level}-1`, 226, 30);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("SCROLLS", 380, 14);
  ctx.fillStyle = "#ffd700";
  ctx.fillText(scrolls.toString(), 390, 30);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("LIVES", 580, 14);
  for (let i = 0; i < lives; i++) {
    ctx.fillStyle = "#d4956a";
    ctx.fillRect(640 + i * 22, 20, 8, 8);
    ctx.fillStyle = "#f0f0f0";
    ctx.fillRect(640 + i * 22, 20, 8, 2);
    ctx.fillStyle = "#e8e8e8";
    ctx.fillRect(640 + i * 22, 26, 8, 4);
  }
}

function drawPixelText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = "center",
) {
  ctx.font = `bold ${size}px monospace`;
  ctx.textAlign = align;
  ctx.fillStyle = "#000";
  ctx.fillText(text, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.textAlign = "left";
}

// ─── Collision ────────────────────────────────────────────────────────────────

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

// ─── Game Component ───────────────────────────────────────────────────────────

export default function Game() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameData | null>(null);
  const rafRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const jumpPressedRef = useRef<boolean>(false);
  const actionPressedRef = useRef<boolean>(false);

  const initLevel = useCallback((level: number): Partial<GameData> => {
    const def = buildLevel(level);
    const player: Player = {
      x: 60,
      y: GROUND_Y - PLAYER_H,
      vx: 0,
      vy: 0,
      w: PLAYER_W,
      h: PLAYER_H,
      onGround: false,
      facing: 1,
      invincible: 0,
      dead: false,
    };
    const enemies: Enemy[] = def.enemies.map((e) => ({
      x: e.x,
      y: e.y,
      vx: -80,
      w: ENEMY_W,
      h: ENEMY_H,
      alive: true,
      stomped: 0,
    }));
    const scrollItems: Scroll[] = def.scrolls.map((s) => ({
      x: s.x,
      y: s.y,
      collected: false,
      bobTimer: Math.random() * Math.PI * 2,
    }));
    const flagDef = def.flag;
    const flag: Flag = {
      x: flagDef.x,
      y: flagDef.y,
      w: 32,
      h: flagDef.y > GROUND_Y - 150 ? 150 : GROUND_Y - flagDef.y,
      reached: false,
    };
    return { player, enemies, scrollItems, flag, cameraX: 0 };
  }, []);

  const resetGame = useCallback(
    (level = 1, keepLives = false) => {
      const prev = stateRef.current;
      const levelData = initLevel(level);
      stateRef.current = {
        state: "PLAYING",
        level,
        score: prev?.score ?? 0,
        lives: keepLives ? (prev?.lives ?? 3) : 3,
        scrollsCollected: 0,
        gameOverQuestionIdx: prev?.gameOverQuestionIdx ?? 0,
        usedQuestions: prev?.usedQuestions ?? [],
        player: levelData.player!,
        enemies: levelData.enemies!,
        scrollItems: levelData.scrollItems!,
        flag: levelData.flag!,
        cameraX: 0,
        endingTimer: 0,
        endingPhase: 0,
        levelCompleteTimer: 0,
        winTimer: 0,
        deathTimer: 0,
        particles: [],
        stompParticles: [],
      };
    },
    [initLevel],
  );

  const getNextQuestion = useCallback(() => {
    const g = stateRef.current!;
    const available = SOCRATIC_QUESTIONS.map((_, i) => i).filter(
      (i) => !g.usedQuestions.includes(i),
    );
    if (available.length === 0) {
      g.usedQuestions = [];
      return 0;
    }
    const idx = available[Math.floor(Math.random() * available.length)];
    g.usedQuestions.push(idx);
    return idx;
  }, []);

  const startGame = useCallback(
    (g: GameData) => {
      g.score = 0;
      g.lives = 3;
      g.usedQuestions = [];
      const ld = initLevel(1);
      Object.assign(g, ld);
      g.state = "PLAYING";
      g.level = 1;
      g.scrollsCollected = 0;
      g.cameraX = 0;
      g.particles = [];
      g.stompParticles = [];
    },
    [initLevel],
  );

  const update = useCallback(
    (dt: number) => {
      const g = stateRef.current;
      if (!g) return;

      // Handle screen transitions via actionPressed
      if (actionPressedRef.current) {
        actionPressedRef.current = false;
        if (g.state === "MENU") {
          startGame(g);
          return;
        }
        if (g.state === "GAME_OVER") {
          startGame(g);
          return;
        }
        if (g.state === "WIN") {
          g.state = "MENU";
          return;
        }
        if (g.state === "ENDING" && g.endingPhase >= 5) {
          g.state = "WIN";
          g.winTimer = 0;
          return;
        }
      }

      if (g.state === "MENU" || g.state === "WIN") return;
      if (g.state === "GAME_OVER") return;

      if (g.state === "LEVEL_COMPLETE") {
        g.levelCompleteTimer += dt;
        if (g.levelCompleteTimer > 2.5) {
          if (g.level >= 3) {
            g.state = "ENDING";
            g.endingTimer = 0;
            g.endingPhase = 0;
          } else {
            resetGame(g.level + 1, true);
          }
        }
        return;
      }

      if (g.state === "ENDING") {
        g.endingTimer += dt;
        if (g.endingTimer > 2.0 && g.endingPhase === 0) g.endingPhase = 1;
        if (g.endingTimer > 4.0 && g.endingPhase === 1) g.endingPhase = 2;
        if (g.endingTimer > 6.0 && g.endingPhase === 2) g.endingPhase = 3;
        if (g.endingTimer > 8.5 && g.endingPhase === 3) g.endingPhase = 4;
        if (g.endingTimer > 11.0 && g.endingPhase === 4) g.endingPhase = 5;
        return;
      }

      if (g.state !== "PLAYING") return;

      const p = g.player;
      const def = buildLevel(g.level);

      // Death animation
      if (p.dead) {
        g.deathTimer += dt;
        p.vy += GRAVITY * dt;
        p.y += p.vy * dt;
        p.invincible += dt;
        if (g.deathTimer > 2.0) {
          g.lives -= 1;
          if (g.lives <= 0) {
            const qi = getNextQuestion();
            g.gameOverQuestionIdx = qi;
            g.state = "GAME_OVER";
          } else {
            const levelData = initLevel(g.level);
            g.player = levelData.player!;
            g.enemies = levelData.enemies!;
            g.scrollItems = levelData.scrollItems!;
            g.flag = levelData.flag!;
            g.cameraX = 0;
            g.deathTimer = 0;
          }
        }
        return;
      }

      // Auto-run right
      p.vx = WALK_SPEED;
      p.facing = 1;

      // Jump input
      if (jumpPressedRef.current && p.onGround) {
        p.vy = JUMP_VEL;
        p.onGround = false;
      }
      jumpPressedRef.current = false;

      // Physics
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.x = Math.max(0, Math.min(def.worldWidth - p.w, p.x));

      if (p.invincible > 0) p.invincible -= dt;

      // Platform collision
      p.onGround = false;
      for (const plat of def.platforms) {
        if (rectsOverlap(p.x, p.y, p.w, p.h, plat.x, plat.y, plat.w, plat.h)) {
          const prevBottom = p.y + p.h - p.vy * dt;
          if (prevBottom <= plat.y + 4 && p.vy >= 0) {
            p.y = plat.y - p.h;
            p.vy = 0;
            p.onGround = true;
          } else if (p.vy < 0 && p.y < plat.y + plat.h) {
            p.y = plat.y + plat.h;
            p.vy = 0;
          } else {
            const overlapLeft = p.x + p.w - plat.x;
            const overlapRight = plat.x + plat.w - p.x;
            if (overlapLeft < overlapRight) p.x = plat.x - p.w;
            else p.x = plat.x + plat.w;
          }
        }
      }

      // Fall off screen
      if (p.y > CANVAS_H + 100) {
        p.dead = true;
        p.vy = JUMP_VEL;
        g.deathTimer = 0;
      }

      // Update scrolls
      for (const s of g.scrollItems) {
        s.bobTimer += dt;
        if (
          !s.collected &&
          rectsOverlap(p.x, p.y, p.w, p.h, s.x, s.y, SCROLL_SIZE, SCROLL_SIZE)
        ) {
          s.collected = true;
          g.score += 10;
          g.scrollsCollected++;
          g.stompParticles.push({
            x: s.x - g.cameraX,
            y: s.y,
            vy: -80,
            life: 0.8,
          });
        }
      }

      const spawnStompParticles = (x: number, y: number) => {
        for (let i = 0; i < 8; i++) {
          g.particles.push({
            x: x + Math.random() * 20,
            y,
            vx: (Math.random() - 0.5) * 200,
            vy: -Math.random() * 300 - 100,
            life: 0.5,
            maxLife: 0.5,
            color: ["#6b3a8c", "#7ab878", "#ff8800"][
              Math.floor(Math.random() * 3)
            ],
            size: 4 + Math.random() * 4,
          });
        }
      };

      // Update enemies
      for (const e of g.enemies) {
        if (!e.alive) {
          e.stomped -= dt;
          continue;
        }
        e.x += e.vx * dt;
        let onPlat = false;
        for (const plat of def.platforms) {
          if (
            e.x + e.w > plat.x &&
            e.x < plat.x + plat.w &&
            Math.abs(e.y + e.h - plat.y) < 8
          ) {
            onPlat = true;
            const futureX = e.x + e.vx * 0.1;
            if (futureX < plat.x || futureX + e.w > plat.x + plat.w) {
              e.vx = -e.vx;
            }
          }
          if (
            rectsOverlap(e.x, e.y, e.w, e.h, plat.x, plat.y, plat.w, plat.h)
          ) {
            if (e.vx < 0) e.x = plat.x + plat.w;
            else e.x = plat.x - e.w;
            e.vx = -e.vx;
          }
        }
        if (!onPlat && e.y + e.h < CANVAS_H) {
          e.vx = -e.vx;
        }

        if (
          p.invincible <= 0 &&
          rectsOverlap(p.x, p.y, p.w, p.h, e.x, e.y, e.w, e.h)
        ) {
          const prevPlayerBottom = p.y + p.h - p.vy * dt;
          if (prevPlayerBottom <= e.y + 6 && p.vy > 0) {
            e.alive = false;
            e.stomped = 0.5;
            p.vy = JUMP_VEL * 0.5;
            g.score += 100;
            spawnStompParticles(e.x - g.cameraX, e.y);
          } else {
            p.invincible = 2.0;
            p.vx = p.x < e.x ? -300 : 300;
            p.vy = -300;
            p.dead = true;
            p.vy = JUMP_VEL;
            g.deathTimer = 0;
          }
        }
      }

      // Update particles
      g.particles = g.particles.filter((part) => part.life > 0);
      for (const part of g.particles) {
        part.x += part.vx * dt;
        part.y += part.vy * dt;
        part.vy += 600 * dt;
        part.life -= dt;
      }
      g.stompParticles = g.stompParticles.filter((sp) => sp.life > 0);
      for (const sp of g.stompParticles) {
        sp.y += sp.vy * dt;
        sp.life -= dt;
      }

      // Check flag
      if (
        g.flag &&
        !g.flag.reached &&
        rectsOverlap(p.x, p.y, p.w, p.h, g.flag.x, g.flag.y, g.flag.w, g.flag.h)
      ) {
        g.flag.reached = true;
        g.score += 500;
        g.state = "LEVEL_COMPLETE";
        g.levelCompleteTimer = 0;
      }

      // Camera
      const targetCam = p.x - CANVAS_W / 3;
      g.cameraX = Math.max(0, Math.min(def.worldWidth - CANVAS_W, targetCam));
    },
    [resetGame, initLevel, getNextQuestion, startGame],
  );

  // ─── Draw ─────────────────────────────────────────────────────────────────

  const draw = useCallback((ctx: CanvasRenderingContext2D) => {
    const g = stateRef.current;
    if (!g) return;

    const def = buildLevel(g.level);
    ctx.imageSmoothingEnabled = false;

    if (g.state === "ENDING") {
      ctx.fillStyle = "#0a0510";
    } else {
      ctx.fillStyle = def.skyColor;
    }
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    if (g.state === "MENU") {
      drawMenu(ctx);
      return;
    }
    if (g.state === "GAME_OVER") {
      drawGameOver(ctx, SOCRATIC_QUESTIONS[g.gameOverQuestionIdx]);
      return;
    }
    if (g.state === "WIN") {
      drawWin(ctx, g.score);
      return;
    }
    if (g.state === "ENDING") {
      drawEnding(ctx, g);
      return;
    }

    drawBackground(ctx, g.cameraX, def.skyColor);

    for (const p of def.platforms) {
      const sx = p.x - g.cameraX;
      if (sx + p.w < 0 || sx > CANVAS_W) continue;
      if (p.y >= GROUND_Y) drawGround(ctx, p, g.cameraX);
      else drawBrickPlatform(ctx, p, g.cameraX);
    }

    if (g.flag) drawFlag(ctx, g.flag, g.cameraX);
    for (const s of g.scrollItems) drawScroll(ctx, s, g.cameraX);
    for (const e of g.enemies)
      drawEnemy(ctx, e, g.cameraX, g.endingTimer || Date.now() / 1000);
    drawSocrates(ctx, g.player, g.cameraX);

    for (const part of g.particles) {
      ctx.globalAlpha = part.life / part.maxLife;
      ctx.fillStyle = part.color;
      ctx.fillRect(
        part.x - part.size / 2,
        part.y - part.size / 2,
        part.size,
        part.size,
      );
    }
    ctx.globalAlpha = 1;

    for (const sp of g.stompParticles) {
      ctx.font = "bold 14px monospace";
      ctx.fillStyle = `rgba(255,255,0,${sp.life})`;
      ctx.fillText("+10", sp.x, sp.y);
    }

    drawHUD(ctx, g.score, g.lives, g.level, g.scrollsCollected);

    if (g.state === "LEVEL_COMPLETE") {
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      drawPixelText(ctx, "LEVEL COMPLETE!", CANVAS_W / 2, 220, 32, "#ffff00");
      drawPixelText(ctx, "+500 BONUS", CANVAS_W / 2, 270, 20, "#ffd700");
      if (g.level < 3) {
        drawPixelText(
          ctx,
          `PREPARING WORLD ${g.level + 1}-1...`,
          CANVAS_W / 2,
          320,
          18,
          "#ffffff",
        );
      } else {
        drawPixelText(
          ctx,
          "THE FINAL CHAPTER...",
          CANVAS_W / 2,
          320,
          18,
          "#ff8888",
        );
      }
    }
  }, []);

  // ─── Scene renderers ──────────────────────────────────────────────────────

  function drawMenu(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = "#000080";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = "#ffffff";
    const starPositions = [
      [50, 30],
      [120, 60],
      [200, 20],
      [350, 45],
      [480, 15],
      [600, 70],
      [720, 30],
      [760, 55],
      [80, 100],
      [300, 90],
      [550, 110],
      [680, 80],
      [400, 130],
      [150, 140],
    ];
    for (const [sx, sy] of starPositions) {
      ctx.fillRect(sx, sy, 2, 2);
    }
    drawPixelText(ctx, "SOCRATES", CANVAS_W / 2, 130, 56, "#ffff00");
    drawPixelText(ctx, "QUEST", CANVAS_W / 2, 190, 56, "#ff8800");
    drawPixelText(ctx, "THE EXAMINED LIFE", CANVAS_W / 2, 235, 20, "#ffffff");
    ctx.save();
    ctx.scale(3, 3);
    drawSocratesBody(ctx, CANVAS_W / 6 - 10, 90, 1);
    ctx.restore();

    // Controls box
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(CANVAS_W / 2 - 200, 290, 400, 120);
    ctx.strokeStyle = "#ffff00";
    ctx.lineWidth = 2;
    ctx.strokeRect(CANVAS_W / 2 - 200, 290, 400, 120);
    drawPixelText(
      ctx,
      "TAP TO JUMP  *  AUTO-RUN",
      CANVAS_W / 2,
      340,
      16,
      "#aaffaa",
    );
    drawPixelText(
      ctx,
      "Jump on enemies to defeat them!",
      CANVAS_W / 2,
      368,
      13,
      "#aaffaa",
    );
    drawPixelText(
      ctx,
      "Collect golden scrolls for points!",
      CANVAS_W / 2,
      390,
      13,
      "#ffd700",
    );

    if (Math.floor(Date.now() / 500) % 2 === 0) {
      drawPixelText(
        ctx,
        "TAP / CLICK / SPACE TO START",
        CANVAS_W / 2,
        460,
        20,
        "#ffffff",
      );
    }
    drawPixelText(
      ctx,
      "© 2026 SOCRATES QUEST  |  Built with caffeine.ai",
      CANVAS_W / 2,
      570,
      11,
      "#888888",
    );
  }

  function drawGameOver(ctx: CanvasRenderingContext2D, question: string) {
    ctx.fillStyle = "#200000";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = "#800000";
    for (let i = 0; i < 20; i++) {
      ctx.fillRect(i * 40, 0, 2, CANVAS_H);
    }
    drawPixelText(ctx, "GAME OVER", CANVAS_W / 2, 120, 52, "#ff2020");
    ctx.save();
    ctx.scale(2.5, 2.5);
    drawSocratesBody(ctx, CANVAS_W / 5, 58, 1);
    ctx.restore();
    ctx.fillStyle = "rgba(0,0,0,0.8)";
    ctx.fillRect(80, 200, CANVAS_W - 160, 160);
    ctx.strokeStyle = "#ffaa00";
    ctx.lineWidth = 3;
    ctx.strokeRect(80, 200, CANVAS_W - 160, 160);
    drawPixelText(ctx, "SOCRATES ASKS:", CANVAS_W / 2, 226, 16, "#ffaa00");
    ctx.font = "italic 15px Georgia, serif";
    ctx.fillStyle = "#ffe0a0";
    ctx.textAlign = "center";
    const words = question.split(" ");
    let line = "";
    let lineY = 258;
    for (const word of words) {
      const test = `${line}${word} `;
      if (ctx.measureText(test).width > 580 && line !== "") {
        ctx.fillText(line.trim(), CANVAS_W / 2, lineY);
        lineY += 22;
        line = `${word} `;
      } else {
        line = test;
      }
    }
    if (line.trim()) ctx.fillText(line.trim(), CANVAS_W / 2, lineY);
    ctx.textAlign = "left";
    if (Math.floor(Date.now() / 600) % 2 === 0) {
      drawPixelText(
        ctx,
        "TAP / CLICK / SPACE TO TRY AGAIN",
        CANVAS_W / 2,
        400,
        18,
        "#ffffff",
      );
    }
    drawPixelText(
      ctx,
      "PRESS M FOR MENU  |  TAP TO RETRY",
      CANVAS_W / 2,
      430,
      14,
      "#aaaaaa",
    );
  }

  function drawBackground(
    ctx: CanvasRenderingContext2D,
    camX: number,
    sky: string,
  ) {
    const cloudPositions = [
      100, 350, 650, 950, 1250, 1550, 1850, 2200, 2600, 3000,
    ];
    const px = camX * 0.3;
    ctx.fillStyle = "#ffffff";
    for (const cx of cloudPositions) {
      const scx =
        ((((cx - px) % (CANVAS_W + 200)) + CANVAS_W + 200) % (CANVAS_W + 200)) -
        100;
      ctx.fillRect(scx, 100, 40, 16);
      ctx.fillRect(scx - 10, 108, 60, 14);
      ctx.fillRect(scx + 5, 90, 30, 14);
    }
    if (sky !== "#1a1a4e" && sky !== "#0a0a1a") {
      ctx.fillStyle = "#2d8a2d";
      const mts = [0, 150, 350, 520, 700, 900, 1100];
      for (const mx of mts) {
        const smx =
          ((((mx - camX * 0.5) % (CANVAS_W + 300)) + CANVAS_W + 300) %
            (CANVAS_W + 300)) -
          100;
        ctx.beginPath();
        ctx.moveTo(smx, GROUND_Y);
        ctx.lineTo(smx + 75, GROUND_Y - 120);
        ctx.lineTo(smx + 150, GROUND_Y);
        ctx.fill();
      }
    }
  }

  function drawEnding(ctx: CanvasRenderingContext2D, g: GameData) {
    const t = g.endingTimer;
    const phase = g.endingPhase;
    ctx.fillStyle = "#2a2a2a";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = "#333333";
    for (let row = 0; row < 10; row++) {
      for (let col = 0; col < 13; col++) {
        const ox = (row % 2) * 30;
        ctx.fillRect(col * 64 + ox + 2, row * 64 + 2, 60, 28);
        ctx.fillRect(col * 64 + ox + 2, row * 64 + 34, 60, 28);
      }
    }
    ctx.fillStyle = "#555555";
    for (let b = 0; b < 5; b++) {
      ctx.fillRect(600 + b * 30, 80, 8, 300);
    }
    ctx.fillRect(600, 80, 130, 10);
    ctx.fillRect(600, 380, 130, 10);
    ctx.fillStyle = `rgba(255, 160, 0, ${0.08 + 0.04 * Math.sin(t * 7)})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = "#8b4513";
    ctx.fillRect(560, 140, 8, 30);
    ctx.fillStyle = "#ff8800";
    ctx.fillRect(556, 128, 16, 16);
    ctx.fillStyle = "#ffff00";
    ctx.fillRect(560, 124, 8, 8);
    if (phase >= 1) {
      const cupX = 420;
      const cupY = 380;
      const appear = Math.min(1, (t - 2.0) * 2);
      ctx.globalAlpha = appear;
      ctx.fillStyle = "#888";
      ctx.fillRect(cupX, cupY, 30, 40);
      ctx.fillRect(cupX - 5, cupY + 30, 40, 8);
      ctx.fillStyle = "#2d8c3c";
      ctx.fillRect(cupX + 4, cupY + 4, 22, 16);
      ctx.globalAlpha = 1;
    }
    let socX = 300;
    let socY = 340;
    let socAlpha = 1.0;
    if (phase === 2) {
      const progress = Math.min(1, (t - 4.0) * 0.8);
      socX = 300 + progress * 100;
    } else if (phase >= 3) {
      socX = 400;
      const fallProgress = Math.min(1, (t - 6.0) * 0.5);
      socY = 340 + fallProgress * 80;
      socAlpha = Math.max(0, 1 - fallProgress * 0.8);
    }
    ctx.globalAlpha = socAlpha;
    ctx.save();
    ctx.scale(2.5, 2.5);
    drawSocratesBody(
      ctx,
      socX / 2.5 - 10,
      socY / 2.5 - 16,
      phase >= 2 ? 1 : -1,
    );
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(0, CANVAS_H - 180, CANVAS_W, 180);
    if (phase === 0 || (phase === 1 && t < 4)) {
      drawPixelText(
        ctx,
        "399 BC. Athens.",
        CANVAS_W / 2,
        CANVAS_H - 140,
        18,
        "#dddddd",
      );
      drawPixelText(
        ctx,
        "Socrates is sentenced to death.",
        CANVAS_W / 2,
        CANVAS_H - 110,
        16,
        "#ffffff",
      );
      drawPixelText(
        ctx,
        "He calmly accepts the hemlock.",
        CANVAS_W / 2,
        CANVAS_H - 82,
        15,
        "#aaddaa",
      );
    } else if (phase === 2) {
      drawPixelText(
        ctx,
        '"Crito, I owe a cock to Asclepius..."',
        CANVAS_W / 2,
        CANVAS_H - 120,
        16,
        "#ffe0a0",
      );
      drawPixelText(
        ctx,
        '"Will you remember to pay the debt?"',
        CANVAS_W / 2,
        CANVAS_H - 90,
        16,
        "#ffe0a0",
      );
    } else if (phase === 3) {
      drawPixelText(
        ctx,
        "He drank the poison without hesitation,",
        CANVAS_W / 2,
        CANVAS_H - 120,
        15,
        "#ffffff",
      );
      drawPixelText(
        ctx,
        "as one drinks the last drop of courage.",
        CANVAS_W / 2,
        CANVAS_H - 92,
        15,
        "#ffffff",
      );
    } else if (phase >= 4) {
      const fadeIn = Math.min(1, (t - 8.5) * 0.7);
      ctx.globalAlpha = fadeIn;
      drawPixelText(
        ctx,
        "He died as he lived —",
        CANVAS_W / 2,
        CANVAS_H - 150,
        22,
        "#ffdd88",
      );
      drawPixelText(
        ctx,
        "questioning everything.",
        CANVAS_W / 2,
        CANVAS_H - 118,
        22,
        "#ffdd88",
      );
      ctx.globalAlpha = 1;
      if (phase >= 5) {
        drawPixelText(
          ctx,
          `FINAL SCORE: ${g.score}`,
          CANVAS_W / 2,
          CANVAS_H - 72,
          20,
          "#ffff00",
        );
        if (Math.floor(Date.now() / 700) % 2 === 0) {
          drawPixelText(
            ctx,
            "TAP / CLICK / SPACE FOR MENU",
            CANVAS_W / 2,
            CANVAS_H - 40,
            16,
            "#ffffff",
          );
        }
      }
    }
  }

  function drawWin(ctx: CanvasRenderingContext2D, score: number) {
    ctx.fillStyle = "#1a0a00";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = "#ffffff";
    const starPs = [
      [60, 40],
      [150, 80],
      [280, 30],
      [420, 60],
      [550, 25],
      [680, 70],
      [760, 40],
      [100, 120],
      [350, 110],
      [600, 130],
    ];
    for (const [sx, sy] of starPs) {
      ctx.fillRect(sx, sy, 2, 2);
    }
    drawPixelText(ctx, "YOU WIN!", CANVAS_W / 2, 120, 52, "#ffdd00");
    drawPixelText(
      ctx,
      "SOCRATES LIVES ON IN HISTORY",
      CANVAS_W / 2,
      178,
      18,
      "#ffffff",
    );
    ctx.save();
    ctx.scale(3, 3);
    drawSocratesBody(ctx, CANVAS_W / 6 - 10, 72, 1);
    ctx.restore();
    ctx.fillStyle = "rgba(0,0,0,0.7)";
    ctx.fillRect(200, 240, 400, 200);
    ctx.strokeStyle = "#ffd700";
    ctx.lineWidth = 3;
    ctx.strokeRect(200, 240, 400, 200);
    drawPixelText(
      ctx,
      `FINAL SCORE: ${score}`,
      CANVAS_W / 2,
      278,
      22,
      "#ffff00",
    );
    drawPixelText(
      ctx,
      '"The only true wisdom is in knowing',
      CANVAS_W / 2,
      320,
      13,
      "#ffe0a0",
    );
    drawPixelText(
      ctx,
      'you know nothing." — Socrates',
      CANVAS_W / 2,
      338,
      13,
      "#ffe0a0",
    );
    drawPixelText(
      ctx,
      "All 3 Levels Complete!",
      CANVAS_W / 2,
      368,
      16,
      "#aaffaa",
    );
    drawPixelText(
      ctx,
      "Thank you for playing!",
      CANVAS_W / 2,
      394,
      16,
      "#ffffff",
    );
    if (Math.floor(Date.now() / 600) % 2 === 0) {
      drawPixelText(
        ctx,
        "TAP / CLICK / SPACE FOR MENU",
        CANVAS_W / 2,
        480,
        18,
        "#ffffff",
      );
    }
    drawPixelText(
      ctx,
      "© 2026 Socrates Quest  |  Built with caffeine.ai",
      CANVAS_W / 2,
      570,
      11,
      "#666666",
    );
  }

  // ─── Game loop ────────────────────────────────────────────────────────────

  const gameLoop = useCallback(
    (timestamp: number) => {
      const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 0.05);
      lastTimeRef.current = timestamp;
      update(dt);
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) draw(ctx);
      }
      rafRef.current = requestAnimationFrame(gameLoop);
    },
    [update, draw],
  );

  // ─── Input ────────────────────────────────────────────────────────────────

  useEffect(() => {
    stateRef.current = {
      state: "MENU",
      level: 1,
      score: 0,
      lives: 3,
      scrollsCollected: 0,
      gameOverQuestionIdx: 0,
      usedQuestions: [],
      player: {
        x: 60,
        y: GROUND_Y - PLAYER_H,
        vx: 0,
        vy: 0,
        w: PLAYER_W,
        h: PLAYER_H,
        onGround: false,
        facing: 1,
        invincible: 0,
        dead: false,
      },
      enemies: [],
      scrollItems: [],
      flag: null,
      cameraX: 0,
      endingTimer: 0,
      endingPhase: 0,
      levelCompleteTimer: 0,
      winTimer: 0,
      deathTimer: 0,
      particles: [],
      stompParticles: [],
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const g = stateRef.current;
      if (!g) return;

      // Jump keys
      if (
        e.key === "ArrowUp" ||
        e.key === " " ||
        e.key === "w" ||
        e.key === "W"
      ) {
        e.preventDefault();
        if (g.state === "PLAYING") {
          jumpPressedRef.current = true;
        } else {
          actionPressedRef.current = true;
        }
      }

      // Space also triggers action on non-playing screens
      if (e.key === " ") {
        actionPressedRef.current = true;
      }

      if (e.key === "m" || e.key === "M") {
        if (g.state === "GAME_OVER") {
          g.state = "MENU";
        }
      }

      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
      }
    };

    const handleKeyUp = (_e: KeyboardEvent) => {
      // no-op — auto-run mode has no key-held state
    };

    const handleMouseDown = (e: MouseEvent) => {
      e.preventDefault();
      const g = stateRef.current;
      if (!g) return;
      if (g.state === "PLAYING") {
        jumpPressedRef.current = true;
      }
      actionPressedRef.current = true;
    };

    const handleTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      const g = stateRef.current;
      if (!g) return;
      if (g.state === "PLAYING") {
        jumpPressedRef.current = true;
      }
      actionPressedRef.current = true;
    };

    const canvas = canvasRef.current;

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    if (canvas) {
      canvas.addEventListener("mousedown", handleMouseDown);
      canvas.addEventListener("touchstart", handleTouchStart, {
        passive: false,
      });
    }

    lastTimeRef.current = performance.now();
    rafRef.current = requestAnimationFrame(gameLoop);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      if (canvas) {
        canvas.removeEventListener("mousedown", handleMouseDown);
        canvas.removeEventListener("touchstart", handleTouchStart);
      }
      cancelAnimationFrame(rafRef.current);
    };
  }, [gameLoop]);

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        background: "#000",
      }}
    >
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        tabIndex={0}
        style={{
          display: "block",
          imageRendering: "pixelated",
          cursor: "none",
          maxWidth: "100%",
          maxHeight: "100%",
          aspectRatio: `${CANVAS_W}/${CANVAS_H}`,
          touchAction: "none",
          userSelect: "none",
        }}
      />
    </div>
  );
}
