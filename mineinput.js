
import dbconn from './dbconn.js';
import { getRooms, nextTick } from './minestate.js';

let con = dbconn("mineblock");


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
      "text": `${crouchMode} mode`,
      "iconUrl": ""
    },
    {
      "text": "Rotate screen",
      "iconUrl": ""
    },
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
  if (input == "Rotate screen") {
    return rotateScreen(roomId);
  }
  if (input == "Precise mode" || input == "Fast mode") {
    return toggleCrouchMode(player.id, player.state);
  }
  return {code: 201};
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

export { getInput, receiveInput };