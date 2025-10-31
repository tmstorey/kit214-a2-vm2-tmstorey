
const AIR: u8 = 0;
const WOOD: u8 = 1;
const COBBLESTONE: u8 = 2;
const IRON: u8 = 3;
const DIAMOND: u8 = 4;
const STONE: u8 = 5;
const DIRT: u8 = 6;
const GRASS: u8 = 7;
const LEAVES: u8 = 8;
const TABLE: u8 = 9;
const OBSIDIAN: u8 = 10;
const LAVA: u8 = 11;
const LAVA_FLOWING: u8 = 12;
const WATER: u8 = 13;
const WATER_FLOWING: u8 = 14;
const PLAYER: u8 = 15;

const XPOS_YPOS = 0;
const YPOS_XNEG = 1;
const XNEG_YNEG = 2;
const YNEG_XPOS = 3;

const EMPTY_CHUNK = new Uint8Array(4096).fill(0);

class Vec2 {
  x: i32 = 0;
  y: i32 = 0;
}

class Vec3 {
  x: i32 = 0;
  y: i32 = 0;
  z: i32 = 0;
}

class Player {
  x: i32 = 0;
  y: i32 = 0;
  z: i32 = 0;
  id: u8 = 0;
}

class RenderBlock {
  x: i32 = 0;
  y: i32 = 0;
  block: u8 = 0;
  variant: u8 = 0;
}

class EncodedChunk {
  x: i32 = 0;
  y: i32 = 0;
  chunk: Uint16Array = new Uint16Array(1).fill(0);
}

export function toRenderCoordinates(a: i32, b: i32, c: i32, x: i32, y: i32): Vec2 {
  /*
  Trimetric projection function
  Uses ABC coordinate system to avoid unneccessary confusion
  A is Altitude, B is Breadth, C is Couldn't think of a C word
           a
           |
           |
        _.-'\
    _.-'     \
  b           c
  a lines of blocks are 72 pixels in height
  b lines are 72 pixels in witdh and 36 in height
  c lines are 48 in both width and height  
  x =   0a - 72b + 48c
  y = -72a + 36b + 48c
  */
  let coordinates = new Vec2;
  coordinates.x = x - (72 * b) + (48 * c);
  coordinates.y = y - (72 * a) + (36 * b) + (48 * c);
  return coordinates;

}

function decodeBlock(block: u16): Uint8Array {
  let array = new Uint8Array(4);
  array[0] = (block >> 12) as u8;
  array[1] = ((block >> 8) & 0xf) as u8;
  array[2] = ((block >> 4) & 0xf) as u8;
  array[3] = (block & 0xf) as u8;
  return array;
}

function encodeBlock(array: Uint8Array): u16 {
  let block: u16 = 0;
  block |= ((array[0] & 0xf) as u16) << 12;
  block |= ((array[1] & 0xf) as u16) << 8;
  block |= ((array[2] & 0xf) as u16) << 4;
  block |= (array[3] & 0xf) as u16;
  return block;
}

function decodeChunk(eChunk: EncodedChunk): Uint8Array {
  let chunk = eChunk.chunk;
  let block = decodeBlock(chunk[0]);
  let blockType = block[3];
  let start = 0;
  let decoded = new Uint8Array(4096);
  for (let i: i32 = 1; i < chunk.length; i++) {
    let block = decodeBlock(chunk[i]);
    let z = block[0] as i32;
    let x = block[1] as i32;
    let y = block[2] as i32;
    let end = ((z * 256) + (x * 16) + y);
    for (let j: i32 = start; j < end; j++) {
      decoded[j] = blockType;
    }
    start = end;
    blockType = block[3];
  }
  for (let j: i32 = start; j < 4096; j++) {
    decoded[j] = blockType;
  }
  return decoded;
}

export function encodeChunk(chunk: Uint8Array, x: i32, y: i32): EncodedChunk {
  let blockArray = new Uint8Array(4).fill(0);
  blockArray[3] = chunk[0];
  let block = encodeBlock(blockArray);
  let chunkArray = new Array<u16>(1).fill(block);
  for (let i: i32 = 1; i < chunk.length; i++) {
    if (chunk[i] == blockArray[3]) continue;
    blockArray[0] = (i / 256) % 16;
    blockArray[1] = (i / 16) % 16;
    blockArray[2] = i % 16;
    blockArray[3] = chunk[i];
    block = encodeBlock(blockArray);
    chunkArray.push(block);
  }
  let encodedChunkArray = new Uint16Array(chunkArray.length);
  encodedChunkArray.set(chunkArray);
  let encoded = new EncodedChunk();
  encoded.chunk = encodedChunkArray;
  encoded.x = x;
  encoded.y = y;
  return encoded;
}

