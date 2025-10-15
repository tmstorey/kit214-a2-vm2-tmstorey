
// Based on tutorial 9 code

import express from 'express';
import dbconn from './dbconn.js';
import { randomId } from './util.js';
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

const postRoom = (req, res) => 
{
  let word = req.body["Append Text"];
  if (!word) {
    word = "Hello World!";
  }
  let id = randomId();
  let query = 'INSERT INTO rooms (id, word, count) VALUES (?, ?, 0)';
  con.query(query, [id, word], (err, result) => {
    if (err) {
      res.status(500).send({ "error": "Error creating room"});
    } else {
      res.status(201).send({ "id": id, gameId: "hello_world", players: [] });
    }
  });
};

const deleteRoom = (req, res) => 
{
  let query = "DELETE FROM rooms WHERE id = ?";
  con.query(query, [req.params.id], (err, result) => {
    if (err) {
      res.status(500).send({ "error": "Error deleting room"});
    } else {
      res.status(200).send({ "message": "Room deleted" });
    }
  });
};

const postPlayer = (req, res) => 
{
  let name = req.body["name"];
  if (!name) {
    res.status(400).send({ "error": "Player name must be entered"});
  }
  let query = 'INSERT INTO players (room_id, player_name) VALUES (?, ?)';
  con.query(query, [req.params.id, name], (err, result) => {
    if (err) {
      res.status(500).send({ "error": "Error adding player"});
    } else {
      res.status(201).send({ "id": id, gameId: "hello_world", players: [] });
    }
  });
};

const deletePlayer = (req, res) => 
{
  let query = "DELETE FROM players WHERE (room_id = ?) AND (player_name = ?)";
  con.query(query, [req.params.id, req.params.playerName], (err, result) => {
    if (err) {
      res.status(500).send({ "error": "Error deleting player"});
    } else {
      res.status(200).send({ "message": "Player deleted" });
    }
  });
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

    let hue = (Math.round(rand.next() * 16) + 2) * 20;
    let oklch = {
      mode: 'oklch',
      l: 0.9,
      c: 0.4,
      h: hue,
      alpha: 1
    };
    let textColor = formatHex8(clampRgb(oklch));

    let width = parseInt(req.query.width);
    let height = parseInt(req.query.height);

    if (width == 800 & height == 600) {
      // probably due to a bug in lindsays' code
      // use estimate instead
      width = 1856;
      height = 800;
    }

    let response = [
      {
        type: "box",
        x: 0,
        y: 0,
        width: width,
        height: height,
        color: "#ffffff",
      },
      {
        type: "text",
        x: 0,
        y: 0,
        width: width,
        height: height,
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
      res.json({ /*"message": "Clicked button! :D"*/ });
    });
  });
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
