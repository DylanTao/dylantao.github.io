// Kept for the record (December 8, 2026): round one of the portfolio post's script, with the radio stepper's Back and Next.
// It left the live site when the post was rebuilt in round two; see ../README.md.
// The portfolio post's small hands (/blog/2026/build-your-portfolio-website/). Everything works
// without this file: the steps and depths are radio buttons, the prompts are plain text and the
// checklist ticks. This adds only:
//   - the username the reader types, shown in the browser address, the page and the prompts. It never
//     leaves the page: no request, no storage, no analytics event;
//   - Back and Next for the builder's four steps;
//   - a Copy button for each message to an agent;
//   - the checklist's ticks, kept in this browser's localStorage under one key.
// Motion lives in CSS, which already stops for reduced motion and the site's Pause motion.

export const USERNAME_PLACEHOLDER = "your-username";
export const CHECK_STORAGE_KEY = "portfolio-guide-checklist";

// GitHub usernames are letters, digits and single hyphens, at most 39 characters, and the address
// is lower case. Anything else the reader types is dropped as they type it.
export function cleanUsername(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-+/, "")
    .slice(0, 39);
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
  const input = root.querySelector("[data-pg-username]");
  if (!input) return;
  const targets = [...root.querySelectorAll("[data-pg-user]")];
  const update = () => {
    const clean = cleanUsername(input.value);
    if (clean !== input.value) {
      const at = Math.max(0, (input.selectionStart ?? clean.length) - (input.value.length - clean.length));
      input.value = clean;
      input.setSelectionRange?.(at, at);
    }
    const name = clean.replace(/-+$/, "") || USERNAME_PLACEHOLDER;
    targets.forEach((node) => {
      node.textContent = name;
    });
    root.classList.toggle("pg-has-username", Boolean(clean));
  };
  input.addEventListener("input", update);
  update();
}

function setupBuilder(builder) {
  const radios = [...builder.querySelectorAll('input[name="pg-step"]')];
  const nav = builder.querySelector("[data-pg-nav]");
  const prev = builder.querySelector("[data-pg-prev]");
  const next = builder.querySelector("[data-pg-next]");
  if (!radios.length || !nav || !prev || !next) return;
  const current = () =>
    Math.max(
      0,
      radios.findIndex((radio) => radio.checked)
    );
  const sync = () => {
    const index = current();
    prev.disabled = index === 0;
    next.disabled = index === radios.length - 1;
  };
  const go = (delta) => {
    const index = Math.min(radios.length - 1, Math.max(0, current() + delta));
    radios[index].checked = true;
    sync();
    // Keep focus on a live button: when Next runs out, hand focus to Back.
    if (document.activeElement?.disabled) (delta > 0 ? prev : next).focus();
  };
  prev.addEventListener("click", () => go(-1));
  next.addEventListener("click", () => go(1));
  radios.forEach((radio) => radio.addEventListener("change", sync));
  nav.hidden = false;
  sync();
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
        await clipboard.writeText(text.textContent.replace(/\s+/g, " ").trim());
        if (label) label.textContent = "Copied";
        button.classList.add("is-copied");
      } catch {
        if (label) label.textContent = "Select the text to copy";
      }
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (label) label.textContent = "Copy";
        button.classList.remove("is-copied");
      }, 2200);
    });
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
    root.querySelectorAll("[data-pg-builder]").forEach(setupBuilder);
    setupCopy(root, navigator.clipboard);
    setupChecklist(root, storage);
  }
}
