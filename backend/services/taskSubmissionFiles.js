import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";

export const MAX_SUBMISSION_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_SUBMISSION_FILES = 3;

const STORAGE_DIRECTORY = fileURLToPath(
  new URL("../storage/task-submissions/", import.meta.url)
);
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const FILE_TYPES = {
  ".pdf": {
    mimeType: "application/pdf",
    matches: (buffer) => buffer.subarray(0, 5).toString("ascii") === "%PDF-"
  },
  ".png": {
    mimeType: "image/png",
    matches: (buffer) =>
      buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  },
  ".jpg": {
    mimeType: "image/jpeg",
    matches: (buffer) => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  },
  ".jpeg": {
    mimeType: "image/jpeg",
    matches: (buffer) => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  },
  ".txt": {
    mimeType: "text/plain",
    matches: (buffer) => {
      if (buffer.includes(0)) return false;
      try {
        new TextDecoder("utf-8", { fatal: true }).decode(buffer);
        return true;
      } catch {
        return false;
      }
    }
  }
};

const getFilePolicy = (originalName, mimeType) => {
  const extension = path.extname(path.basename(String(originalName || ""))).toLowerCase();
  const policy = FILE_TYPES[extension];
  return policy && policy.mimeType === mimeType ? { extension, ...policy } : null;
};

export const validateSubmissionFile = (file) => {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw Object.assign(new Error("Each attachment must be a valid uploaded file"), {
      statusCode: 400
    });
  }
  if (file.size > MAX_SUBMISSION_FILE_BYTES) {
    throw Object.assign(new Error("Attachments must be 5 MB or smaller"), {
      statusCode: 413
    });
  }

  const policy = getFilePolicy(file.originalname, file.mimetype);
  if (!policy || !policy.matches(file.buffer)) {
    throw Object.assign(
      new Error("Attachments must be valid PDF, PNG, JPEG, or UTF-8 text files"),
      { statusCode: 415 }
    );
  }

  const name = path
    .basename(String(file.originalname).replace(/\\/g, "/"))
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .slice(0, 255);
  if (!name) {
    throw Object.assign(new Error("Attachment filename is invalid"), {
      statusCode: 400
    });
  }

  return { extension: policy.extension, mimeType: policy.mimeType, name };
};

export const toPublicSubmissionFile = (file) => ({
  id: file.id,
  name: file.name,
  size: file.size,
  mimeType: file.mimeType
});

export const storeSubmissionFiles = async (files) => {
  const validatedFiles = files.map((file) => ({
    file,
    ...validateSubmissionFile(file)
  }));
  if (validatedFiles.length === 0) return [];

  await mkdir(STORAGE_DIRECTORY, { recursive: true });
  const storedFiles = [];
  try {
    for (const { file, extension, mimeType, name } of validatedFiles) {
      const id = randomUUID();
      const storedName = `${id}${extension}`;
      await writeFile(path.join(STORAGE_DIRECTORY, storedName), file.buffer, {
        flag: "wx"
      });
      storedFiles.push({ id, name, size: file.size, mimeType, storedName });
    }
    return storedFiles;
  } catch (error) {
    await deleteStoredSubmissionFiles(storedFiles);
    throw error;
  }
};

export const deleteStoredSubmissionFiles = async (files) => {
  const results = await Promise.allSettled(
    files.map((file) => unlink(getStoredSubmissionFilePath(file.storedName)))
  );
  const failure = results.find(
    (result) => result.status === "rejected" && result.reason?.code !== "ENOENT"
  );
  if (failure) throw failure.reason;
};

export const getStoredSubmissionFilePath = (storedName) => {
  const match = /^(.+)(\.(?:pdf|png|jpe?g|txt))$/i.exec(String(storedName || ""));
  if (!match || !UUID_PATTERN.test(match[1])) {
    throw new Error("Stored attachment reference is invalid");
  }
  return path.join(STORAGE_DIRECTORY, `${match[1]}${match[2].toLowerCase()}`);
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_SUBMISSION_FILE_BYTES,
    files: MAX_SUBMISSION_FILES,
    fields: 4,
    fieldSize: 4096
  },
  fileFilter: (_req, file, callback) => {
    if (!getFilePolicy(file.originalname, file.mimetype)) {
      return callback(
        Object.assign(
          new Error("Attachments must be PDF, PNG, JPEG, or UTF-8 text files"),
          { statusCode: 415 }
        )
      );
    }
    return callback(null, true);
  }
});

export const acceptTaskSubmissionFiles = (req, res, next) => {
  upload.array("attachments", MAX_SUBMISSION_FILES)(req, res, (error) => {
    if (!error) return next();
    const status =
      error.code === "LIMIT_FILE_SIZE"
        ? 413
        : error.statusCode || (error instanceof multer.MulterError ? 400 : 500);
    if (status === 500) {
      console.error("Task attachment upload failed:", error.message);
    }
    return res.status(status).json({
      success: false,
      message:
        status === 413
          ? "Attachments must be 5 MB or smaller"
          : status === 400
            ? "Upload no more than 3 attachments"
            : error.message
    });
  });
};
