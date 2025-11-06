var mysql = require('mysql');
const util = require('util');

// Adjust the path as needed
require('dotenv').config({ path: '.env' });

var con = mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT,
    database: process.env.DB_DATABASE,
    dateStrings: true
});

// con.connect(function (err) {
//     if (err) throw err;
//     console.log("✅MySQL Connected!");
// });

const query = util.promisify(con.query).bind(con);
module.exports = { query, con } // Default export
