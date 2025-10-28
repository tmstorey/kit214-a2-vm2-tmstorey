
class ScreenCoordinate {
  x: i32 = 0;
  y: i32 = 0;
}

class Block {
  x: i32 = 0;
  y: i32 = 0;
  block: u8 = 0;
}

export function toScreenCoordinates(a: i32, b: i32, c: i32, baseX: i32, baseY: i32): ScreenCoordinate {
  /*
  Trimetric projection function
  Uses ABC coordinate system to avoid unneccessary confusion
  A is Altitude, B is Breadth, C is Couldn't think of a C word
  c  a       b
   \ |   _.-'
    \|.-'
     '
  a lines of blocks are 72 pixels in height
  b lines are 72 pixels in witdh and 36 in height
  c lines are 48 in both width and height  
  x =   0a + 72b - 48c
  y = -72a - 36b - 48c
  */
  let coordinates = new ScreenCoordinate;
  coordinates.x = baseX + (72 * b) - (48 * c);
  coordinates.y = baseY - (72 * a) - (36 * b) - (48 * c);
  return coordinates;

}

export function decodeBlock(block: u16): Uint16Array {
  let array = new Uint16Array(4);
  array[0] = (block >> 12) as u16;
  array[1] = ((block >> 8) & 0xf) as u16;
  array[2] = ((block >> 4) & 0xf) as u16;
  array[3] = (block & 0xf) as u16;
  return array;
}

function decodeChunk(chunk: Uint16Array): Uint8Array {
  let block = decodeBlock(chunk[0]);
  let blockType = block[3] as u8;
  let start = 0;
  let decoded = new Uint8Array(4096);
  for (let i: i32 = 1; i < chunk.length; i++) {
    let block = decodeBlock(chunk[i]);
    let z = block[0];
    let x = block[1];
    let y = block[2];
    let end = ((z * 256) + (x * 16) + y) as i32;
    for (let j: i32 = start; j < end; j++) {
      decoded[j] = blockType;
    }
    start = end;
    blockType = block[3] as u8;
  }
  for (let j: i32 = start; j < 4096; j++) {
    decoded[j] = blockType;
  }
  return decoded;
}

export function renderChunk(chunk: Uint16Array, baseX: i32, baseY: i32): Array<Block> {
  let blocks = decodeChunk(chunk);
  let rendered: Array<Block> = new Array<Block>(0);
  for (let a: i32 = 0; a < 16; a++) {
    for (let b: i32 = 15; b >= 0; b--) {
      for (let c: i32 = 15; c >= 0; c--) {
        let index = ((a * 256) + (b * 16) + c);
        let coordinates = toScreenCoordinates(a, b, c, baseX, baseY);
        let block = new Block();
        block.x = coordinates.x;
        block.y = coordinates.y;
        block.block = blocks[index];
        rendered.push(block);
      }
    }
  }
  return rendered;
}
