// upload-middleware.js
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
        const ts = Date.now();
        const ext = path.extname(file.originalname) || '.xlsx';
        cb(null, `products-${ts}${ext}`);
    }
});

const upload = multer({
    storage,
    limits: {
        fileSize: 200 * 1024 * 1024 // 200MB; adjust as needed
    },
    storage: multer.memoryStorage(),
    fileFilter: (_req, file, cb) => {
        const ok = ['.xlsx', '.xls'].includes(path.extname(file.originalname).toLowerCase());
        if (!ok) return cb(new Error('Only Excel files (.xlsx/.xls) are allowed.'));
        cb(null, true);
    }
});

module.exports = { upload };
