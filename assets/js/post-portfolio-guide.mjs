// The portfolio post's small hands (/blog/2026/build-your-portfolio-website/). Everything can be read
// without this file: the pictures are drawn in the page, the messages are plain text and the
// checklist ticks. This adds only:
//   - the username field in Figure 2 (hidden without this file, since it could do nothing). What the
//     reader types fills the stations, the four step pictures and the messages. It never leaves the
//     page: no request, no storage, no analytics event. A name GitHub would refuse is not shown, and
//     the field says why;
//   - a "Copy message" button for each message to an agent; a blank is copied as [what goes there];
//   - the checklist's ticks, kept in this browser's localStorage under one key.
// Round one's radio stepper (Back and Next) is archived in
// artwork/concepts/looks/2026-12-08-portfolio-post-norman/code/.

export const USERNAME_PLACEHOLDER = "your-username";
export const CHECK_STORAGE_KEY = "portfolio-guide-checklist";
export const USERNAME_HINT = "Letters, numbers and single hyphens, up to 39.";

// GitHub's rule for a username, as its documentation states it (checked December 8, 2026):
// letters, digits and dashes only; no dash at the start or the end; never two dashes in a row;
// at most 39 characters.
// https://docs.github.com/en/enterprise-cloud@latest/admin/managing-iam/iam-configuration-reference/username-considerations-for-external-authentication
// Returns { ok, reason }; reason is a plain sentence for the reader when the name is refused.
export function checkUsername(value) {
  const name = String(value ?? "");
  if (!name) return { ok: false, reason: "" };
  if (name.length > 39) return { ok: false, reason: "That is longer than 39 characters, GitHub's limit." };
  const bad = name.match(/[^A-Za-z0-9-]/);
  if (bad) {
    const shown = bad[0] === " " ? "a space" : `“${bad[0]}”`;
    return { ok: false, reason: `GitHub usernames use only letters, numbers and hyphens, so ${shown} will not work.` };
  }
  if (name.startsWith("-") || name.endsWith("-")) return { ok: false, reason: "A GitHub username cannot start or end with a hyphen." };
  if (name.includes("--")) return { ok: false, reason: "A GitHub username cannot have two hyphens in a row." };
  return { ok: true, reason: "" };
}

// The address part of a username: web addresses are lower case. A refused name shows the placeholder.
export function addressName(value) {
  return checkUsername(value).ok ? String(value).toLowerCase() : USERNAME_PLACEHOLDER;
}

// A message's text as it should be pasted: whitespace folded, each blank written as [what goes there].
export function messageText(node) {
  const copy = node.cloneNode(true);
  copy.querySelectorAll("[data-pg-slot]").forEach((slot) => {
    slot.textContent = `[${slot.dataset.pgSlot}]`;
  });
  return copy.textContent.replace(/\s+/g, " ").trim();
}

