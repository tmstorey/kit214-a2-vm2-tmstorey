
// Based on tutorial 9 code

import mysql from 'mysql';

const conn = (database) => {
  let connection = mysql.createConnection({ 
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: database
  });
  connection.connect(function(err) {
    if (err) throw err;
    //console.log("MySQL connected");
  });
  return connection;
}

export default conn;
