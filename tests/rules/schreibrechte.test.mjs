// Tests für firestore.rules: Schreibrecht pro Mitglied (members/<adresse>.write), vom Owner schaltbar.
// Start: npm run test:rules (siehe TESTS.md). Nur Platzhalter-Adressen (example.com) – Repo ist öffentlich.

import { readFileSync } from "node:fs";
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from "@firebase/rules-unit-testing";
import firebase from "firebase/compat/app";
import "firebase/compat/firestore";

const { FieldValue } = firebase.firestore;
firebase.firestore.setLogLevel("silent");

const PROJECT_ID = "demo-kraft-inventar";
const OWNER = "owner@example.com";
const OWNER2 = "owner2@example.com";
const WRITER = "writer@example.com";
const READER = "reader@example.com"; // neu in der Konsole eingetragen, ohne write
const OUTSIDER = "mallory@example.com";

let testEnv;
const as = (email) => testEnv.authenticatedContext(email.split("@")[0], { email, email_verified: true }).firestore();
const seed = (fn) => testEnv.withSecurityRulesDisabled(async (ctx) => fn(ctx.firestore()));
const validItem = () => ({ name: "Nudeln", qty: 2, unit: "Packung", updatedAt: FieldValue.serverTimestamp() });

describe("firestore.rules: Schreibrecht pro Mitglied", function () {
  this.timeout(20000);

  before(async () => {
    const host = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
    const [h, p] = host.split(":");
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: { rules: readFileSync(new URL("../../firestore.rules", import.meta.url), "utf8"), host: h, port: Number(p) },
    });
  });
  after(async () => { if (testEnv) await testEnv.cleanup(); });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seed(async (db) => {
      await db.doc(`members/${OWNER}`).set({ role: "owner", name: "Marco" });
      await db.doc(`members/${OWNER2}`).set({ role: "owner", name: "Zweit" });
      await db.doc(`members/${WRITER}`).set({ name: "Sandra", write: true });
      await db.doc(`members/${READER}`).set({ name: "Jonas" });
      await db.doc("containers/keller").set({ name: "Keller" });
      await db.doc("containers/keller/items/reis").set({ name: "Reis", qty: 1, unit: "Packung" });
    });
  });

  describe("Schreiben in containers/**", () => {
    it("ohne Feld write: nur lesen (Standard für neue Mitglieder)", async () => {
      const db = as(READER);
      await assertSucceeds(db.doc("containers/keller/items/reis").get());
      await assertSucceeds(db.collectionGroup("items").get());
      await assertFails(db.doc("containers/keller/items/nudeln").set(validItem()));
      await assertFails(db.doc("containers/keller/items/reis").update({ qty: 5 }));
      await assertFails(db.doc("containers/keller/items/reis").delete());
      await assertFails(db.doc("containers/garage").set({ name: "Garage" }));
      await assertFails(db.doc("containers/keller").delete());
    });
    it("write: true → darf ändern", async () => {
      const db = as(WRITER);
      await assertSucceeds(db.doc("containers/keller/items/nudeln").set(validItem()));
      await assertSucceeds(db.doc("containers/keller/items/reis").delete());
      await assertSucceeds(db.doc("containers/garage").set({ name: "Garage" }));
    });
    it('nur write === true zählt (nicht "true", 1, "ja")', async () => {
      for (const write of ["true", 1, "ja", false, null]) {
        await seed((db) => db.doc(`members/${READER}`).set({ name: "Jonas", write }));
        await assertFails(as(READER).doc("containers/keller/items/nudeln").set(validItem()), String(write));
      }
    });
    it("Sperre gilt auch mit Schreibrecht; Owner schreibt immer (auch ohne write)", async () => {
      await seed((db) => db.doc("settings/lock").set({ locked: true }));
      await assertFails(as(WRITER).doc("containers/keller/items/nudeln").set(validItem()));
      await assertSucceeds(as(OWNER).doc("containers/keller/items/nudeln").set(validItem()));
    });
  });

  describe("Owner schaltet Schreibrecht", () => {
    it("Owner listet und liest alle Mitglieder", async () => {
      const db = as(OWNER);
      const snap = await assertSucceeds(db.collection("members").get());
      if (snap.size !== 4) throw new Error(`erwartet 4, bekommen ${snap.size}`);
      await assertSucceeds(db.doc(`members/${READER}`).get());
    });
    it("Owner gibt Schreibrecht und entzieht es wieder – wirkt sofort", async () => {
      const db = as(OWNER);
      await assertSucceeds(db.doc(`members/${READER}`).update({ write: true }));
      await assertSucceeds(as(READER).doc("containers/keller/items/nudeln").set(validItem()));
      await assertSucceeds(db.doc(`members/${READER}`).update({ write: false }));
      await assertFails(as(READER).doc("containers/keller/items/reis").update({ qty: 3 }));
      await assertSucceeds(db.doc(`members/${WRITER}`).set({ write: false }, { merge: true }));
    });
    it("Owner darf nur write (bool) ändern, nichts anderes", async () => {
      const db = as(OWNER);
      await assertFails(db.doc(`members/${READER}`).update({ write: "true" }));
      await assertFails(db.doc(`members/${READER}`).update({ write: true, role: "owner" }));
      await assertFails(db.doc(`members/${READER}`).update({ role: "owner" }));
      await assertFails(db.doc(`members/${READER}`).update({ name: "Anders" }));
      await assertFails(db.doc(`members/${READER}`).set({ write: true })); // würde name löschen
      await assertFails(db.doc(`members/${READER}`).update({ write: FieldValue.delete() }));
    });
    it("Owner kann keine Mitglieder anlegen/löschen und keine Owner-Einträge schalten", async () => {
      const db = as(OWNER);
      await assertFails(db.doc("members/neu@example.com").set({ name: "Neu", write: true }));
      await assertFails(db.doc(`members/${READER}`).delete());
      await assertFails(db.doc(`members/${OWNER2}`).update({ write: false }));
      await assertFails(db.doc(`members/${OWNER}`).update({ write: true }));
    });
    it("Mitglieder (auch mit Schreibrecht) können Schreibrechte nicht ändern oder auflisten", async () => {
      await assertFails(as(READER).doc(`members/${READER}`).update({ write: true }));
      await assertFails(as(WRITER).doc(`members/${READER}`).update({ write: true }));
      await assertFails(as(WRITER).doc(`members/${WRITER}`).update({ write: false }));
      await assertFails(as(WRITER).collection("members").get());
      await assertFails(as(WRITER).doc(`members/${READER}`).get());
    });
    it("Fremde: nichts", async () => {
      await assertFails(as(OUTSIDER).doc(`members/${READER}`).update({ write: true }));
      await assertFails(as(OUTSIDER).collection("members").get());
    });
  });
});
