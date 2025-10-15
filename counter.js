
// Based on tutorial 9 code

import express from 'express';
import dbconn from './dbconn.js';
import pluralize from 'pluralize';
import { clampRgb, formatHex8 } from 'culori';
import Rand, { PRNG } from 'rand-seed';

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
};

const settings = (req, res) => 
{
  let settings = [
    {
      "name": "Append Text",
      "defaultValue": "Hello World!"
    }
  ];
  res.json(settings);
};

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
};

const state = (req, res) => 
{
  con.query('SELECT * FROM rooms WHERE rooms.id = ?', [req.params.id], (err, rows) => {
    if (rows.length == 0){
      res.status(404).send({ "error": "Room Not Found" });
      return;
    }
    let row = rows[0];
    let count = row["count"];
    let word = row["word"];
    let punctuation_index = word.search(/[\W\s_]*$/);
    let word_only = word.substring(0, punctuation_index);
    let punctuation = word.substring(punctuation_index);
    let text = pluralize(word_only, count, true) + punctuation;

    const rand = new Rand(text, PRNG.xoshiro128ss);

    let hue = Math.round(rand.next() * 12) * 30;
    let oklch = {
      mode: 'oklch',
      l: 0.9,
      c: 0.4,
      h: hue,
      alpha: 1
    };
    let textColor = formatHex8(clampRgb(oklch));

    let response = [
      {
        type: "box",
        x: 0,
        y: 0,
        width: parseInt(req.query.width),
        height: parseInt(req.query.height),
        color: "#ffffff",
      },
      {
        type: "text",
        x: 0,
        y: 0,
        width: parseInt(req.query.width),
        height: parseInt(req.query.height),
        text: text,
        textAlign: "center",
        color: "#00000000",
        "textColor": textColor,
        fontSize: 48
      },
    ];
    
    res.json(response);
  });
};

const input = (req, res) => 
{
  let input = [
    {
      "text": "Click Me!",
      "iconUrl": ""
    }
  ];
  res.json(input);
};

const postInput = (req, res) => 
{
  con.query('SELECT * FROM rooms WHERE rooms.id = ?', [req.params.id], (err, rows) => {
    if (rows.length == 0){
      res.status(404).send({ "error": "Room Not Found" });
      return;
    }
    let count = rows[0]["count"] + 1;

    con.query('UPDATE rooms SET count = ? WHERE rooms.id = ?', [count, req.params.id], (err, rows) => {
      res.json({ "message": "Clicked button! :D" });
    });
  });
};

const router = express.Router();
router.get('/', game);
router.get('/settings', settings);
router.get('/room', room);
router.get('/room/:id', room);
router.get('/room/:id/state', state);
router.get('/room/:id/tick', state);
router.get('/room/:id/input', input);
router.post('/room/:id/input', postInput);

export default router;
