#!/usr/bin/env node
/**
 * Signaling relay smoke test — run against `npm run signaling:dev`
 * (or any deployed URL via SIGNALING_URL=...). Uses Node's built-in
 * WebSocket (Node ≥ 22), no dependencies.
 *
 * Verifies: topic fan-out + client count, topic isolation, ping/pong,
 * unsubscribe.
 */
const URL_BASE = process.env.SIGNALING_URL ?? "ws://localhost:8787";
const TIMEOUT = 2000;
const SETTLE = 200; // let the server process subscribe/unsubscribe frames

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failures = 0;
function check(ok, label) {
  console.log(`${ok ? "✓" : "✗"} ${label}`);
  if (!ok) failures++;
}

function connect(name) {
  return new Promise((resolve, reject) => {
    const origin = process.env.SIGNALING_ORIGIN;
    const ws = origin ? new WebSocket(URL_BASE, { headers: { Origin: origin } }) : new WebSocket(URL_BASE);
    const inbox = [];
    const waiters = [];
    ws.addEventListener("message", (e) => {
      const msg = JSON.parse(e.data);
      const waiter = waiters.shift();
      if (waiter) waiter(msg);
      else inbox.push(msg);
    });
    ws.addEventListener("error", () => reject(new Error(`${name}: connection error`)));
    ws.addEventListener("open", () =>
      resolve({
        name,
        send: (m) => ws.send(JSON.stringify(m)),
        /** Next message, or rejects after timeoutMs (used for "expect none"). */
        next: (timeoutMs = TIMEOUT) =>
          new Promise((res, rej) => {
            if (inbox.length > 0) return res(inbox.shift());
            const t = setTimeout(
              () => {
                waiters.splice(waiters.indexOf(receive), 1);
                rej(new Error(`${name}: timed out waiting for message`));
              },
              timeoutMs
            );
            const receive = (m) => {
              clearTimeout(t);
              res(m);
            };
            waiters.push(receive);
          }),
        close: () => ws.close(),
      })
    );
  });
}

const expectSilence = async (client, label) => {
  try {
    await client.next(500);
    check(false, label);
  } catch {
    check(true, label);
  }
};

const a = await connect("A");
const b = await connect("B");

a.send({ type: "subscribe", topics: ["testroom0001"] });
b.send({ type: "subscribe", topics: ["testroom0001"] });
await sleep(SETTLE);

a.send({ type: "publish", topic: "testroom0001", data: { type: "announce", from: "A" } });
const gotA = await a.next();
const gotB = await b.next();
check(gotA.type === "publish" && gotB.type === "publish", "publish reaches both subscribers");
check(gotA.clients === 2 && gotB.clients === 2, "clients count = 2 subscribers");
check(gotA.data?.from === "A" && gotB.data?.from === "A", "data payload intact");

const c = await connect("C");
c.send({ type: "subscribe", topics: ["testroom0002"] });
await sleep(SETTLE);
a.send({ type: "publish", topic: "testroom0001", data: { type: "announce", from: "A2" } });
await a.next();
await b.next(); // B is still subscribed — consume its copy so the later silence check starts clean
await expectSilence(c, "other-topic subscriber stays silent");

a.send({ type: "ping" });
const pong = await a.next();
check(pong.type === "pong", "ping → pong");

b.send({ type: "unsubscribe", topics: ["testroom0001"] });
await sleep(SETTLE);
a.send({ type: "publish", topic: "testroom0001", data: { type: "announce", from: "A3" } });
const gotA2 = await a.next();
check(gotA2.clients === 1, "clients count drops after unsubscribe");
await expectSilence(b, "unsubscribed client receives nothing");

a.close();
b.close();
c.close();

if (failures > 0) {
  console.error(`\n${failures} check(s) FAILED`);
  process.exit(1);
}
console.log("\nAll signaling checks passed.");
