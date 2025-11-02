
import express from 'express';
import dbconn from './dbconn.js';
import { loadingState, parseBool, randomColor, randomId, zip } from './util.js';
import scrapeOptions from './scraping.js';

const MAX_PLAYERS = 1000;

let con = dbconn("voting");


function game(req, res) {
  let game = {
    "id": "voting",
    "title": "Voting",
    "url": process.env.BASE_URL + "voting",
    "tickRate": 1000,
    "maxPlayers": MAX_PLAYERS
  };
  res.json(game);
};

function settings(req, res) {
  let settings = [
    {
      "name": "VotingOptions",
      "defaultValue": "Rumi,Mira,Zoey"
    },
    {
      "name": "Images",
      "defaultValue": "https://i.postimg.cc/DZWS9rgv/rumi.jpg,https://i.postimg.cc/V6SJxqRN/mira.jpg,https://i.postimg.cc/W3QdTdWL/zoey.jpg"
    },
    {
      "name": "OrUseScrape",
      "defaultValue": "false"
    }
  ];
  res.json(settings);
};


function room(req, res) {
  let query = 'SELECT rooms.id, players.player_name FROM rooms \
  LEFT JOIN players ON rooms.id = players.room_id';
  
  let handler = (_err, rows) => 
  {
    let rooms = {};
    for (const row of rows) {
      let room_id = row["id"];
      let player_name = row["player_name"];
      if (rooms[room_id]) {
        rooms[room_id]["players"].push(player_name);
      } else {
        let room = { id: room_id, gameId: "voting", players: [] };
        if (player_name) {
          room["players"].push(player_name);
        }
        rooms[room_id] = room;
      }
    }

    let values = Object.values(rooms);
    if (req.params.id) {
      if (values.length == 0) {
        res.status(404).send({ "error": "Room Not Found" });
      } else {
        res.json(values[0]);
      }
    } else {
      res.json(values);
    }
  }

  if (req.params.id) {
    query += ' WHERE rooms.id = ?';
    con.query(query, [req.params.id], handler);
  } else {
    con.query(query, handler);
  }
};

async function parseOptions(optionString, imageString, roomId, scrape) {
  let options = optionString.split(",");
  if (options.length == 0 && !scrape) {
    return [];
  } else if (options.length > 0 && !scrape) {
    let images = imageString.split(",");
    if (images.length < options.length) {
      images.fill(null, images.length, options.length);
    }
    let ids = new Array(options.length).fill(roomId);
    return zip([ids, options, images]).toArray();
  } else {
    return await scrapeOptions(roomId);
  }
}

async function postRoom(req, res) {
  let id = randomId();
  let scrape = parseBool(req.body["OrUseScrape"]);
  let options = await parseOptions(req.body["VotingOptions"], req.body["Images"], id, scrape);
  let query = 'INSERT INTO options (room_id, option_name, image_url) VALUES ?';
  con.query(query, [options], (err, result) => {
    if (err) {
      res.status(500).send({ "error": "Error creating room"});
    } else {
      let query = 'INSERT INTO rooms (id, settings) VALUES (?, ?)';
      con.query(query, [id, JSON.stringify(req.body)], (err, result) => {
        if (err) {
          res.status(500).send({ "error": "Error creating room"});
        } else {
          res.status(201).send({ "id": id, gameId: "voting", players: [] });
        }
      });
    }
  });
};

function deleteRoom(req, res) {
  let roomId = req.params.id;
  let query = "DELETE FROM rooms WHERE id = ?";
  con.query(query, [roomId], (err, result) => {
    if (err) {
      res.status(500).send({ "error": "Error deleting room"});
    } else {
      con.query("DELETE FROM players WHERE room_id = ?", [roomId], () => {});
      con.query("DELETE FROM options WHERE room_id = ?", [roomId], () => {});
      con.query("DELETE FROM votes WHERE room_id = ?", [roomId], () => {});
      res.status(200).send({ "message": "Room deleted" });
    }
  });
};


