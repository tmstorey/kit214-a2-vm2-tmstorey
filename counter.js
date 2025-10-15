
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
  con.query('SELECT rooms.id, players.player_name FROM rooms LEFT JOIN players ON rooms.id = players.room_id', (err, rows) => 
  {
    // Forward on any server-side MySQL errors verbatim 
    // Useful for debugging MySQL syntax errors
    // But bad for security
    // TODO: remove
    if (err) 
    {
      res.status(500).send(err);
      return;
    }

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
    res.json(Object.values(rooms));
  });
}

const router = express.Router();
router.get('/', game);
router.get('/room', room);

export default router;
