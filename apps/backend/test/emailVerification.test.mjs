import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { sign, verify } from "hono/jwt";
import {
  createVerificationToken,
  readVerificationToken,
} from "../src/utils/emailVerification.ts";

const SECRET = "test-secret";
const user = { id: "u1", email: "you@example.com" };

test("a link confirms the account and address it was made for", async () => {
  const token = await createVerificationToken(SECRET, user);

  assert.deepEqual(await readVerificationToken(SECRET, token), {
    userId: "u1",
    email: "you@example.com",
  });
});

test("a link stops working after 24 hours", async (t) => {
  t.after(() => mock.timers.reset());
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const token = await createVerificationToken(SECRET, user);

  mock.timers.tick(23 * 60 * 60 * 1000);
  assert.notEqual(await readVerificationToken(SECRET, token), null);

  mock.timers.tick(2 * 60 * 60 * 1000);
  assert.equal(await readVerificationToken(SECRET, token), null);
});

test("changed links and links signed with another secret are rejected", async () => {
  const token = await createVerificationToken(SECRET, user);

  assert.equal(await readVerificationToken(SECRET, `${token}x`), null);
  assert.equal(await readVerificationToken("other-secret", token), null);
  assert.equal(await readVerificationToken(SECRET, "not-a-token"), null);
});

test("login tokens and email links can't be swapped", async () => {
  const link = await createVerificationToken(SECRET, user);
  await assert.rejects(verify(link, SECRET, "HS256"));

  const login = await sign({ ...user, userId: user.id }, SECRET);
  assert.equal(await readVerificationToken(SECRET, login), null);
});
