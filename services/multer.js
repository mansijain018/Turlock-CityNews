const multer = require("multer");
const multerS3 = require("multer-s3");
const { S3Client } = require("@aws-sdk/client-s3");
const path = require("path");
require("dotenv").config(); // Load environment variables from .env

// AWS S3 Configuration
const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

// CloudFront Domain
const CLOUD_FRONT_URL = process.env.CLOUD_FRONT_URL || "https://d3jt8tdqn8egij.cloudfront.net";

// Multer S3 Storage
const s3Storage = multerS3({
  s3: s3,
  bucket: process.env.AWS_S3_BUCKET_NAME,
  metadata: (req, file, cb) => {
    cb(null, { fieldName: file.fieldname });
  },
  key: (req, file, cb) => {
    const folderMapping = {
      profileImage: "profile/",
      uploadImage: "images/",
      uploadDocument: "documents/",
      uploadVideo: "videos/",
      commonUpload: "common/",
    };

    const folder = folderMapping[file.fieldname];
    if (!folder) {
      return cb(new Error(`Unknown fieldname: ${file.fieldname}`));
    }

    // Generate a unique filename
    const fileName = `${folder}${Date.now()}-${file.originalname}`;
    cb(null, fileName);
  },
  contentType: multerS3.AUTO_CONTENT_TYPE,
  cacheControl: "max-age=31536000, public",
});

// Multer Upload Configuration
const upload = multer({
  storage: s3Storage,
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedImageExt = [".png", ".jpg", ".jpeg", ".gif", ".webp"];
    const allowedDocumentExt = [".pdf"];
    const allowedVideoExt = [".mp4", ".avi", ".mov", ".mkv"];

    if (
      (file.mimetype.startsWith("image") && !allowedImageExt.includes(ext)) ||
      (file.mimetype.startsWith("application") && !allowedDocumentExt.includes(ext)) ||
      (file.mimetype.startsWith("video") && !allowedVideoExt.includes(ext))
    ) {
      return cb(new Error("Invalid file type"));
    }
    cb(null, true);
  },
  limits: { fileSize: 1024 * 1024 * 200 }, // 200MB limit
});

// Function to Generate CloudFront URL for a File
const getCloudFrontUrl = (fileKey) => {
  return `${CLOUD_FRONT_URL}/${fileKey}`;
};

module.exports = { upload, getCloudFrontUrl };