export function readTicks(storage) {
  try {
    const parsed = JSON.parse(storage?.getItem(CHECK_STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((key) => typeof key === "string") : [];
  } catch {
    return [];
  }
}

export function writeTicks(storage, keys) {
  try {
    if (keys.length) storage?.setItem(CHECK_STORAGE_KEY, JSON.stringify(keys));
    else storage?.removeItem(CHECK_STORAGE_KEY);
  } catch {
    // Storage can be blocked; the ticks then last as long as the page.
  }
}

function setupUsername(root) {
  const field = root.querySelector("[data-pg-name]");
  const input = root.querySelector("[data-pg-username]");
  const help = root.querySelector("[data-pg-name-help]");
  if (!field || !input) return;
  const lower = [...root.querySelectorAll("[data-pg-user]")];
  const raw = [...root.querySelectorAll("[data-pg-user-raw]")];
  const update = () => {
    const value = input.value.trim();
    const { ok, reason } = checkUsername(value);
    lower.forEach((node) => {
      node.textContent = addressName(value);
    });
    raw.forEach((node) => {
      node.textContent = ok ? value : USERNAME_PLACEHOLDER;
    });
    root.classList.toggle("pg-has-username", ok);
    input.setAttribute("aria-invalid", String(Boolean(value) && !ok));
    field.classList.toggle("is-invalid", Boolean(value) && !ok);
    if (help) help.textContent = reason || USERNAME_HINT;
  };
  input.addEventListener("input", update);
  field.hidden = false;
  // The sentence that asks for a username shows only with the field it asks you to use.
  root.querySelectorAll("[data-pg-name-ask]").forEach((node) => {
    node.hidden = false;
  });
  update();
}

function setupCopy(root, clipboard) {
  root.querySelectorAll("[data-pg-prompt]").forEach((prompt) => {
    const button = prompt.querySelector("[data-pg-copy]");
    const text = prompt.querySelector(".pg-prompt-text");
    if (!button || !text || !clipboard?.writeText) return;
    const label = button.querySelector("span");
    let timer = 0;
    button.hidden = false;
    button.setAttribute("aria-live", "polite");
    button.addEventListener("click", async () => {
      try {
        await clipboard.writeText(messageText(text));
        if (label) label.textContent = "Copied";
        button.classList.add("is-copied");
      } catch {
        if (label) label.textContent = "Select the text to copy";
      }
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (label) label.textContent = "Copy message";
        button.classList.remove("is-copied");
      }, 2200);
    });
  });
}

// Figure 3's captures open whole with the site's own image zoom (medium-zoom, loaded by the layout).
// It answers clicks only, so each picture also becomes a button that Enter or Space opens, and focus
// comes back to it when the zoom closes. Without the zoom script nothing here changes.
function setupZoom(root) {
  const pictures = [...root.querySelectorAll(".pg-depths img[data-zoomable]")];
  if (!pictures.length || typeof window.mediumZoom !== "function") return;
  pictures.forEach((img) => {
    img.tabIndex = 0;
    img.setAttribute("role", "button");
    img.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      img.click();
    });
    img.addEventListener("medium-zoom:closed", () => img.focus({ preventScroll: true }));
  });
  root.querySelectorAll("[data-pg-zoom-hint]").forEach((node) => {
    node.hidden = false;
  });
}

function setupChecklist(root, storage) {
  const list = root.querySelector("[data-pg-checklist]");
  if (!list) return;
  const boxes = [...list.querySelectorAll("[data-pg-check]")];
  const foot = list.querySelector("[data-pg-check-foot]");
  const count = list.querySelector("[data-pg-check-count]");
  const reset = list.querySelector("[data-pg-check-reset]");
  const saved = new Set(readTicks(storage));
  boxes.forEach((box) => {
    box.checked = saved.has(box.dataset.pgCheck);
  });
  const sync = () => {
    const done = boxes.filter((box) => box.checked);
    if (count) count.textContent = done.length === boxes.length ? `All ${boxes.length} done.` : `${done.length} of ${boxes.length} done.`;
    if (reset) reset.hidden = !done.length;
  };
  boxes.forEach((box) =>
    box.addEventListener("change", () => {
      writeTicks(
        storage,
        boxes.filter((item) => item.checked).map((item) => item.dataset.pgCheck)
      );
      sync();
    })
  );
  reset?.addEventListener("click", () => {
    boxes.forEach((box) => {
      box.checked = false;
    });
    writeTicks(storage, []);
    sync();
    boxes[0]?.focus();
  });
  if (foot) foot.hidden = false;
  sync();
}

if (typeof document !== "undefined") {
  const root = document.querySelector("#markdown-content");
  if (root) {
    let storage = null;
    try {
      storage = window.localStorage;
    } catch {
      storage = null;
    }
    setupUsername(root);
    setupCopy(root, navigator.clipboard);
    setupChecklist(root, storage);
    if (document.readyState === "complete") setupZoom(root);
    else window.addEventListener("load", () => setupZoom(root), { once: true });
  }
}
