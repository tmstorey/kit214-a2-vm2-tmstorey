
import dbconn from './dbconn.js';
import {
  getRooms, getChunks, nextTick, updateChunk,
  AIR, WOOD, COBBLESTONE, IRON, DIAMOND, STONE,
  DIRT, GRASS, LEAVES, OBSIDIAN, LAVA, WATER 
} from './minestate.js';
import { decodeChunk, encodeChunk } from "./minecore/build/release.js";

let con = dbconn("mineblock");

const DOWN = 0;
const LEFT = 1;
const UP = 2;
const RIGHT = 3;


async function getInput(roomId, playerName) {
  let data = await nextTick(roomId);
  let player = null;
  for (const row of data.players) {
    if (playerName == row.player_name) {
      player = row;
      break;
    }
  }
  let playerState = JSON.parse(player.state);
  let crouchMode = playerState.crouch ? "Fast" : "Precise";
  let input = [
    {
      "text": "Up",
      "iconUrl": "",
      "key": "w",
    },
    {
      "text": "Left",
      "iconUrl": "",
      "key": "a",
    },
    {
      "text": "Down",
      "iconUrl": "",
      "key": "s",
    },
    {
      "text": "Right",
      "iconUrl": "",
      "key": "d",
    },
    {
      "text": "Move cursor up",
      "iconUrl": "",
      "key": "`",
    },
    {
      "text": "Move cursor down",
      "iconUrl": "",
      "key": "Tab",
    },
    {
      "text": "Mine",
      "iconUrl": "",
      "key": " ",
    },
    {
      "text": "Dirt",
      "iconUrl": "",
      "key": "1",
    }
  ];
  
  if (playerState.level >= 2) {
    input.push({
      "text": "Wood",
      "iconUrl": "",
      "key": "2",
    });
  }

  if (playerState.level >= 3) {
    input.push({
      "text": "Cobblestone",
      "iconUrl": "",
      "key": "3",
    });
  }

  if (playerState.level >= 4) {
    input = input.concat([
      {
        "text": "Obsidian",
        "iconUrl": "",
        "key": "4",
      },
      {
        "text": "Leaves",
        "iconUrl": "",
        "key": "5",
      },
      {
        "text": "Lava",
        "iconUrl": "",
        "key": "6",
      },
      {
        "text": "Water",
        "iconUrl": "",
        "key": "7",
      }
    ]);
  }
  
  input = input.concat([
    {
      "text": `${crouchMode} mode`,
      "iconUrl": "",
      "key": "Shift",
    },
    {
      "text": "Rotate screen",
      "iconUrl": "",
      "key": "r",
    },
    {
      "text": "Change hairstyle",
      "iconUrl": ""
    },
    {
      "text": "Change colour",
      "iconUrl": ""
    },
    {
      "text": "Change skin tone",
      "iconUrl": ""
    },
  ]);
  return input;
}

async function receiveInput(roomId, playerName, input) {
  let data = await nextTick(roomId);
  let player = {};
  for (const row of data.players) {
    if (playerName == row.player_name && roomId == row.room_id) {
      player = row;
      break;
    }
  }
  if (input == "Down") {
    return movePlayer(roomId, player.id, player.state, DOWN);
  }
  if (input == "Left") {
    return movePlayer(roomId, player.id, player.state, LEFT);
  }
  if (input == "Up") {
    return movePlayer(roomId, player.id, player.state, UP);
  }
  if (input == "Right") {
    return movePlayer(roomId, player.id, player.state, RIGHT);
  }
  if (input == "Move cursor up") {
    return moveCursor(player.id, player.state, -1);
  }
  if (input == "Move cursor down") {
    return moveCursor(player.id, player.state, 1);
  }
  if (input == "Mine") {
    return setCursorBlock(roomId, player.id, player.state, AIR);
  }
  if (input == "Cobblestone") {
    return setCursorBlock(roomId, player.id, player.state, COBBLESTONE);
  }
  if (input == "Dirt") {
    return setCursorBlock(roomId, player.id, player.state, DIRT);
  }
  if (input == "Obsidian") {
    return setCursorBlock(roomId, player.id, player.state, OBSIDIAN);
  }
  if (input == "Wood") {
    return setCursorBlock(roomId, player.id, player.state, WOOD);
  }
  if (input == "Leaves") {
    return setCursorBlock(roomId, player.id, player.state, LEAVES);
  }
  if (input == "Lava") {
    return setCursorBlock(roomId, player.id, player.state, LAVA);
  }
  if (input == "Water") {
    return setCursorBlock(roomId, player.id, player.state, WATER);
  }
  if (input == "Precise mode" || input == "Fast mode") {
    return toggleCrouchMode(player.id, player.state);
  }
  if (input == "Rotate screen") {
    return rotateScreen(roomId);
  }
  if (input == "Change hairstyle") {
    return hairstyle(player.id, player.state);
  }
  if (input == "Change colour") {
    return colour(player.id, player.state);
  }
  if (input == "Change skin tone") {
    return skinTone(player.id, player.state);
  }
  return {code: 201, message: null};
}

