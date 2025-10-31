
import Rand, { PRNG } from 'rand-seed';
import { createNoise2D } from 'simplex-noise';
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
const TABLE = 9;
const OBSIDIAN = 10;
const LAVA = 11;
const LAVA_FLOWING = 12;
const WATER = 13;
const WATER_FLOWING = 14;
const PLAYER = 15;

const BLOCK_WIDTH = 120;
const BLOCK_HEIGHT = 156;

const TICK_RATE = 1000;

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

let DIRECTION = 0;

let con = dbconn("mineblock");

let tickPromises = new Map();
let tickResolves = new Map();

async function tick() {
  let rooms = await getRooms();
  for (const room of rooms) {
    let roomId = room.id;
    let tickResolve = tickResolves.get(roomId);
    if (tickResolve) {
      let chunks = [
        generateChunk(roomId, 0, 0),
        generateChunk(roomId, 1, 0),
        generateChunk(roomId, 1, 1),
        generateChunk(roomId, 0, 1),
        generateChunk(roomId, -1, 0),
        generateChunk(roomId, 0, -1),
        generateChunk(roomId, -1, 1),
        generateChunk(roomId, 1, -1),
        generateChunk(roomId, -1, -1),
      ];
      let playerRows = await getPlayers(roomId);
      let players = [];
      let index = 0;
      for (let row of playerRows) {
        let state = JSON.parse(row.state);
        if (!(state.initialized)) {
          row = await initializePlayer(row, chunks[0]);
          state = JSON.parse(row.state);
        }
        if (row.active) {
          let player = {
            x: state.x,
            y: state.y,
            z: state.z,
            id: index
          };
          players.push(player);
          index += 1;
        }
      }
      // run update function
      //DIRECTION = (DIRECTION + 1) % 4;
      let state = render(chunks, players, 0, 0, DIRECTION);
      tickResolve({blocks: state, players: playerRows});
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

async function getRooms() {
  let promise = new Promise((resolve, reject) => {
    let query = 'SELECT * FROM rooms';
    con.query(query, (err, rows) => {
      if (err){
        reject({code: 500, error: "Internal server error", source: err});
      } else {
        resolve(rows);
      }
    });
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
    state["initialized"] = true;

    let land = findLand(chunk);
    state["x"] = land.x;
    state["y"] = land.y;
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

function renderPlayer(block, player, xOffset, yOffset) {
  const HALF_B = 36;
  const HALF_C = 24;
  const directions = ["sw", "nw", "ne", "se"];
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
  let direction = directions[state.direction];
  let hairstyle = state.hairstyle;
  let colour = colours[state.colour];
  let dimension = (state.direction % 2) ? "b" : "c";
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

async function minestate(roomId, screen_width, screen_height) {
  let half_width = Math.round((screen_width - BLOCK_WIDTH) / 2);
  let half_height = Math.round((screen_height - BLOCK_HEIGHT) / 2);
  let centre = toRenderCoordinates(0, 7, 9, half_width, half_height);
  let data = await nextTick(roomId);
  if (!data) {
    return loadingState();
  }
  let state = [];
  for (const block of data.blocks) {
    let boxes;
    if (block.block == PLAYER) {
      let player = data.players[block.variant];
      boxes = renderPlayer(block, player, centre.x, centre.y);
    } else {
      boxes = renderBlock(block, centre.x, centre.y);
    }
    state = state.concat(boxes)
  }
  return state;
}

export { minestate, TICK_RATE };
