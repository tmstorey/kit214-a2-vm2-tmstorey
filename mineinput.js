
import dbconn from './dbconn.js';
import { getRooms, nextTick } from './minestate.js';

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
      "text": "Cobblestone",
      "iconUrl": "",
      "key": "2",
    },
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
    /*
    {
      "text": "Pickaxe",
      "iconUrl": ""
    },
    {
      "text": "Sword",
      "iconUrl": ""
    },
    {
      "text": "Shield",
      "iconUrl": ""
    },
    {
      "text": "Dirt",
      "iconUrl": ""
    },
    {
      "text": "Obsidian",
      "iconUrl": ""
    },
    */
  ];
  return input;
}

async function receiveInput(roomId, playerName, input) {
  let data = await nextTick(roomId);
  let player = {};
  for (const row of data.players) {
    if (playerName == row.player_name) {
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
  return {code: 201};
}

async function movePlayer(roomId, playerId, playerState, direction) {
  let rooms = await getRooms(roomId);
  let room = rooms[0];
  let roomState = JSON.parse(room.state);
  let roomDirection = roomState.direction;
  let moveDirection = ((direction - roomDirection) + 8) % 4;
  let state = JSON.parse(playerState);
  let x = state.x;
  let y = state.y;
  if (state.direction != moveDirection) {
    state.direction = moveDirection;
  } else {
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
  state.x = Math.max(state.x, 0);
  state.y = Math.max(state.y, 0);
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