function cursorBlockCoordinates(playerX, playerY, playerZ, direction) {
  let coords = [{x: playerX, y: playerY, z: playerZ + 2}];
  let dirX = playerX;
  let dirY = playerY;
  if (direction == 1) { // ne (XPOS_YPOS)
    dirX += 1;
  } else if (direction == 2) { // nw (XPOS_YPOS)
    dirY -= 1;
  } else if (direction == 3) { // sw (XPOS_YPOS)
    dirX -= 1;
  } else {  // se (XPOS_YPOS)
    dirY += 1;
  }
  for (let i = 2; i >= -1; i--) {
    coords.push({x: dirX, y: dirY, z: playerZ + i});
  }
  coords.push({x: playerX, y: playerY, z: playerZ - 1});
  coords.push({x: dirX, y: dirY, z: playerZ - 2}); // this is a secret extra block that will help us later
  return coords;
}

function getCursorBlocks(chunks, playerX, playerY, playerZ, direction) {
  let coords = cursorBlockCoordinates(playerX, playerY, playerZ, direction);
  let blocks = [];
  let last = null;
  let decoded = null;
  for (const coord of coords) {
    let chunkX = Math.floor(coord.x / 16);
    let chunkY = Math.floor(coord.y / 16);
    let current = null;
    if (last && last.x == chunkX && last.y == chunkY) {
      current = last;
    } else {
      for (const chunk of chunks) {
        if (chunk.x == chunkX && chunk.y == chunkY) {
          current = chunk;
          decoded = decodeChunk(current);
          break;
        }
      }
    }
    if (current) {
      let chunkIndex = ((coord.z % 16) * 256) + ((coord.x % 16) * 16) + (coord.y % 16);
      blocks.push(decoded[chunkIndex])
      last = current;
    } else {
      blocks.push(0);
    }
  }
  return blocks;
}

async function setCursorBlock(roomId, playerId, playerState, block) {
  let state = JSON.parse(playerState);
  let coords = cursorBlockCoordinates(state.x, state.y, state.z, state.direction)
  let coord = coords[state.cursor];
  let chunkX = Math.floor(coord.x / 16);
  let chunkY = Math.floor(coord.y / 16);
  let chunks = await getChunks(roomId, chunkX, chunkY);
  let cursorBlocks = getCursorBlocks(chunks, state.x, state.y, state.z, state.direction);
  let changedBlock = cursorBlocks[state.cursor];
  if (block != AIR && state.cursor == 5 && cursorBlocks[0] == AIR && state.z < 14) { // placing below player
    coord.z += 1;
  } else if (block != AIR && changedBlock != AIR) return;

  let allowedBlocks = [
    [AIR, WOOD, LEAVES, DIRT, GRASS],
    [AIR, WOOD, LEAVES, DIRT, GRASS],
    [AIR, WOOD, LEAVES, DIRT, GRASS, STONE, COBBLESTONE, IRON],
    [AIR, WOOD, LEAVES, DIRT, GRASS, STONE, COBBLESTONE, IRON, DIAMOND],
    [AIR, WOOD, LEAVES, DIRT, GRASS, STONE, COBBLESTONE, IRON, DIAMOND, LAVA, WATER, OBSIDIAN],
  ];

  if (!(allowedBlocks[state.level].includes(changedBlock))) return;
  if (changedBlock <= DIAMOND && state.level == changedBlock - 1) {
    state.level += 1;
  }
  state.level = Math.max(state.level, 2);

  let decoded = null;
  for (const chunk of chunks) {
    if (chunk.x == chunkX && chunk.y == chunkY) {
      decoded = decodeChunk(chunk);
      break;
    }
  }
  if (decoded) {
    let chunkIndex = ((coord.z % 16) * 256) + ((coord.x % 16) * 16) + (coord.y % 16);
    decoded[chunkIndex] = block;
    let encoded = encodeChunk(decoded, chunkX, chunkY);
    if (state.cursor == 5) { // placing below player
      if (block == AIR) {
        state.z -= 1;
      } else {
        state.z += 1;
      }
    }
    let promise = new Promise((resolve, reject) => {
      let query = 'UPDATE players SET state = ? WHERE id = ?';
      con.query(query, [JSON.stringify(state), playerId], (err, result) => {
        if (err){
          reject({code: 500, error: "Internal server error", source: err});
        } else {
          resolve({code: 201});
        }
      });
    });
    await promise;
    return await updateChunk(roomId, encoded);
  }
  return;
}

