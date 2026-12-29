const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const ALLOWED = ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.txt', '.jpg', '.jpeg', '.png', '.zip'];
const MAX_MB = 20;

// Saves files to backend/uploads/<folder>/ with a random name
const makeUpload = (folder) => {
  const dir = path.join(__dirname, '..', 'uploads', folder);
  fs.mkdirSync(dir, { recursive: true });

  return multer({
    storage: multer.diskStorage({
      destination: (req, file, cb) => cb(null, dir),
      filename: (req, file, cb) =>
        cb(null, `${uuidv4()}${path.extname(file.originalname).toLowerCase()}`),
    }),
    limits: { fileSize: MAX_MB * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!ALLOWED.includes(ext)) {
        return cb(new Error(`File type "${ext || 'unknown'}" is not allowed`));
      }
      cb(null, true);
    },
  });
};

// Wraps multer so upload errors come back as clean JSON
const single = (upload, field) => (req, res, next) =>
  upload.single(field)(req, res, (err) => {
    if (!err) return next();
    const message =
      err.code === 'LIMIT_FILE_SIZE' ? `File is too large (max ${MAX_MB} MB)` : err.message;
    res.status(400).json({ success: false, message, code: err.code || 'UPLOAD_ERROR' });
  });

module.exports = { makeUpload, single };
