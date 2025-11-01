
import dbconn from './dbconn.js';
import { getRooms, nextTick } from './minestate.js';

let con = dbconn("mineblock");


async function getInput(roomId, playerName) {
  let data = await nextTick(roomId);
  let input = [
    {
      "text": "Rotate screen",
      "iconUrl": ""
    },
  ];
  return input;
}

async function receiveInput(roomId, playerName, input) {
  let data = await nextTick(roomId);
  if (input == "Rotate screen") {
    return rotateScreen(roomId);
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

export { getInput, receiveInput };