function postPlayer(req, res) {
  let name = req.body["name"];
  if (!name) {
    res.status(400).send({ "error": "Player name must be entered"});
  }
  let query = 'SELECT player_name FROM players WHERE room_id = ?';
  con.query(query, [req.params.id], (err, rows) => {
    if (rows.length >= MAX_PLAYERS) {
      res.status(409).send({ "error": `Maximum ${MAX_PLAYERS} players`});
      return;
    }
    for (const row of rows) {
      if (row.player_name == name) {
        res.status(409).send({ "error": "Player name already in use"});
        return;
      }
    }
    let query = 'INSERT INTO players (room_id, player_name) VALUES (?, ?)';
    con.query(query, [req.params.id, name], (err, result) => {
      if (err) {
        res.status(500).send({ "error": "Error adding player"});
      } else {
        res.status(201).send({ message: `Added player ${name}` });
      }
    });
  });
};

function deletePlayer(req, res) {
  let query = "DELETE FROM players WHERE (room_id = ?) AND (player_name = ?)";
  con.query(query, [req.params.id, req.params.playerName], (err, result) => {
    if (err) {
      res.status(500).send({ "error": "Error removing player"});
    } else {
      res.status(200).send({ "message": "Player removed. Thanks for playing!" });
    }
  });
};


async function getOptions(roomId) {
  let query = 'SELECT rooms.id, \
  options.id AS option_id, options.option_name, options.image_url \
  FROM rooms LEFT JOIN options ON rooms.id = options.room_id \
  WHERE rooms.id = ?';
  let promise = new Promise((resolve, reject) => {
    con.query(query, [roomId], (err, rows) => {
      if (err){
        reject({code: 500, error: "Internal server error", source: err});
      } else if (rows.length == 0){
        reject({code: 404, error: "Player not found", source: null});
      } else {
        let options = {};
        for (const row of rows) {
          let icon = "";
          if (row["image_url"]) {
            icon = row["image_url"];
          }
          let text = row["option_name"].replace("â€“", "–");
          options[row["option_id"]] = {"text": text, "iconUrl": icon };
        }
        resolve(options);
      }
    });
  });
  return await promise;
}

async function getVotes(optionId) {
  let query = 'SELECT COUNT(id) AS vote_total FROM votes WHERE option_id = ?';
  let promise = new Promise((resolve, reject) => {
    con.query(query, [optionId], (err, rows) => {
      if (err){
        reject({code: 500, error: "Internal server error", source: err});
      } else {
        resolve(rows[0]["vote_total"]);
      }
    });
  });
  return await promise;
}

async function state(req, res) {
  let width = parseInt(req.query.width);
  let height = parseInt(req.query.height);

  if (width == 800 && height == 600) {
    // probably due to a bug in lindsays' code
    // show loading screen
    res.json(loadingState());
    return;
  }

  try {
    let roomId = req.params.id;
    let options = await getOptions(roomId);

    let state = [];
    let row = 20;
    let column = 0;
    let numColumns = Math.ceil((height - 20) / 200);
    let columnWidth = (width - 200) / numColumns;

    let maxVotes = 1;
    for (const id of Object.keys(options)) {
      let votes = await getVotes(id);
      options[id].votes = votes;
      maxVotes = Math.max(maxVotes, votes);
    }

    for (const option of Object.values(options)) {
      let votes = (option.votes / maxVotes) * (columnWidth - 40);
      let textOffset = option["iconUrl"] ? 110 : 20;
      //console.log(option["iconUrl"]);
      let icon = {
        type: "circle",
        x: column + 20,
        y: row,
        radius: 160,
        image: option["iconUrl"]
      };
      let name = {
        type: "text",
        x: column + textOffset,
        y: row,
        width: columnWidth - 20 - textOffset,
        height: 80,
        text: option.text.replace("â€“", "–"),
        textAlign: "centerLeft",
        fontSize: 14
      };
      let bar = {
        type: "box",
        x: column + 20,
        y: row + 90,
        width: 20 + votes,
        height: 50,
        color: randomColor(option.text),
      };
      let barText = {
        type: "text",
        x: column + 20,
        y: row + 80,
        text: "" + option.votes,
        textAlign: "center",
        textColor: "#000000",
        width: 20 + votes,
        height: 50,
      };
      state.push(icon);
      state.push(name);
      state.push(bar);
      state.push(barText);
      row += 150;
      if (row > (height - 150)) {
        row = 20;
        column += columnWidth;
      }
    }

    res.json(state);
  } catch (error) {
    console.log(error);
    if (error["code"] && error["error"]) {
      res.status(error["code"]).send({ "error": error["error"]});
    } else {
      res.status(500).send({ "error": "Internal server error" });
    }
  }
}


