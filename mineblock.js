
import express from 'express';
import dbconn from './dbconn.js';
import { randomId } from './util.js';
import { toScreenCoordinates } from "./minecore/build/release.js";

let con = dbconn("mineblock");


function game(req, res) {
  let game = {
    "id": "mineblock",
    "title": "Mineblock",
    "url": process.env.BASE_URL + "mineblock",
    "tickRate": 1000,
    "maxPlayers": 1000
  };
  res.json(game);
};

function settings(req, res) {
  let settings = [];
  res.json(settings);
};


function room(req, res) {
  let query = 'SELECT rooms.id, players.player_name FROM rooms \
  LEFT JOIN players ON rooms.id = players.room_id WHERE players.active = 1';
  
  let handler = (_err, rows) => 
  {
    let rooms = {};
    for (const row of rows) {
      let room_id = row["id"];
      let player_name = row["player_name"];
      if (rooms[room_id]) {
        rooms[room_id]["players"].push(player_name);
      } else {
        let room = { id: room_id, gameId: "mineblock", players: [] };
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

function postRoom(req, res) {
  let id = randomId();
  let query = 'INSERT INTO rooms (id, settings) VALUES (?, ?)';
  con.query(query, [id, "{}"], (err, result) => {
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

async function state(req, res) {
  //let roomId = req.params.id;
  let screen_width = parseInt(req.query.width);
  let screen_height = parseInt(req.query.height);
  const BLOCK_WIDTH = 120;
  const BLOCK_HEIGHT = 156;
  let half_width = (screen_width - BLOCK_WIDTH) / 2;
  let half_height = (screen_height - BLOCK_HEIGHT) / 2;
  let centre = toScreenCoordinates(0, 0, 0, half_width, half_height);
  let state = [
    {
      type: "box",
      x: centre.x,
      y: centre.y,
      width: BLOCK_WIDTH,
      height: BLOCK_HEIGHT,
      image: `${process.env.BASE_URL}static/stone.png`,
    }
  ];
  res.json(state);
};



const router = express.Router();
router.get('/', game);
router.get('/settings', settings);
router.get('/room', room);
router.get('/room/:id', room);
router.post('/room/', postRoom);
router.delete('/room/:id', deleteRoom);
/*
router.post('/room/:id/player/', postPlayer);
router.delete('/room/:id/player/:playerName', deletePlayer);
*/
router.get('/room/:id/state', state);
router.get('/room/:id/tick', state);
/*
router.get('/room/:id/input', input);
router.post('/room/:id/input', postInput);
*/

export default router;
