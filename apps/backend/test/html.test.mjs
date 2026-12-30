import assert from "node:assert/strict";
import { test } from "node:test";
import { escapeHtml } from "../src/utils/html.ts";

test("normal names and URLs are unchanged", () => {
  assert.equal(escapeHtml("My Site 🚀"), "My Site 🚀");
  assert.equal(
    escapeHtml("https://example.com/health?id=1"),
    "https://example.com/health?id=1",
  );
});

test("HTML in a monitor name is shown as text", () => {
  assert.equal(
    escapeHtml('<a href="https://evil.example">Click</a>'),
    "&lt;a href=&quot;https://evil.example&quot;&gt;Click&lt;/a&gt;",
  );
});

test("quotes can't break out of a link's href", () => {
  assert.equal(escapeHtml(`x" y='z'`), "x&quot; y=&#39;z&#39;");
});

test("& is escaped once, so URL parameters survive", () => {
  assert.equal(escapeHtml("?a=1&copy=2"), "?a=1&amp;copy=2");
  assert.equal(escapeHtml("&lt;"), "&amp;lt;");
});
