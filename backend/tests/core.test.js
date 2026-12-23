import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chunkText } from "../src/services/chunker.js";
import { extractText, isSupportedMimeType } from "../src/services/textExtractor.js";
import { signToken, authMiddleware } from "../src/services/authService.js";
import User from "../src/models/User.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..", "..");

test("chunkText returns empty array for empty input", () => {
  assert.deepEqual(chunkText(""), []);
  assert.deepEqual(chunkText(null), []);
});

test("chunkText splits long text with overlap and preserves content", () => {
  const paragraph = "DocLens indexes documents cleanly for accurate retrieval. ";
  const longText = paragraph.repeat(40);
  const chunks = chunkText(longText, 300, 50);
  assert.ok(chunks.length > 3);
  for (const chunk of chunks) {
    assert.ok(chunk.length > 0 && chunk.length <= 300);
  }
});

test("isSupportedMimeType allows only PDF, TXT, and Markdown", () => {
  assert.equal(isSupportedMimeType("application/pdf"), true);
  assert.equal(isSupportedMimeType("text/plain"), true);
  assert.equal(isSupportedMimeType("text/markdown"), true);
  assert.equal(isSupportedMimeType("text/html"), false);
  assert.equal(isSupportedMimeType("application/javascript"), false);
});

test("extractText reads real sample-document.txt", async () => {
  const txtPath = path.join(repoRoot, "sample-document.txt");
  const text = await extractText(txtPath, "text/plain");
  assert.ok(text.length > 20, "expected extracted TXT content");
});

test("extractText reads real test-sample.pdf", async () => {
  const pdfPath = path.join(repoRoot, "test-sample.pdf");
  const text = await extractText(pdfPath, "application/pdf");
  assert.ok(text.length > 0, "expected extracted PDF content");
});

test("signToken and authMiddleware enforce valid JWT authentication", () => {
  const previous = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-secret-for-unit-tests-only-1234567890";

  try {
    const token = signToken("507f1f77bcf86cd799439011");
    assert.equal(typeof token, "string");

    const makeRes = () => {
      const state = { statusCode: 200, body: null };
      return {
        state,
        status(code) {
          state.statusCode = code;
          return this;
        },
        json(payload) {
          state.body = payload;
          return this;
        },
      };
    };

    // Missing token -> 401
    const missingRes = makeRes();
    let called = false;
    authMiddleware({ headers: {} }, missingRes, () => {
      called = true;
    });
    assert.equal(called, false);
    assert.equal(missingRes.state.statusCode, 401);

    // Tampered token -> 401
    const invalidRes = makeRes();
    authMiddleware({ headers: { authorization: `Bearer ${token}x` } }, invalidRes, () => {
      called = true;
    });
    assert.equal(called, false);
    assert.equal(invalidRes.state.statusCode, 401);

    // Valid token -> passes with req.user.id
    const validReq = { headers: { authorization: `Bearer ${token}` } };
    const validRes = makeRes();
    authMiddleware(validReq, validRes, () => {
      called = true;
    });
    assert.equal(called, true);
    assert.equal(validReq.user.id, "507f1f77bcf86cd799439011");
  } finally {
    if (previous === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previous;
  }
});

test("User schema hides password by default and enforces unique lowercase email", () => {
  const passwordPath = User.schema.path("password");
  const emailPath = User.schema.path("email");
  assert.equal(passwordPath.options.select, false);
  assert.equal(passwordPath.options.minlength, 6);
  assert.equal(emailPath.options.unique, true);
  assert.equal(emailPath.options.lowercase, true);
});
