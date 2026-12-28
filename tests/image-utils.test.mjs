import test from "node:test";
import assert from "node:assert/strict";
import { isOptimizableImageSrc } from "../src/lib/image-utils.js";

test("isOptimizableImageSrc returns true for local raster images", () => {
  assert.equal(isOptimizableImageSrc("/images/banner/lmi1.jpg"), true);
  assert.equal(isOptimizableImageSrc("/images/LMIbiru.png"), true);
  assert.equal(isOptimizableImageSrc("/images/banner/lmi3.png?v=2"), true);
});

test("isOptimizableImageSrc returns false for SVG, data URI, blob URI, and empty values", () => {
  assert.equal(isOptimizableImageSrc("/images/organizers/soundwave.svg"), false);
  assert.equal(isOptimizableImageSrc("data:image/png;base64,abc"), false);
  assert.equal(isOptimizableImageSrc("blob:https://event.lmizakat.id/123"), false);
  assert.equal(isOptimizableImageSrc(""), false);
  assert.equal(isOptimizableImageSrc(null), false);
  assert.equal(isOptimizableImageSrc("//cdn.example.com/a.jpg"), false);
  assert.equal(
    isOptimizableImageSrc("/api/events/1/poster/file?name=1765-abc.jpg"),
    false
  );
});

test("isOptimizableImageSrc allows configured remote hosts only", () => {
  assert.equal(
    isOptimizableImageSrc("https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1600"),
    true
  );
  assert.equal(
    isOptimizableImageSrc("https://event.lmizakat.id/uploads/cover.jpg"),
    true
  );
  assert.equal(
    isOptimizableImageSrc("https://example.com/random-cover.jpg"),
    false
  );
  assert.equal(
    isOptimizableImageSrc("http://event.lmizakat.id/uploads/cover.jpg"),
    false
  );
});
