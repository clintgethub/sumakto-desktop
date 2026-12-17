"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { pickCustomerDisplay, isSameSite } = require("../src/screens");

const d = (id, x, y = 0, width = 1366, height = 768) => ({ id, bounds: { x, y, width, height } });

test("one screen: no customer display", () => {
  const p = d(1, 0);
  assert.equal(pickCustomerDisplay([p], p), null);
});

test("second screen to the right is chosen", () => {
  const p = d(1, 0);
  const right = d(2, 1366);
  assert.equal(pickCustomerDisplay([p, right], p).id, 2);
});

test("second screen to the left is used when it is the only other one", () => {
  const p = d(1, 0);
  const left = d(2, -1024, 0, 1024, 768);
  assert.equal(pickCustomerDisplay([p, left], p).id, 2);
});

test("right screen preferred over left when three screens", () => {
  const p = d(1, 0);
  const left = d(2, -1366);
  const right = d(3, 1366);
  assert.equal(pickCustomerDisplay([left, p, right], p).id, 3);
});

test("isSameSite only accepts the Sumakto origin", () => {
  assert.equal(isSameSite("https://cssk-me.com/customer-display", "https://cssk-me.com"), true);
  assert.equal(isSameSite("https://evil.example/cssk-me.com", "https://cssk-me.com"), false);
  assert.equal(isSameSite("not a url", "https://cssk-me.com"), false);
});
