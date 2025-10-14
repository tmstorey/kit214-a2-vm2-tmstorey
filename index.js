const https = require('https');
const fs = require('fs');
const express = require('express');

const PORT = 3389;

const app = express();

app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, x-api-key");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  next();
});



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
