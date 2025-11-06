
var express = require('express');
var router = express.Router();

const { v4: uuidv4 } = require('uuid');


const { getProducts, addProduct, getProductById, deleteProduct, updateProduct, normalizeRow } = require('../store/product');
// Multer for Excel upload (in-memory)
const { query } = require('../database');
const Excel = require('exceljs');
const xlsx = require('xlsx');
const { connection } = require('../queue');
const { upload } = require('../upload-middleware');
const { Queue, Worker, Job } = require('bullmq');
// const { insertChunk } = require('../product-upload-worker');
const multer = require('multer');

// const upload = multer({
//     storage: multer.memoryStorage(),
//     limits: { fileSize: 10 * 1024 * 1024 } // 10MB
// });
// Add product

const productUploadQueue = new Queue('product-upload', { connection: connection });

new Worker('product-upload', async (job) => {
    try {


        console.log(`Processing job ${job.id} - file: ${job.data.originalname}`);
        let { filepath, originalname, file, category_id, userId } = job.data;

        // Parse workbook
        const wb = xlsx.read(file.buffer.data, { type: 'buffer' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = xlsx.utils.sheet_to_json(ws, { defval: '' }); // objects with header keys

        if (!rows.length) return { error: 'The Excel sheet is empty.' }

        // Normalize & validate
        const data = [];
        let rowNum = 2; // assuming row 1 is header

        for (const r of rows) {
            const id = uuidv4();
            const uniqueId = id
            try {
                const normalized = normalizeRow({
                    name: r.name ?? r.Name,
                    image: r.image ?? r.Image,
                    price: r.price ?? r.Price,
                    unique_id: uniqueId,
                    category_id: category_id,
                    quantity: r.quantity ?? r.Quantity
                });
                data.push(normalized);
            } catch (e) {
                return ({ error: `Row ${rowNum}: ${e.message}` });
            }
            rowNum++;
        }


        const sql = `
        INSERT INTO products (name, image, price, unique_id, category_id, quantity, userId)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `;

        // Batch insert to avoid huge single multi-insert
        const BATCH_SIZE = 1000;
        let inserted = 0, updated = 0;

        for (let i = 0; i < data.length; i += BATCH_SIZE) {
            const chunk = data.slice(i, i + BATCH_SIZE);
            const promises = chunk.map(row =>
                query(sql, [row.name, row.image, row.price, row.unique_id, row.category_id, row.quantity, userId])
            );
            const results = await Promise.all(promises);

            // 🟢 Update progress (percentage)
            await job.updateProgress(Math.round(((i + chunk.length) / rows.length) * 100));

            // mysql2 returns an OkPacket per execute; we can infer affectedRows:
            // INSERT with duplicate key update: affectedRows = 1 (insert) or 2 (update existing row)
            for (const item of results) {
                // item can be either:
                // 1) OkPacket (object with affectedRows)
                // 2) [OkPacket, fields] (array from pool.execute)
                const ok = Array.isArray(item) ? item[0] : item;
                const affected = ok?.affectedRows ?? 0;
                if (affected === 1) inserted++;
                else if (affected === 2) updated++;
            }
        }

        return ({
            message: 'Upload processed successfully.',
            total_rows: data.length,
            inserted,
            updated
        });

    } catch (err) {
        console.log(err);
        return ({ status: 500, message: 'Server Error' });
    }


}, { connection: connection });

router.post('/addProduct', async (req, res) => {
    try {
        const userId = req.user.id; // From auth middleware
        const { name, category_id, price, quantity, image } = req.body
        const result = await addProduct(name, image, price, category_id, quantity, userId);
        return res.send(result);
    } catch (err) {
        console.log(err);
        return res.send({ status: 500, message: 'Server Error' });
    }
});

router.get('/getProducts', async (req, res) => {
    try {
        const userId = req.user.id; // From auth middleware
        const {
            page = 1,
            limit = 10,
            search = '',
        } = req.query;

        const result = await getProducts(userId, Number(page), Number(limit), search.trim());
        return res.send(result);
    } catch (err) {
        console.log(err);
        return res.send({ status: 500, message: 'Server Error' });
    }
});

router.get('/getProductById/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await getProductById(id);
        return res.send(result);
    }
    catch (err) {
        console.log(err);
        return res.send({ status: 500, message: 'Server Error' });
    }
});

router.post('/deleteProduct/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await deleteProduct(id);
        return res.send(result);
    }
    catch (err) {
        console.log(err);
        return res.send({ status: 500, message: 'Server Error' });
    }
});

router.post('/updateProduct', async (req, res) => {
    try {

        const { id, name, category_id, price, quantity, image } = req.body;
        const result = await updateProduct(id, name, image, price, category_id, quantity);
        return res.send(result);

    } catch (err) {
        console.log(err);
        return res.send({ status: 500, message: 'Server Error' });
    }
});


router.post('/uploadProduct/bulk', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'No file uploaded. Field name must be "file".' });
        if (!req.body.category_id) return res.status(400).json({ error: 'category_id is required in form data.' });

        const userId = req.user.id; // From auth middleware

        const job = await productUploadQueue.add('import-xlsx', {
            filepath: req.file.path,
            originalname: req.file.originalname,
            file: req.file,
            category_id: req.body.category_id,
            userId: userId
        }, {
            removeOnComplete: { age: 500 },
            removeOnFail: { age: 500 },
        });

        return res.json({
            message: 'File accepted. Processing in background.',
            jobId: job.id
        });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: 'Failed to enqueue upload', details: err.message });
    }
});

// ✅ Get job status + progress
router.get('/job-status/:id', async (req, res) => {
    try {
        const job = await Job.fromId(productUploadQueue, req.params.id);
        if (!job) return res.status(404).json({ error: 'Job not found' });

        const state = await job.getState(); // active | completed | failed | delayed
        const progress = job.progress || 0;

        return res.json({
            jobId: job.id,
            state,
            inserted: job.returnvalue?.inserted || 0,
            updated: job.returnvalue?.updated || 0,
            total_rows: job.returnvalue?.total_rows || 0,
            progress,
            result: job.returnvalue || null,
            failedReason: job.failedReason || null,
        });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: err.message });
    }
});

router.get('/export', async (req, res) => {
    try {
        const userId = req.user.id; // From auth middleware
        // your query
        const sql = `
      SELECT p.id, p.unique_id, p.name, p.image, p.price, p.created_at, p.updated_at,
             c.id AS category_id, c.name AS category_name, c.unique_id AS category_unique_id
      FROM products p
      JOIN categories c ON c.id = p.category_id
      where p.userId = ?
      ORDER BY p.id DESC
    `;

        let rows = await query(sql, [userId]);

        // prepare rows (format dates to strings, optional)
        const data = rows.map(r => ({
            name: r.name,
            image: r.image,
            price: r.price,
            category_name: r.category_name,
        }));

        // create workbook
        const ws = xlsx.utils.json_to_sheet(data);
        // auto width
        const colWidths = Object.keys(data[0] || {}).map(k => ({ wch: Math.max(k.length, 16) }));
        ws['!cols'] = colWidths;

        const wb = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(wb, ws, 'Products');

        // write to buffer
        const buf = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

        const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="products-export-${ts}.xlsx"`);
        res.send(buf); // <-- NOT res.json(...)
    } catch (e) {
        console.error(e);
        return res.status(500).json({ error: 'Export failed', details: e.message });
    }
});


module.exports = router;