
import { toRenderCoordinates, renderChunk } from "./minecore/build/release.js";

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

function minestate(con, roomId, screen_width, screen_height) {
  let chunk = new Uint16Array([0x0001, 0x1006, 0x1800]);
  let half_width = Math.round((screen_width - BLOCK_WIDTH) / 2);
  let half_height = Math.round((screen_height - BLOCK_HEIGHT) / 2);
  let centre = toRenderCoordinates(0, -8, -8, half_width, half_height);
  let blocks = renderChunk(chunk, centre.x, centre.y, DIRECTION);
  //DIRECTION = (DIRECTION + 1) % 4;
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
  }
  return state;
}

export { minestate };
