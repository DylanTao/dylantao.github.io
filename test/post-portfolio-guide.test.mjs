import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  addressName,
  checkUsername,
  messageText,
  readTicks,
  writeTicks,
  CHECK_STORAGE_KEY,
  USERNAME_PLACEHOLDER,
} from "../assets/js/post-portfolio-guide.mjs";

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    map,
  };
}

test("a username follows GitHub's rule, and a refused one says why", () => {
  assert.deepEqual(checkUsername("ada-lovelace"), { ok: true, reason: "" });
  assert.equal(checkUsername("Ada").ok, true);
  assert.equal(checkUsername("a".repeat(39)).ok, true);
  assert.deepEqual(checkUsername(""), { ok: false, reason: "" });
  assert.match(checkUsername("a".repeat(40)).reason, /39/);
  assert.match(checkUsername("Sirui Tao").reason, /a space/);
  assert.match(checkUsername("ada_lovelace").reason, /“_”/);
  assert.match(checkUsername("<script>").reason, /“<”/);
  assert.match(checkUsername("-ada").reason, /start or end/);
  assert.match(checkUsername("ada-").reason, /start or end/);
  assert.match(checkUsername("ada--lovelace").reason, /two hyphens/);
  assert.equal(checkUsername(undefined).ok, false);
});

test("the address is the lower-case name, or the placeholder when GitHub would refuse it", () => {
  assert.equal(addressName("Ada-Lovelace"), "ada-lovelace");
  assert.equal(addressName("ada--lovelace"), USERNAME_PLACEHOLDER);
  assert.equal(addressName(""), USERNAME_PLACEHOLDER);
  assert.equal(USERNAME_PLACEHOLDER, "your-username");
});

test("a copied message folds whitespace and writes each blank as [what goes there]", () => {
  const slot = { dataset: { pgSlot: "your name" }, textContent: "your name" };
  const node = {
    cloneNode: () => ({
      querySelectorAll: () => [slot],
      get textContent() {
        return `My name   is\n ${slot.textContent}.`;
      },
    }),
  };
  assert.equal(messageText(node), "My name is [your name].");
});

test("checklist ticks round-trip through storage and clear to nothing", () => {
  const storage = memoryStorage();
  assert.deepEqual(readTicks(storage), []);
  writeTicks(storage, ["agent", "repo"]);
  assert.deepEqual(readTicks(storage), ["agent", "repo"]);
  writeTicks(storage, []);
  assert.equal(storage.map.has(CHECK_STORAGE_KEY), false);
});

test("bad or blocked storage never throws", () => {
  const storage = memoryStorage();
  storage.setItem(CHECK_STORAGE_KEY, "{not json");
  assert.deepEqual(readTicks(storage), []);
  storage.setItem(CHECK_STORAGE_KEY, JSON.stringify([1, "page", null]));
  assert.deepEqual(readTicks(storage), ["page"]);
  const blocked = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
    removeItem() {
      throw new Error("blocked");
    },
  };
  assert.deepEqual(readTicks(blocked), []);
  assert.doesNotThrow(() => writeTicks(blocked, ["agent"]));
  assert.deepEqual(readTicks(null), []);
});

test("the post keeps its hooks, its headings and its promises", () => {
  const post = readFileSync(new URL("../_posts/2026-12-07-build-your-portfolio-website.md", import.meta.url), "utf8");
  for (const hook of ["data-pg-machine", "data-pg-username", "data-pg-checklist", "data-pg-prompt", "post-portfolio-guide.mjs"]) {
    assert.ok(post.includes(hook), `missing ${hook}`);
  }
  for (const id of ["{#get-an-agent}", "{#make-a-github-account}", "{#put-a-first-page-online}", "{#tell-your-story}"]) {
    assert.ok(post.includes(id), `missing heading id ${id}`);
  }
  assert.match(post, /permalink: \/blog\/2026\/build-your-portfolio-website\//);
  assert.match(post, /og_image: \/assets\/img\/share\/build-your-portfolio-website-1200x630\.jpg/);
  assert.match(post, /Nothing is sent anywhere/);
  // A too-long paste must reach the validator intact, never become a different valid address.
  assert.doesNotMatch(post, /<input[^>]*maxlength[^>]*data-pg-username/);
  assert.doesNotMatch(post, /https:\/\/username\.github\.io/);
  assert.match(post, /#user-data-on-githubcom/);
  assert.match(post, /kept in this browser only/);
  assert.match(post, /December 7, 2026/);
  // Each of the four steps has its picture, and each message to an agent says what success looks like.
  assert.equal((post.match(/class="pg-panel"/g) || []).length, 4);
  assert.equal((post.match(/class="pg-prompt"/g) || []).length, 4);
  assert.equal((post.match(/class="pg-worked"/g) || []).length, 4);
  assert.match(post, /If you see a 404 page instead/);
  // Every figure says what to notice.
  for (const n of [1, 2, 3]) assert.match(post, new RegExp(`<b>Figure ${n}\\.</b>`));
});

test("round three: each step reads heading, picture, text; nothing asks for typing without the field", () => {
  const post = readFileSync(new URL("../_posts/2026-12-07-build-your-portfolio-website.md", import.meta.url), "utf8");
  for (const id of ["get-an-agent", "make-a-github-account", "put-a-first-page-online", "tell-your-story"]) {
    assert.match(post, new RegExp(`\{#${id}\}\r?\n\r?\n<figure class="pg-panel"`), `the picture for ${id} follows its heading`);
  }
  // The request to type a username is hidden until the script shows the field it asks you to use.
  assert.match(post, /<span data-pg-name-ask hidden> Type the username/);
  // Figure 1 shows the project's own picture; Figure 3's captures open whole with the site's zoom.
  assert.match(post, /include figures\/designweaver-teaser\.svg/);
  assert.equal((post.match(/data-zoomable/g) || []).length, 3);
});

test("posts whose description reads as a label do not show it as a deck", () => {
  for (const name of [
    "2026-05-13-prototyping-to-understand-humans.md",
    "2026-05-20-science-communication-is-kindness.md",
    "2026-05-23-website-redesign-ai-agent.md",
    "2026-07-05-specialists-generalists-ai-distributed-cognition.md",
    "2026-07-05-technical-papers-i-want-to-remember.md",
  ]) {
    const text = readFileSync(new URL(`../_posts/${name}`, import.meta.url), "utf8");
    assert.match(text.split(/^---\s*$/m)[1], /^deck: false$/m, name);
  }
});

test("Figure 3's captures open as plain links, and step 1's reply says it is an example", () => {
  const post = readFileSync(new URL("../_posts/2026-12-07-build-your-portfolio-website.md", import.meta.url), "utf8");
  assert.equal((post.match(/<a class="pg-depths-open" href=/g) || []).length, 3);
  assert.match(post, /An example reply/);
});
