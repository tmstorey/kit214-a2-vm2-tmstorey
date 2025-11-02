
import Rand, { PRNG } from 'rand-seed';
import { createNoise2D } from 'simplex-noise';
import * as buff64 from 'buff64';
import dbconn from './dbconn.js';
import { loadingState } from './util.js';
import { encodeChunk, findLand, render, toRenderCoordinates } from "./minecore/build/release.js";

const AIR = 0;
const WOOD = 1;
const COBBLESTONE = 2;
const IRON = 3;
const DIAMOND = 4;
const STONE = 5;
const DIRT = 6;
const GRASS = 7;
const LEAVES = 8;
//const TABLE = 9;
const OBSIDIAN = 10;
const LAVA = 11;
//const LAVA_FLOWING = 12;
const WATER = 13;
//const WATER_FLOWING = 14;
const PLAYER = 15;

const BLOCK_WIDTH = 120;
const BLOCK_HEIGHT = 156;

const TICK_RATE = 250;

const STATIC = `${process.env.BASE_URL}static`;

const IMAGES = [
  `${STATIC}/wood.png`,
  `${STATIC}/cobblestone.png`,
  `${STATIC}/iron.png`,
  `${STATIC}/diamond.png`,
  `${STATIC}/stone.png`,
  `${STATIC}/dirt.png`,
  `${STATIC}/grass.png`,
  `${STATIC}/leaves.png`,
  `${STATIC}/table.png`,
  `${STATIC}/obsidian.png`,
];

const XPOS_YPOS = 0;
const YPOS_XNEG = 1;
const XNEG_YNEG = 2;
const YNEG_XPOS = 3;

const LIGHT_BG = "#f8f9fa";
const DARK_BG = "#1a1c18";

let con = dbconn("mineblock");

let tickPromises = new Map();
let tickResolves = new Map();

async function tick() {
  let rooms = await getRooms();
  for (const room of rooms) {
    let roomId = room.id;
    let tickResolve = tickResolves.get(roomId);
    if (tickResolve) {
      let roomState = JSON.parse(room.state);
      let chunks = [];
      let initialChunks = await getChunks(roomId, 10, 10);
      let playerRows = await getPlayers(roomId);
      let players = [];
      let index = 0;
      for (let row of playerRows) {
        let playerState = JSON.parse(row.state);
        if (row.active) {
          if (!(playerState.initialized)) {
            row = await initializePlayer(row, initialChunks[4]);
            playerState = JSON.parse(row.state);
          }
          let player = {
            x: playerState.x,
            y: playerState.y,
            z: playerState.z,
            id: index
          };
          players.push(player);
          let playerChunks = await getChunks(roomId, Math.floor(playerState.x / 16), Math.floor(playerState.y / 16));
          chunks = chunks.concat(playerChunks);
          index += 1;
        }
      }
      if (players.length == 0) {
        chunks = chunks.concat(initialChunks);
      }
      // run update function
      let direction = roomState.direction ? roomState.direction : 0;
      let state = render(chunks, players, 0, 0, direction);
      tickResolve({blocks: state, players: playerRows, direction: direction});
      tickPromises.delete(roomId);
      tickResolves.delete(roomId);
    }
  }
}

setInterval(tick, TICK_RATE);

async function nextTick(roomId) {
  let tickPromise = tickPromises.get(roomId);
  if (!tickPromise) {
    let promise = new Promise((resolve) => {
      tickResolves.set(roomId, resolve);
    });
    tickPromises.set(roomId, promise);
    tickPromise = promise;
  }
  return tickPromise;
}

async function getRooms(roomId = null) {
  let promise = new Promise((resolve, reject) => {
    let query = 'SELECT * FROM rooms';
    if (roomId) {
      query += ' WHERE id = ?';
      con.query(query, [roomId], (err, rows) => {
        if (err){
          reject({code: 500, error: "Internal server error", source: err});
        } else {
          resolve(rows);
        }
      });
    } else {
      con.query(query, (err, rows) => {
        if (err){
          reject({code: 500, error: "Internal server error", source: err});
        } else {
          resolve(rows);
        }
      });
    }
  });
  return await promise;
}

async function getPlayers(roomId) {
  let promise = new Promise((resolve, reject) => {
    let query = 'SELECT * FROM players WHERE room_id = ? ORDER BY id';
    con.query(query, [roomId], (err, rows) => {
      if (err){
        reject({code: 500, error: "Internal server error", source: err});
      } else {
        resolve(rows);
      }
    });
  });
  return await promise;
}

