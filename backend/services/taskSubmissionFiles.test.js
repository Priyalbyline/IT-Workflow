import assert from "node:assert/strict";
import test from "node:test";
import { validateSubmissionFile } from "./taskSubmissionFiles.js";

test("validates PDF, image, and UTF-8 text attachment signatures", () => {
  const files = [
    {
      originalname: "work.pdf",
      mimetype: "application/pdf",
      buffer: Buffer.from("%PDF-1.7\n"),
      size: 9
    },
    {
      originalname: "diagram.png",
      mimetype: "image/png",
      buffer: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      size: 8
    },
    {
      originalname: "notes.txt",
      mimetype: "text/plain",
      buffer: Buffer.from("UTF-8 notes"),
      size: 11
    }
  ];

  for (const file of files) {
    assert.equal(validateSubmissionFile(file).name, file.originalname);
  }
});

test("rejects mismatched types, invalid signatures, and oversized attachments", () => {
  assert.throws(
    () =>
      validateSubmissionFile({
        originalname: "report.pdf",
        mimetype: "application/pdf",
        buffer: Buffer.from("<html>not a PDF</html>"),
        size: 21
      }),
    { statusCode: 415 }
  );
  assert.throws(
    () =>
      validateSubmissionFile({
        originalname: "notes.txt",
        mimetype: "text/plain",
        buffer: Buffer.from([0xff, 0x00]),
        size: 2
      }),
    { statusCode: 415 }
  );
  assert.throws(
    () =>
      validateSubmissionFile({
        originalname: "large.pdf",
        mimetype: "application/pdf",
        buffer: Buffer.alloc(1),
        size: 5 * 1024 * 1024 + 1
      }),
    { statusCode: 413 }
  );
});
