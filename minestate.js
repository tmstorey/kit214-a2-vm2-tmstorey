
import Rand, { PRNG } from 'rand-seed';
import { createNoise2D } from 'simplex-noise';
import { toRenderCoordinates, renderChunk, encodeChunk } from "./minecore/build/release.js";

const AIR = 0;
const STONE = 1;
const COBBLESTONE = 2;
const IRON = 3;
const DIAMOND = 4;
const DIRT = 5;
const GRASS = 6;
const WOOD = 7;
const LEAVES = 8;
const TABLE = 9;
const CHEST = 10;
const OBSIDIAN = 11;
const LAVA = 12;
const LAVA_FLOWING = 13;
const WATER = 14;
const WATER_FLOWING = 15;

const BLOCK_WIDTH = 120;
const BLOCK_HEIGHT = 156;

const STATIC = `${process.env.BASE_URL}static`;

const IMAGES = [
  null,
  `${STATIC}/stone.png`,
  `${STATIC}/cobblestone.png`,
  `${STATIC}/iron.png`,
  `${STATIC}/diamond.png`,
  `${STATIC}/dirt.png`,
  `${STATIC}/grass.png`,
  null,
  null,
  null,
  null,
  null,
  null,
  null,
  null,
  null
];

let DIRECTION = 0;

function generateChunk(roomId, chunkX, chunkY) {
  const rand = new Rand(roomId, PRNG.xoshiro128ss);
  const prng = () => {return rand.next();};
  const noise2D = createNoise2D(prng);
  let chunk = new Uint8Array(4096).fill(0);
  for (let i = 0; i < 16; i++) {
    for (let j = 0; j < 16; j++) {
      let x = ((chunkX * 16) + i) / 24;
      let y = ((chunkY * 16) + j) / 24;
      let ijIndex = (i * 16) + j;
      let height = Math.round((noise2D(x, y) + 2) * 3) + 2; // 6-11
      let values = [DIAMOND];
      for (let k = 1; k < 16; k++) {
        if (k < (3 * (height / 4))) {
          values.push(STONE);
        } else if (k < height) {
          values.push(DIRT);
        } else if (k == height && k >= 8) {
          values.push(GRASS);
        } else if (k > height && k <= 8) {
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
  let encoded = encodeChunk(chunk);
  return encoded;
}

function minestate(con, roomId, screen_width, screen_height) {
  /*
  let chunk = {
    x: 0,
    y: 0,
    chunk: new Uint16Array([0x0001, 0x1006, 0x1800])
  };
  */
  let chunk = generateChunk(roomId, 0, 0);
  let half_width = Math.round((screen_width - BLOCK_WIDTH) / 2);
  let half_height = Math.round((screen_height - BLOCK_HEIGHT) / 2);
  let centre = toRenderCoordinates(-8, -8, -8, half_width, half_height);
  let blocks = renderChunk(chunk, centre.x, centre.y, DIRECTION);
  DIRECTION = (DIRECTION + 1) % 4;
  let state = [];
  for (const block of blocks) {
    let box = {
      type: "box",
      x: block.x,
      y: block.y,
      width: BLOCK_WIDTH,
      height: BLOCK_HEIGHT,
      image: IMAGES[block.block],
    };
    state.push(box);
    // push character when x and y equal
  }
  return state;
}

export { minestate };