async function getChunks(roomId, x, y) {
  let lowX = x - 1;
  let highX = x + 1;
  let lowY = y - 1;
  let highY = y + 1;
  let promise = new Promise((resolve, reject) => {
    let query = 'SELECT * FROM chunks WHERE room_id = ? AND x >= ? AND x <= ? AND y >= ? AND y <= ?';
    con.query(query, [roomId, lowX, highX, lowY, highY], (err, rows) => {
      if (err){
        reject({code: 500, error: "Internal server error", source: err});
      } else {
        let chunks = [];
        for (let i = -1; i <= 1; i++) {
          for (let j = -1; j <= 1; j++) {
            let chunk = null;
            let chunkX = x + i;
            let chunkY = y + j;
            for (const row of rows) {
              if (row.x == chunkX && row.y == chunkY) {
                row.chunk = buff64.base64ToTypedArray(row.chunk, "uint16");
                chunk = row;
              }
            }
            if (!chunk) {
              chunk = generateChunk(roomId, chunkX, chunkY);
              let query = 'INSERT INTO chunks (room_id, x, y, chunk) VALUES (?, ?, ?, ?)';
              let b64 = buff64.typedArrayToBase64(chunk.chunk);
              con.query(query, [roomId, chunkX, chunkY, b64.data], (err, rows)=>{
                //console.log(err, rows);
              });
            }
            chunks.push(chunk);
          }
        }
        resolve(chunks);
      }
    });
  });
  return await promise;
}

async function updateChunk(roomId, encodedChunk) {
  let x = encodedChunk.x;
  let y = encodedChunk.y;
  let b64 = buff64.typedArrayToBase64(encodedChunk.chunk);
  let query = 'UPDATE chunks SET chunk = ? WHERE room_id = ? AND x = ? AND y = ?';
  let promise = new Promise((resolve, reject) => {
    con.query(query, [b64.data, roomId, x, y], (err, result)=>{
      if (err){
        reject({code: 500, error: "Internal server error", source: err});
      } else {
        resolve(result);
      }
    });
  });
  return await promise;
}

async function initializePlayer(row, chunk) {
  let promise = new Promise((resolve, reject) => {
    let rand = new Rand(`${row.room_id}-${row.player_name}`, PRNG.xoshiro128ss);
    let randInt = (n)=>Math.ceil(rand.next()*(n-1));
    let state = JSON.parse(row.state);

    state["hairstyle"] = randInt(2);
    state["skin"] = randInt(4);
    state["colour"] = randInt(6);
    state["direction"] = 0;
    state["crouch"] = false;
    state["inventory"] = [];
    state["cursor"] = 2;
    state["initialized"] = true;

    let land = findLand(chunk);
    state["x"] = land.x + (chunk.x * 16);
    state["y"] = land.y + (chunk.y * 16);
    state["z"] = land.z;

    let query = 'UPDATE players SET state = ? WHERE (room_id = ?) AND (id = ?)';
    con.query(query, [JSON.stringify(state), row.room_id, row.id], (err, result) => {
      if (err){
        reject({code: 500, error: "Internal server error", source: err});
      } else {
        let query = 'SELECT * FROM players WHERE (room_id = ?) AND (id = ?)';
        con.query(query, [row.room_id, row.id], (err, rows) => {
          if (err){
            reject({code: 500, error: "Internal server error", source: err});
          } else {
            resolve(rows[0]);
          }
        });
      }
    });
  });
  return await promise;
}


function renderBlock(block, xOffset, yOffset) {
  let box = {
    type: "box",
    x: block.x + xOffset,
    y: block.y + yOffset,
    width: BLOCK_WIDTH,
    height: BLOCK_HEIGHT,
  };
  let blocks = [];
  if (block.block < 11) {
    blocks.push({
      image: IMAGES[block.block - 1],
      ...box,
    });
  } else if (block.block == LAVA) {
    blocks = blocks.concat([
      {image: `${STATIC}/lava/a.png`, ...box},
      {image: `${STATIC}/lava/b-6.png`, ...box},
      {image: `${STATIC}/lava/c-6.png`, ...box},
    ]);
  } else if (block.block == WATER) {
    if (block.variant & 0b100) blocks.push({image: `${STATIC}/water/a.png`, ...box});
    if (block.variant & 0b010) blocks.push({image: `${STATIC}/water/b-6.png`, ...box});
    if (block.variant & 0b001) blocks.push({image: `${STATIC}/water/c-6.png`, ...box});
  }
  return blocks;
}

