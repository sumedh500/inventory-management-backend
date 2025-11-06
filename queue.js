const { Queue } = require('bullmq');

const host = process.env.REDIS_HOST;
const port = Number(process.env.REDIS_PORT);
const username = process.env.REDIS_USER;
const password = process.env.REDIS_PASS;

const connection = {
    host,
    port,
    username,
    password
};
// const productUploadQueue = new Queue('product-upload', { connection: connection });
module.exports = {  connection };
