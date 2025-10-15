
// Based on tutorial 9 code

import express from 'express';
import dbconn from './dbconn.js';

let con = dbconn("counter");

const game = (req, res) => 
{
  let game = {
    "id": "hello_world",
    "title": "Hello World",
    "url": process.env.BASE_URL + "hello_world",
    "tickRate": 1000,
    "maxPlayers": 100
  };
  res.json(game);
}

const room = (req, res) => 
{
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
        let room = { id: room_id, gameId: "hello_world", players: [] };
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
}

const router = express.Router();
router.get('/', game);
router.get('/room', room);
router.get('/room/:id', room);

export default router;