async function movePlayer(roomId, playerId, playerState, direction) {
  let rooms = await getRooms(roomId);
  let room = rooms[0];
  let roomState = JSON.parse(room.state);
  let roomDirection = roomState.direction;
  let moveDirection = ((direction - roomDirection) + 8) % 4;
  let state = JSON.parse(playerState);
  let chunkX = Math.floor(state.x / 16);
  let chunkY = Math.floor(state.y / 16);
  let chunks = await getChunks(roomId, chunkX, chunkY);
  let cursorBlocks = getCursorBlocks(chunks, state.x, state.y, state.z, moveDirection);
  if (state.direction != moveDirection) {
    state.direction = moveDirection;
  } else {
    let z = NaN;
    for (let i = 2; i <= 4; i++) {
      let aboveBlock = cursorBlocks[i - 1];
      let block = cursorBlocks[i];
      let belowBlock = cursorBlocks[i + 1];
      if (i == 4) belowBlock = cursorBlocks[6]; // the secret extra block from before
      if (belowBlock < 11 && belowBlock != AIR && block == AIR && aboveBlock == AIR) {
        z = 3 - i;
        break;
      }
    }
    if (!isNaN(z)) {
      state.z += z;
      if (moveDirection == LEFT) {
        state.x += 1;
      } else if (moveDirection == DOWN) {
        state.y += 1;
      } else if (moveDirection == RIGHT) {
        state.x -= 1;
      } else { // UP
        state.y -= 1;
      }
    }
  }
  state.x = Math.max(state.x, 0);
  state.y = Math.max(state.y, 0);
  state.level = 4;
  let promise = new Promise((resolve, reject) => {
    let query = 'UPDATE players SET state = ? WHERE id = ?';
    con.query(query, [JSON.stringify(state), playerId], (err, result) => {
      if (err){
        reject({code: 500, error: "Internal server error", source: err});
      } else {
        resolve({code: 201});
      }
    });
  });
  return await promise;
}

async function moveCursor(playerId, playerState, n) {
  let state = JSON.parse(playerState);
  state.cursor = ((state.cursor + n) + 6) % 6;
  let promise = new Promise((resolve, reject) => {
    let query = 'UPDATE players SET state = ? WHERE id = ?';
    con.query(query, [JSON.stringify(state), playerId], (err, result) => {
      if (err){
        reject({code: 500, error: "Internal server error", source: err});
      } else {
        resolve({code: 201});
      }
    });
  });
  return await promise;
}

async function rotateScreen(roomId) {
  let rooms = await getRooms(roomId);
  let room = rooms[0];
  let state = JSON.parse(room.state);
  if (!state["direction"] && state["direction"] != 0) {
    state["direction"] = 0;
  } else {
    state["direction"] = (state["direction"] + 1) % 4;
  }
  let promise = new Promise((resolve, reject) => {
    let query = 'UPDATE rooms SET state = ? WHERE id = ?';
    con.query(query, [JSON.stringify(state), room.id], (err, result) => {
      if (err){
        reject({code: 500, error: "Internal server error", source: err});
      } else {
        resolve({code: 201});
      }
    });
  });
  return await promise;
}

async function toggleCrouchMode(playerId, playerState) {
  let state = JSON.parse(playerState);
  state.crouch = state.crouch ? 0 : 1;
  let promise = new Promise((resolve, reject) => {
    let query = 'UPDATE players SET state = ? WHERE id = ?';
    con.query(query, [JSON.stringify(state), playerId], (err, result) => {
      if (err){
        reject({code: 500, error: "Internal server error", source: err});
      } else {
        resolve({code: 201});
      }
    });
  });
  return await promise;
}

async function hairstyle(playerId, playerState) {
  let state = JSON.parse(playerState);
  state.hairstyle = (state.hairstyle + 1) % 3;
  let promise = new Promise((resolve, reject) => {
    let query = 'UPDATE players SET state = ? WHERE id = ?';
    con.query(query, [JSON.stringify(state), playerId], (err, result) => {
      if (err){
        reject({code: 500, error: "Internal server error", source: err});
      } else {
        resolve({code: 201});
      }
    });
  });
  return await promise;
}

async function colour(playerId, playerState) {
  let state = JSON.parse(playerState);
  state.colour = (state.colour + 1) % 6;
  let promise = new Promise((resolve, reject) => {
    let query = 'UPDATE players SET state = ? WHERE id = ?';
    con.query(query, [JSON.stringify(state), playerId], (err, result) => {
      if (err){
        reject({code: 500, error: "Internal server error", source: err});
      } else {
        resolve({code: 201});
      }
    });
  });
  return await promise;
}

async function skinTone(playerId, playerState) {
  let state = JSON.parse(playerState);
  let skin = (state.skin) % 4;
  state.skin = skin + 1;
  let promise = new Promise((resolve, reject) => {
    let query = 'UPDATE players SET state = ? WHERE id = ?';
    con.query(query, [JSON.stringify(state), playerId], (err, result) => {
      if (err){
        reject({code: 500, error: "Internal server error", source: err});
      } else {
        resolve({code: 201});
      }
    });
  });
  return await promise;
}

export { getInput, receiveInput };