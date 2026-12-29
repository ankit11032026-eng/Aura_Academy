const AWS = require('aws-sdk');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

// Configure AWS S3
const s3 = new AWS.S3({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION || 'us-east-1',
});

/**
 * Upload file to S3
 * @param {Object} file - File object from multer
 * @param {string} folder - S3 folder path (e.g., 'notes', 'exams', 'recordings')
 * @returns {Promise<Object>} - Upload result with file URL
 */
const uploadToS3 = async (file, folder = 'uploads') => {
  try {
    if (!file) {
      throw new Error('No file provided');
    }

    const fileExtension = path.extname(file.originalname);
    const fileName = `${folder}/${uuidv4()}${fileExtension}`;

    const params = {
      Bucket: process.env.AWS_S3_BUCKET,
      Key: fileName,
      Body: file.buffer,
      ContentType: file.mimetype,
      ACL: 'public-read', // Makes file publicly accessible
      Metadata: {
        uploadedBy: 'aura-academy',
        uploadedAt: new Date().toISOString(),
        originalName: file.originalname,
      },
    };

    const result = await s3.upload(params).promise();

    return {
      success: true,
      fileName: file.originalname,
      fileKey: fileName,
      fileUrl: result.Location,
      fileSize: file.size,
      uploadedAt: new Date().toISOString(),
    };
  } catch (error) {
    console.error('❌ S3 Upload Error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
};

/**
 * Delete file from S3
 * @param {string} fileKey - S3 file key
 * @returns {Promise<boolean>} - Deletion status
 */
const deleteFromS3 = async (fileKey) => {
  try {
    const params = {
      Bucket: process.env.AWS_S3_BUCKET,
      Key: fileKey,
    };

    await s3.deleteObject(params).promise();
    return { success: true, message: 'File deleted successfully' };
  } catch (error) {
    console.error('❌ S3 Delete Error:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Get signed URL for private file access
 * @param {string} fileKey - S3 file key
 * @param {number} expiresIn - Expiration time in seconds (default: 1 hour)
 * @returns {Promise<string>} - Signed URL
 */
const getSignedUrl = async (fileKey, expiresIn = 3600) => {
  try {
    const params = {
      Bucket: process.env.AWS_S3_BUCKET,
      Key: fileKey,
      Expires: expiresIn,
    };

    const signedUrl = s3.getSignedUrl('getObject', params);
    return { success: true, url: signedUrl };
  } catch (error) {
    console.error('❌ Signed URL Error:', error);
    return { success: false, error: error.message };
  }
};

/**
 * List files in S3 folder
 * @param {string} folderPrefix - S3 folder prefix
 * @returns {Promise<Array>} - List of files
 */
const listFilesInFolder = async (folderPrefix) => {
  try {
    const params = {
      Bucket: process.env.AWS_S3_BUCKET,
      Prefix: folderPrefix,
      MaxKeys: 100,
    };

    const result = await s3.listObjectsV2(params).promise();

    return {
      success: true,
      files: result.Contents?.map((file) => ({
        key: file.Key,
        size: file.Size,
        lastModified: file.LastModified,
        url: `https://${process.env.AWS_S3_BUCKET}.s3.${process.env.AWS_REGION}.amazonaws.com/${file.Key}`,
      })) || [],
    };
  } catch (error) {
    console.error('❌ List Files Error:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Get file metadata from S3
 * @param {string} fileKey - S3 file key
 * @returns {Promise<Object>} - File metadata
 */
const getFileMetadata = async (fileKey) => {
  try {
    const params = {
      Bucket: process.env.AWS_S3_BUCKET,
      Key: fileKey,
    };

    const metadata = await s3.headObject(params).promise();

    return {
      success: true,
      metadata: {
        size: metadata.ContentLength,
        contentType: metadata.ContentType,
        lastModified: metadata.LastModified,
        etag: metadata.ETag,
      },
    };
  } catch (error) {
    console.error('❌ Metadata Error:', error);
    return { success: false, error: error.message };
  }
};

module.exports = {
  s3,
  uploadToS3,
  deleteFromS3,
  getSignedUrl,
  listFilesInFolder,
  getFileMetadata,
};
