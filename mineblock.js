
import express from 'express';
import dbconn from './dbconn.js';
import { randomId } from './util.js';
import { minestate, TICK_RATE } from './minestate.js';
import { getInput, receiveInput } from './mineinput.js';

let con = dbconn("mineblock");


function game(req, res) {
  let game = {
    "id": "mineblock",
    "title": "Mineblock",
    "url": process.env.BASE_URL + "mineblock",
    "tickRate": TICK_RATE,
    "maxPlayers": 2
  };
  res.json(game);
};

function settings(req, res) {
  let settings = [];
  res.json(settings);
};


function room(req, res) {
  let query = 'SELECT rooms.id, players.player_name, players.active FROM rooms \
  LEFT JOIN players ON rooms.id = players.room_id';
  
  let handler = (err, rows) => 
  {
    if (err) {
      console.log(err);
      res.status(500).send({ "error": "Internal server error"});
      return;
    }
    let rooms = {};
    for (const row of rows) {
      let room_id = row["id"];
      let player_name = row["player_name"];
      let active = row["active"];
      if (rooms[room_id]) {
        if (active == 1) {
          rooms[room_id]["players"].push(player_name);
        }
      } else {
        let room = { id: room_id, gameId: "mineblock", players: [] };
        if (player_name && active == 1) {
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

function postRoom(req, res) {
  let id = randomId();
  let query = 'INSERT INTO rooms (id, settings, state) VALUES (?, ?, ?)';
  con.query(query, [id, "{}", '{"direction": 0}'], (err, result) => {
    if (err) {
      res.status(500).send({ "error": "Error creating room"});
    } else {
      res.status(201).send({ "id": id, gameId: "mineblock", players: [] });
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
      con.query("DELETE FROM chunks WHERE room_id = ?", [roomId], () => {});
      res.status(200).send({ "message": "Room deleted" });
    }
  });
};


function postPlayer(req, res) {
  let roomId = req.params.id;
  let name = req.body["name"];
  if (!name) {
    res.status(400).send({ "error": "Player name must be entered"});
  }
  let query = 'SELECT player_name, active FROM players WHERE room_id = ?';
  con.query(query, [roomId], (err, rows) => {
    if (err) {
      res.status(500).send({ "error": "Error adding player"});
    } else {
      let playerCount = 0;
      let existingPlayer = false;
      for (const row of rows) {
        if (row["active"]) playerCount += 1;
        if (row["player_name"] == name) existingPlayer = true;
      }
      if (rows.length >= 100) {
        res.status(409).send({ "error": "Maximum 100 total players"});
      } else if (playerCount >= 2) {
        res.status(409).send({ "error": "Maximum two active players"});
      } else if (existingPlayer) {
        let query = 'UPDATE players SET active = 1 WHERE (room_id = ?) AND (player_name = ?)';
        con.query(query, [roomId, name], (err, result) => {
          if (err) {
            res.status(500).send({ "error": "Error adding player"});
          } else {
            res.status(201).send({ message: `Added player ${name}` });
          }
        });
      } else {
        let query = 'INSERT INTO players (room_id, player_name, active, state) VALUES (?, ?, ?, ?)';
        con.query(query, [roomId, name, 1, '{"initialized": false}'], (err, result) => {
          if (err) {
            res.status(500).send({ "error": "Error adding player"});
          } else {
            res.status(201).send({ message: `Added player ${name}` });
          }
        });
      }
    }
  });
};

function deletePlayer(req, res) {
  let query = "UPDATE players SET active = 0 WHERE (room_id = ?) AND (player_name = ?)";
  con.query(query, [req.params.id, req.params.playerName], (err, result) => {
    if (err) {
      res.status(500).send({ "error": "Error leaving"});
    } else {
      res.status(200).send({ "message": "Thanks for playing!" });
    }
  });
};


async function state(req, res) {
  let roomId = req.params.id;
  let screen_width = parseInt(req.query.width);
  let screen_height = parseInt(req.query.height);
  let dark = req.query.theme == "dark";
  let state = await minestate(roomId, screen_width, screen_height, dark);
  res.json(state);
};

async function input(req, res) {
  let input = await getInput(req.params.id, req.query["name"]);
  res.json(input);
};

function postInput(req, res) {
  try {
    let response = receiveInput(req.params.id, req.body["name"], req.body["input"]);
    let code = response.code ? response.code : 201;
    res.status(code).send({});
  } catch (error) {
    if (error["code"] && error["error"]) {
      res.status(error["code"]).send({ "error": error["error"]});
    } else {
      res.status(500).send({ "error": "Internal server error" });
    }
    return;
  }
};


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