function directionalise(chunk: Uint8Array, direction: u8): Uint8Array {
  if (direction == XPOS_YPOS) return chunk;

  let directional: Uint8Array = new Uint8Array(4096);
  let index = 0;
  for (let z: i32 = 0; z < 16; z++) {
    for (let x: i32 = 0; x < 16; x++) {
      for (let y: i32 = 0; y < 16; y++) {
        let newIndex: i32;
        if (direction == YPOS_XNEG) {
          newIndex = (z * 256) + (y * 16) + (15 - x);
        } else if (direction == XNEG_YNEG) {
          newIndex = (z * 256) + ((15 - x) * 16) + (15 - y);
        } else if (direction == YNEG_XPOS) {
          newIndex = (z * 256) + ((15 - y) * 16) + x;
        } else { // go with XPOS_YPOS
          newIndex = index;
        }
        directional[newIndex] = chunk[index];
        index += 1;
      }
    }
  }
  return directional;
}

function visibility(chunk: Uint8Array, bChunk: Uint8Array, cChunk: Uint8Array): Uint8Array {
  const LENGTH = 17;
  const SQUARE_LENGTH = LENGTH * LENGTH;
  const ARRAY_LENGTH = SQUARE_LENGTH * 3;
  let solid: Uint32Array = new Uint32Array(ARRAY_LENGTH).fill(0);
  let translucent: Uint32Array = new Uint32Array(ARRAY_LENGTH).fill(0);

  // Populate bitmaps
  for (let a: i32 = 0; a < LENGTH; a++) {
    let aOffset = (a << 4) + a; // multiply by 17
    for (let b: i32 = 0; b < LENGTH; b++) {
      let bOffset = (b << 4) + b;
      let cIndex = aOffset + b + (SQUARE_LENGTH * 2);  // calculate early
      for (let c: i32 = 0; c < LENGTH; c++) {
        let chunkIndex = ((a % 16) * 256) + ((b % 16) * 16) + (c % 16);
        let aIndex = bOffset + c;
        let bIndex = aOffset + c + SQUARE_LENGTH;
        let block: u8;
        if (a == 16) {
          block = 0;
        } else if (b == 16 && c == 16) {
          block = 0;
        } else if (b == 16) {
          block = bChunk[chunkIndex];
        } else if (c == 16) {
          block = cChunk[chunkIndex];
        } else {
          block = chunk[chunkIndex];
        }
        if (block >= 12) { // translucent blocks
          translucent[aIndex] |= 1 << a;
          translucent[bIndex] |= 1 << b;
          translucent[cIndex] |= 1 << c;
        } else if (block != 0) { // solid blocks
          solid[aIndex] |= 1 << a;
          solid[bIndex] |= 1 << b;
          solid[cIndex] |= 1 << c;
        }
      }
    }
  }

  // Cull bitmaps
  for (let dir: i32 = 0; dir < 3; dir++) {
    let offset = (dir * SQUARE_LENGTH);
    for (let i: i32 = 0; i < 16; i++) {
      let iOffset = (i << 4) + i;
      for (let j: i32 = 0; j < 16; j++) {
        let index = offset + iOffset + j;
        let air = ~(solid[index] | translucent[index]);
        solid[index] = solid[index] & ~(solid[index] >> 1);
        translucent[index] = translucent[index] & (air >> 1);
      }
    }
  }

  // Cull chunk
  let index = 0;
  for (let a: i32 = 0; a < 16; a++) {
    let aOffset = (a << 4) + a;
    for (let b: i32 = 0; b < 16; b++) {
      let bOffset = (b << 4) + b ;
      let cIndex = aOffset + b + (SQUARE_LENGTH * 2);  // calculate early
      for (let c: i32 = 0; c < 16; c++) {
        let aIndex = bOffset + c;
        let bIndex = aOffset + c + SQUARE_LENGTH;
        let aS = (solid[aIndex] >> a) & 1;
        let bS = (solid[bIndex] >> b) & 1;
        let cS = (solid[cIndex] >> c) & 1;
        let isSolid = aS | bS | cS;
        let aT = (translucent[aIndex] >> a) & 1;
        let bT = (translucent[bIndex] >> b) & 1;
        let cT = (translucent[cIndex] >> c) & 1;
        let isTranslucent = aT | bT | cT;
        let rendered = isSolid | isTranslucent;
        if (!rendered) {  // block is air or hidden on all sides
          chunk[index] = AIR;
        } else if (isTranslucent && chunk[index] == WATER) { // set water variant
          chunk[index] = chunk[index] | (aT << 6) | (bT << 5) | (cT << 4);
        }
        index += 1;
      }
    }
  }
  return chunk;
}