async function getPlayerID(roomId, playerName) {
  let promise = new Promise((resolve, reject) => {
    let query = 'SELECT id FROM players WHERE room_id = ? AND player_name = ?';
    con.query(query, [roomId, playerName], (err, rows) => {
      if (err){
        reject({code: 500, error: "Internal server error", source: err});
      } else if (rows.length == 0){
        reject({code: 404, error: "Player not found", source: null});
      } else {
        resolve(rows[0]["id"]);
      }
    });
  });
  return await promise;
}

async function hasVoted(playerId, roomId) {
  let promise = new Promise((resolve, reject) => {
    let query = 'SELECT option_id FROM votes WHERE player_id = ? AND room_id = ?';
    con.query(query, [playerId, roomId], (err, rows) => {
      if (err){
        reject({code: 500, error: "Internal server error", source: err});
      } else if (rows.length == 0){
        resolve(null);
      } else {
        resolve(rows[0]["option_id"]);
      }
    });
  });
  return await promise;
}

async function input(req, res) {
  try {
    let roomId = req.params.id;
    let options = await getOptions(roomId);
    let playerId = await getPlayerID(roomId, req.query["name"]);
    let vote = await hasVoted(playerId, roomId);
    if (vote) {
      for (const id of Object.keys(options)) {
        options[id]["disabled"] = true;
      }
      options[vote]["disabled"] = false;
    }
    let values = Object.values(options);
    res.json(values);
  } catch (error) {
    if (error["code"] && error["error"]) {
      res.status(error["code"]).send({ "error": error["error"]});
    } else {
      res.status(500).send({ "error": "Internal server error" });
    }
  }
}

async function postInput(req, res) {
  try {
    let roomId = req.params.id;
    let playerId = await getPlayerID(roomId, req.body["name"]);
    let vote = await hasVoted(playerId, roomId);

    if (vote) {
      let query = "DELETE FROM votes WHERE (room_id = ?) AND (player_id = ?)";

      con.query(query, [roomId, playerId], (err, rows) => {
        if (err){
          res.status(500).send({ "error": "Internal server error" });
        } else {
          res.json({"message": "Vote removed."});
        }
      });
    } else {
      let options = await getOptions(roomId);

      let input = req.body["input"];
      let optionId = null;
      for (const id of Object.keys(options)) {
        if (input == options[id]["text"]) {
          optionId = id;
        }
      }
      if (optionId == null) {
        res.status(400).send({ "error": "Invalid input" });
        return;
      }

      let query = 'INSERT INTO votes (player_id, option_id, room_id) VALUES (?, ?, ?)';

      con.query(query, [playerId, optionId, roomId], (err, rows) => {
        if (err){
          res.status(500).send({ "error": "Internal server error" });
        } else {
          res.json({"message": "Thanks for voting!"});
        }
      });
    }
  } catch (error) {
    if (error["code"] && error["error"]) {
      res.status(error["code"]).send({ "error": error["error"]});
    } else {
      res.status(500).send({ "error": "Internal server error" });
    }
    return;
  }
}


const router = express.Router();
router.get('/', game);
router.get('/settings', settings);
router.get('/room', room);
router.get('/room/:id', room);
router.post('/room/', postRoom);
router.delete('/room/:id', deleteRoom);
router.post('/room/:id/player/', postPlayer);
router.delete('/room/:id/player/:playerName', deletePlayer);
router.get('/room/:id/state', state);
router.get('/room/:id/tick', state);
router.get('/room/:id/input', input);
router.post('/room/:id/input', postInput);

export default router;