function renderPlayer(block, player, xOffset, yOffset, roomDirection) {
  const HALF_B = 36;
  const HALF_C = 24;
  const directions = ["se", "sw", "nw", "ne"];
  const colours = ["brown", "cyan", "green", "orange", "pink", "purple"];

  let box = {
    type: "box",
    x: block.x + xOffset + HALF_C,
    y: block.y + yOffset - HALF_C,
    width: BLOCK_WIDTH / 2,
    height: BLOCK_HEIGHT,
  };
  let blocks = [];

  let state = JSON.parse(player.state);

  let skin = state.skin;
  let directionIndex = (state.direction + roomDirection) % 4
  let direction = directions[directionIndex];
  let hairstyle = state.hairstyle;
  let colour = colours[state.colour];
  let dimension = (directionIndex % 2) ? "b" : "c";
  let crouch = state.crouch;

  if (crouch) {
    if (direction == "sw") {
      box.y += HALF_B / 4 - 2;
      box.x -= HALF_B / 2 - 2;
    } else if (direction == "nw") {
      box.y -= HALF_C / 2 - 2;
      box.x -= HALF_C / 2 - 2;
    } else if (direction == "ne") {
      box.y -= HALF_B / 4 - 2;
      box.x += HALF_B / 2 - 2;
    } else { // se
      box.y += HALF_C / 2 - 2;
      box.x += HALF_C / 2 - 2;
    }
  }

  blocks.push({image: `${STATIC}/player/body/${skin}-${dimension}.png`, ...box});
  blocks.push({image: `${STATIC}/player/dress/${colour}-${dimension}.png`, ...box});
  blocks.push({image: `${STATIC}/player/arm/${skin}-${dimension}.png`, ...box});

  if (crouch) {
    box.y += 6;
    if (direction == "sw") {
      box.y += 3;
      box.x -= 6;
    } else if (direction == "nw") {
      box.y -= 4;
      box.x -= 4;
    } else if (direction == "ne") {
      box.y -= 3;
      box.x += 6;
    } else { // se
      box.y += 4;
      box.x += 4;
    }
  }

  blocks.push({image: `${STATIC}/player/head/${skin}.png`, ...box});
  blocks.push({image: `${STATIC}/player/hair/${colour}-${hairstyle}-${direction}.png`, ...box});
  if (direction[0] == "s") {
    blocks.push({image: `${STATIC}/player/eyes/${dimension}.png`, ...box});
  }

  return blocks;
}

function noise(room, block) {
  const rand = new Rand(`${room}${block}`, PRNG.xoshiro128ss);
  const prng = ()=>{return rand.next();};
  const noise2D = createNoise2D(prng);
  return noise2D;
}

function generateChunk(roomId, chunkX, chunkY) {
  const noise2D = noise(roomId, '');
  let chunk = new Uint8Array(4096).fill(0);
  for (let i = 0; i < 16; i++) {
    for (let j = 0; j < 16; j++) {
      let x = ((chunkX * 16) + i) / 24;
      let y = ((chunkY * 16) + j) / 24;
      let ijIndex = (i * 16) + j;
      let height = Math.round((noise2D(x, y) + 2) * 4); // 4-12
      let values = [OBSIDIAN];
      for (let k = 1; k < 16; k++) {
        if (k < (3 * (height / 4))) {
          values.push(STONE);
        } else if (k < height) {
          values.push(DIRT);
        } else if (k == height && k >= 8) {
          values.push(GRASS);
        } else if (k >= height && k < 8) {
          values.push(WATER);
        } else {
          values.push(AIR);
        }
      }
      for (let k = 0; k < 16; k++) {
        let index = (k * 256) + ijIndex;
        chunk[index] = values[k];
      }
    }
  }
  let encoded = encodeChunk(chunk, chunkX, chunkY);
  return encoded;
}