function renderChunk(chunk: Uint8Array, players: Array<Player>, x: i32, y: i32): Array<RenderBlock> {
  let rendered: Array<RenderBlock> = new Array<RenderBlock>(0);
  let index: i32 = 0;
  for (let a: i32 = 0; a < 16; a++) {
    for (let b: i32 = 0; b < 16; b++) {
      for (let c: i32 = 0; c < 16; c++) {
        let coordinates = toRenderCoordinates(a, b, c, x, y);
        if (chunk[index]) {
          let block = new RenderBlock();
          block.x = coordinates.x;
          block.y = coordinates.y;
          block.block = chunk[index] & 0xf;
          block.variant = chunk[index] >> 4;
          rendered.push(block);
        }
        for (let p = 0; p < players.length; p++) {
          if (players[p].x == b && players[p].y == c && players[p].z == a) {
            let player = new RenderBlock();
            player.x = coordinates.x;
            player.y = coordinates.y;
            player.block = PLAYER;
            player.variant = players[p].id;
            rendered.push(player);
          }
        }
        index += 1;
      }
    }
  }
  return rendered;
}

function chunkId(x: i32, y: i32): u64 {
  let x64 = x as u64;
  let y64 = y as u64;
  let id = ((x64 & 0xffffffff) << 32) | (y64 & 0xffffffff);
  return id;
}

export function render(chunks: Array<EncodedChunk>, players: Array<Player>, x: i32, y: i32, direction: u8): Array<RenderBlock> {
  if (direction == YPOS_XNEG) {
    chunks = chunks.sort((a,b)=>(a.y-b.y)+(b.x-a.x));
  } else if (direction == XNEG_YNEG) {
    chunks = chunks.sort((a,b)=>(b.x-a.x)+(b.y-a.y));
  } else if (direction == YNEG_XPOS) {
    chunks = chunks.sort((a,b)=>(b.y-a.y)+(a.x-b.x));
  } else {  // XPOS_YPOS
    chunks = chunks.sort((a,b)=>(a.x-b.x)+(a.y-b.y));
  }

  let chunkMap = new Map<u64, Uint8Array>();
  for (let i: i32 = 0; i < chunks.length; i++) {
    let id = chunkId(chunks[i].x, chunks[i].y);
    let chunk = decodeChunk(chunks[i]);
    chunk = directionalise(chunk, direction);
    chunkMap.set(id, chunk);
  }

  let blocks = new Array<RenderBlock>(0);

  for (let i: i32 = 0; i < chunks.length; i++) {
    let cx = chunks[i].x;
    let cy = chunks[i].y;
    let id = chunkId(chunks[i].x, chunks[i].y);

    let b: i32;
    let c: i32;
    let bId: u64;
    let cId: u64;
    if (direction == YPOS_XNEG) {
      b = cy * 16;
      c = cx * -16;
      bId = chunkId(cx, cy + 1);
      cId = chunkId(cx - 1, cy);
    } else if (direction == XNEG_YNEG) {
      b = cx * -16;
      c = cy * -16;
      bId = chunkId(cx - 1, cy);
      cId = chunkId(cx, cy - 1);
    } else if (direction == YNEG_XPOS) {
      b = cy * -16;
      c = cx * 16;
      bId = chunkId(cx, cy - 1);
      cId = chunkId(cx + 1, cy);
    } else {  // XPOS_YPOS
      b = cx * 16;
      c = cy * 16;
      bId = chunkId(cx + 1, cy);
      cId = chunkId(cx, cy + 1);
    }
    let bChunk = chunkMap.has(bId)? chunkMap.get(bId) : EMPTY_CHUNK;
    let cChunk = chunkMap.has(cId)? chunkMap.get(cId) : EMPTY_CHUNK;
    let coordinates = toRenderCoordinates(0, b, c, x, y);

    let chunkPlayers = new Array<Player>();
    for (let p = 0; p < players.length; p++) {
      if (
        (players[p].x / 16) == chunks[i].x &&
        (players[p].y / 16) == chunks[i].y
      ) {
        let player = new Player();
        player.x = players[p].x % 16;
        player.y = players[p].y % 16;
        player.z = players[p].z;
        player.id = players[p].id;
        chunkPlayers.push(player);
      }
    }

    let chunk = visibility(chunkMap.get(id), bChunk, cChunk);
    blocks = blocks.concat(renderChunk(chunk, chunkPlayers, coordinates.x, coordinates.y));
  }

  return blocks;
}

export function findLand(eChunk: EncodedChunk): Vec3 {
  let land = new Vec3();
  land.z = 8;
  let chunk = decodeChunk(eChunk);
  for (let x: i32 = 0; x < 16; x++) {
    for (let y: i32 = 0; y < 16; y++) {
      for (let z: i32 = 15; z >= 9; z--) {
        let chunkIndex = ((z % 16) * 256) + ((x % 16) * 16) + (y % 16);
        let block = chunk[chunkIndex];
        if (block == LEAVES || block == WOOD) break;
        if (block != AIR && block < LAVA) {
          land.x = x;
          land.y = y;
          land.z = z + 1;
          return land;
        }
      }
    }
  }
  return land;  // no land in the chunk, oh well
}
