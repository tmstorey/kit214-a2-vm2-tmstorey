
import * as https from 'https';
import * as fs from 'fs';
import express from 'express';
import compression from 'compression';

import counterRouter from './counter.js';
import votingRouter from './voting.js';
import mineblockRouter from './mineblock.js';

const PORT = 3389;

const app = express();

app.use(express.json());
app.use(compression());

app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, x-api-key");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  next();
});

app.use('/static', express.static('static'));

app.use("/counter", counterRouter);
app.use("/voting", votingRouter);
app.use("/mineblock", mineblockRouter);

try {
  const options = {
    key: fs.readFileSync('/etc/ssl/private/apache-selfsigned.key'),
    cert: fs.readFileSync('/etc/ssl/certs/apache-selfsigned.crt')
  };
  https.createServer(options, app).listen(PORT, () => {
    console.log('HTTPS server running on port 3389');
  });
}
catch (e) {
  console.error("Error starting HTTPS server:", e);
}