async function minestate(roomId, screen_width, screen_height, dark = false) {
  let half_width = Math.round(screen_width / 2);
  let half_height = Math.round(screen_height / 2);
  let wider = half_width > half_height;
  let data = await nextTick(roomId);
  if (!data || (screen_width == 800 && screen_height == 600)) {
    return loadingState();
  }
  let state = [];
  let screens = [];
  let activePlayers = [];
  for (const player of data.players) {
    if (!player.active) continue;
    activePlayers.push(player);
    let state = JSON.parse(player.state);
    let x;
    let y;
    if (data.direction == YPOS_XNEG) {
      x = state.y;
      y = 16 - state.x;
    } else if (data.direction == XNEG_YNEG) {
      x = 16 - state.x;
      y = 16 - state.y;
    } else if (data.direction == YNEG_XPOS) {
      x = 16 - state.y;
      y = state.x;
    } else {  // XPOS_YPOS
      x = state.x;
      y = state.y;
    }
    screens.push({x: x, y: y, z: state.z});
  }
  if (screens.length == 0) {
    screens.push({x: 180, y: 180, z: 9});
  }
  let screenIndex = 0;
  for (const screen of screens) {
    if (screenIndex >= 2) continue;
    let lowX = 0;
    let highX = screen_width;
    let lowY = 0;
    let highY = screen_height;
    let centerX = half_width;
    let centerY = half_height;
    if (screens.length >= 2) {
      if (wider) {
        lowX = screenIndex * (half_width + BLOCK_WIDTH / 2);
        highX = lowX + half_width - BLOCK_WIDTH / 2;
        centerX = (half_width / 2) + (half_width * screenIndex);
      } else {
        lowY = screenIndex * (half_height + (BLOCK_HEIGHT * 2) / 3);
        highY = lowY + half_height - BLOCK_HEIGHT / 2;
        centerY = (half_height / 2) + (half_height * screenIndex);
      }
    }
    let renderCentre = toRenderCoordinates(screen.z, screen.x, screen.y, 0, 0);
    let xOffset = (centerX - renderCentre.x) - BLOCK_WIDTH / 2;
    let yOffset = (centerY - renderCentre.y) - BLOCK_HEIGHT / 2;
    let cursors = [];
    for (const block of data.blocks) {
      let boxes;
      if (block.block == PLAYER) {
        let player = activePlayers[block.variant];
        boxes = renderPlayer(block, player, xOffset, yOffset, data.direction);
        cursors.push({block: block, player: player});
      } else {
        boxes = renderBlock(block, xOffset, yOffset);
      }
      for (const box of boxes) {
        if (
          (box.x + BLOCK_WIDTH) > lowX
          && box.x < highX
          && (box.y + BLOCK_HEIGHT) > lowY
          && box.y < highY
        ) state.push(box);
      }
    }
    for (const cursor of cursors) {
      let playerState = JSON.parse(cursor.player.state);
      let x = cursor.block.x;
      let y = cursor.block.y;
      if (playerState.cursor == 0) {
        y -= 144;
      } else if (playerState.cursor == 5) {
        y += 72; 
      } else {
        y -= 144;
        let direction = ((playerState.direction + data.direction) + 4) % 4;
        if (direction == 0) { //se
          x += 48;
          y += 48;
        } else if (direction == 1) { //sw
          x -= 72;
          y += 36;
        } else if (direction == 2) { //nw
          x -= 48;
          y -= 48;
        } else { //ne
          x += 72;
          y -= 36;
        }
        for (let i = 1; i < playerState.cursor; i++) {
          y += 72;
        }
      }
      let box = {
        type: "box",
        x: x + xOffset,
        y: y + yOffset,
        width: BLOCK_WIDTH,
        height: BLOCK_HEIGHT,
        image: `${STATIC}/cursor.png`
      };
      const colours = ["#452100", "#00b5a0", "#012501", "#d0481b", "#d41c5e", "#5a0a9c", ];
      let text = {
        type: "text",
        x: cursor.block.x + xOffset - 6,
        y: cursor.block.y + yOffset - 48,
        width: BLOCK_WIDTH,
        height: 20,
        textColor: colours[playerState.colour],
        fontSize: 16,
        textAlign: "center",
        text: cursor.player.player_name,
      };
      state.push(text);
      state.push(box);
    }
    screenIndex += 1;
  }
  if (screens.length >= 2) {
    let box = {
      type: "box",
      x: wider ? half_width - (BLOCK_WIDTH / 2) : 0,
      y: wider ?  0 : half_height - ((BLOCK_HEIGHT * 1) / 3),
      width: wider ? BLOCK_WIDTH : screen_width,
      height: wider ? screen_height : (BLOCK_HEIGHT * 2) / 3,
      color: dark ? DARK_BG : LIGHT_BG,
    };
    state.push(box);
  }
  return state;
}

export {
  minestate, nextTick, getRooms, TICK_RATE,
  XPOS_YPOS, YPOS_XNEG, XNEG_YNEG, YNEG_XPOS
};
