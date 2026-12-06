/**
 * Keepr — application logic.
 *
 * Plain ES modules, no bundler. Firebase is loaded from the CDN.
 * Data model: users/{uid}/notes/{noteId}
 *   { title, body, labels[], color, pinned, archived, trashed, createdAt, updatedAt }
 */
import { auth, db, isConfigured } from "./firebase-config.js";
import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile,
  sendPasswordResetEmail,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
  writeBatch,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ------------------------------------------------------------------ *
 * Small helpers
 * ------------------------------------------------------------------ */
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const ICONS = {
  search:
    '<path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l4.99 4.99 1.42-1.42-4.91-5.07zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>',
  note:
    '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/>',
  archive:
    '<path d="M20.54 5.23l-1.39-1.68A1.99 1.99 0 0 0 17.56 3H6.44c-.47 0-.88.21-1.17.55L3.88 5.23A1.99 1.99 0 0 0 3.4 6.5V19a2 2 0 0 0 2 2h13.2a2 2 0 0 0 2-2V6.5c0-.48-.17-.93-.46-1.27zM12 17.5L6.5 12H10v-2h4v2h3.5L12 17.5zM5.12 5l.81-1h12l.94 1H5.12z"/>',
  unarchive:
    '<path d="M20.55 5.22l-1.39-1.68A1.99 1.99 0 0 0 17.56 3H6.44c-.47 0-.88.21-1.17.55L3.88 5.22A1.99 1.99 0 0 0 3.4 6.5V19a2 2 0 0 0 2 2h13.2a2 2 0 0 0 2-2V6.5c0-.48-.17-.93-.45-1.28zM12 9.5l5.5 5.5H14v2h-4v-2H6.5L12 9.5zM5.12 5l.82-1h12l.93 1H5.12z"/>',
  trash:
    '<path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>',
  pin:
    '<path d="M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z"/>',
  palette:
    '<path d="M12 3a9 9 0 0 0 0 18c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.42-4.03-8-9-8zm-5.5 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/>',
  restore:
    '<path d="M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6a7 7 0 1 1 7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.95 8.95 0 0 0 13 21a9 9 0 0 0 0-18z"/>',
  destroy:
    '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm5 13.59L15.59 17 12 13.41 8.41 17 7 15.59 10.59 12 7 8.41 8.41 7 12 10.59 15.59 7 17 8.41 13.41 12 17 15.59z"/>',
  menu: '<path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z"/>',
  sun:
    '<path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm-1-5h2v3h-2V2zm0 17h2v3h-2v-3zM2 11h3v2H2v-2zm17 0h3v2h-3v-2zM4.22 5.64l1.42-1.42 2.12 2.12-1.42 1.42-2.12-2.12zm12.02 12.02l1.42-1.42 2.12 2.12-1.42 1.42-2.12-2.12zM5.64 19.78l-1.42-1.42 2.12-2.12 1.42 1.42-2.12 2.12zM17.66 7.76l-1.42-1.42 2.12-2.12 1.42 1.42-2.12 2.12z"/>',
  moon: '<path d="M12.34 2.02A10 10 0 1 0 22 12.66a8 8 0 0 1-9.66-10.64z"/>',
};

const icon = (name) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name] || ""}</svg>`;

const COLORS = [
  { key: "default", name: "Default" },
  { key: "red", name: "Red" },
  { key: "orange", name: "Orange" },
  { key: "yellow", name: "Yellow" },
  { key: "green", name: "Green" },
  { key: "teal", name: "Teal" },
  { key: "blue", name: "Blue" },
  { key: "darkblue", name: "Dark blue" },
  { key: "purple", name: "Purple" },
  { key: "pink", name: "Pink" },
  { key: "brown", name: "Brown" },
  { key: "gray", name: "Gray" },
];

const SAMPLE_NOTES = [
  {
    title: "Welcome to Keepr",
    body:
      "Tap any note to open the full editor. Everything you write syncs to every device you sign in on, the moment you type it.\n\nThings to try:\n- Pin a note to keep it at the top\n- Pick a colour from the swatch row\n- Add a label, then filter by it in the sidebar\n- Press / to search, or n for a new note",
    color: "yellow",
    labels: [],
    pinned: true,
  },
  {
    title: "Groceries this week",
    body: "- Atta, 5 kg\n- Toor dal, 1 kg\n- Curd, 500 g\n- Tomatoes, 1 kg\n- Filter coffee powder",
    color: "green",
    labels: ["home"],
  },
  {
    title: "Masala chai, the right way",
    body:
      "Boil 1 cup water with 2 tsp tea, 3 crushed cardamom pods and a small piece of ginger for 2 minutes. Add 1 cup milk and 2 tsp sugar, bring to a boil three times, then strain.",
    color: "orange",
    labels: ["home"],
  },
  {
    title: "Weekend plan",
    body:
      "Saturday: Cubbon Park early morning, then the bookshop on Church Street.\nSunday: finish the side project, call home, cook something new.",
    color: "pink",
    labels: ["personal"],
  },
  {
    title: "Reading list",
    body: "- The White Tiger\n- Thinking, Fast and Slow\n- The Remains of the Day\n- Project Hail Mary",
    color: "purple",
    labels: ["personal"],
  },
  {
    title: "Interview prep - notes to self",
    body:
      "Explain one project end to end: the problem, the trade-off you picked, what broke, what you would do differently.\nNumbers beat adjectives. Two sentences per answer, then stop.",
    color: "blue",
    labels: ["work"],
  },
  {
    title: "Ideas for the next build",
    body:
      "- A CLI that turns a folder of notes into a static site\n- Habit tracker with streaks, no account needed\n- Offline-first recipe box for the family",
    color: "teal",
    labels: ["ideas"],
  },
];

const VIEWS = {
  notes: { title: "Notes", empty: "No notes yet", sub: "Write your first note in the box above." },
  archive: { title: "Archive", empty: "Nothing archived", sub: "Notes you archive land here, out of the way." },
  trash: { title: "Trash", empty: "Trash is empty", sub: "Notes you delete wait here until you remove them." },
};

const state = {
  user: null,
  notes: [],
  view: "notes",
  label: null,
  search: "",
  editingId: null,
  composerColor: "default",
  composerLabels: [],
  editorColor: "default",
  editorLabels: [],
  unsubscribe: null,
};

/* ------------------------------------------------------------------ *
 * Theme
 * ------------------------------------------------------------------ */
function initTheme() {
  const stored = localStorage.getItem("keepr:theme");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  applyTheme(stored || (prefersDark ? "dark" : "light"));
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("keepr:theme", theme);
  const btn = $("#theme-btn");
  if (btn) btn.innerHTML = icon(theme === "dark" ? "sun" : "moon");
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "dark" ? "#202124" : "#ffffff");
}

/* ------------------------------------------------------------------ *
 * Toast
 * ------------------------------------------------------------------ */
let toastTimer = null;

function toast(message, action) {
  const el = $("#toast");
  if (!el) return;
  el.innerHTML = "";
  const text = document.createElement("span");
  text.textContent = message;
  el.appendChild(text);

  if (action) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "toast-action";
    btn.textContent = action.label;
    btn.addEventListener("click", () => {
      el.hidden = true;
      action.run();
    });
    el.appendChild(btn);
  }

  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, action ? 6000 : 2600);
}

/* ------------------------------------------------------------------ *
 * Colour swatches
 * ------------------------------------------------------------------ */
function renderSwatches(container, selected, onPick) {
  container.innerHTML = "";
  COLORS.forEach((color) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "swatch";
    btn.dataset.color = color.key;
    btn.title = color.name;
    btn.setAttribute("aria-label", `${color.name} colour`);
    if (color.key === selected) btn.classList.add("is-active");
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      onPick(color.key);
    });
    container.appendChild(btn);
  });
}

function markSwatches(container, color) {
  $$(".swatch", container).forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.color === color);
  });
}

function paintCard(card, color) {
  Array.from(card.classList)
    .filter((cls) => cls.startsWith("c-"))
    .forEach((cls) => card.classList.remove(cls));
  card.classList.add(`c-${color || "default"}`);
}

/* ------------------------------------------------------------------ *
 * Notes data
 * ------------------------------------------------------------------ */
const notesCollection = () => collection(db, "users", state.user.uid, "notes");
const noteRef = (id) => doc(db, "users", state.user.uid, "notes", id);
const findNote = (id) => state.notes.find((note) => note.id === id);

async function patchNote(id, data) {
  try {
    await updateDoc(noteRef(id), { ...data, updatedAt: serverTimestamp() });
    return true;
  } catch (error) {
    console.error(error);
    toast(`Could not save: ${error.message}`);
    return false;
  }
}

function subscribeNotes(uid) {
  if (state.unsubscribe) state.unsubscribe();
  state.unsubscribe = onSnapshot(
    collection(db, "users", uid, "notes"),
    (snapshot) => {
      state.notes = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
      render();
    },
    (error) => {
      console.error(error);
      toast(`Could not load notes: ${error.message}`);
    }
  );
}

const millis = (note) => (note.updatedAt && note.updatedAt.toMillis ? note.updatedAt.toMillis() : 0);

/* ------------------------------------------------------------------ *
 * Filtering + rendering
 * ------------------------------------------------------------------ */
function visibleNotes() {
  let list = state.notes.slice();

  if (state.view === "archive") list = list.filter((n) => n.archived && !n.trashed);
  else if (state.view === "trash") list = list.filter((n) => n.trashed);
  else list = list.filter((n) => !n.archived && !n.trashed);

  if (state.label && state.view === "notes") {
    list = list.filter((n) => (n.labels || []).includes(state.label));
  }

  if (state.search) {
    const q = state.search.toLowerCase();
    list = list.filter(
      (n) =>
        (n.title || "").toLowerCase().includes(q) ||
        (n.body || "").toLowerCase().includes(q) ||
        (n.labels || []).some((label) => label.toLowerCase().includes(q))
    );
  }

  list.sort((a, b) => {
    if (state.view === "notes" && Boolean(b.pinned) !== Boolean(a.pinned)) {
      return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
    }
    return millis(b) - millis(a);
  });

  return list;
}

function iconButton(name, label, action, extra = {}) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "icon-btn";
  btn.innerHTML = icon(name);
  btn.setAttribute("aria-label", label);
  btn.title = label;
  btn.dataset.action = action;
  Object.entries(extra).forEach(([key, value]) => {
    btn.dataset[key] = value;
  });
  return btn;
}

function chip(label, onRemove) {
  const el = document.createElement("span");
  el.className = "chip";
  el.appendChild(document.createTextNode(label));
  if (onRemove) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "\u00d7";
    btn.setAttribute("aria-label", `Remove label ${label}`);
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      onRemove();
    });
    el.appendChild(btn);
  }
  return el;
}

function buildCard(note) {
  const card = document.createElement("article");
  card.className = "card";
  card.dataset.id = note.id;
  card.tabIndex = 0;
  card.setAttribute("role", "button");
  paintCard(card, note.color);
  if (note.pinned) card.classList.add("is-pinned");

  const head = document.createElement("div");
  head.className = "card-head";

  if (note.title) {
    const title = document.createElement("h3");
    title.className = "card-title";
    title.textContent = note.title;
    head.appendChild(title);
  }

  if (state.view !== "trash") {
    const pin = iconButton("pin", note.pinned ? "Unpin note" : "Pin note", "pin");
    if (note.pinned) pin.classList.add("active");
    head.appendChild(pin);
  }
  card.appendChild(head);

  if (note.body) {
    const body = document.createElement("p");
    body.className = "card-body";
    body.textContent = note.body;
    card.appendChild(body);
  }

  if ((note.labels || []).length) {
    const chips = document.createElement("div");
    chips.className = "chips";
    note.labels.forEach((label) => chips.appendChild(chip(label)));
    card.appendChild(chips);
  }

  const actions = document.createElement("div");
  actions.className = "card-actions";

  if (state.view === "trash") {
    actions.appendChild(iconButton("restore", "Restore note", "restore"));
    actions.appendChild(iconButton("destroy", "Delete forever", "destroy"));
  } else {
    actions.appendChild(iconButton("palette", "Change colour", "palette"));
    actions.appendChild(
      iconButton(
        note.archived ? "unarchive" : "archive",
        note.archived ? "Unarchive note" : "Archive note",
        "archive"
      )
    );
    actions.appendChild(iconButton("trash", "Move to trash", "trash"));
  }
  card.appendChild(actions);

  if (state.view !== "trash") {
    const swatches = document.createElement("div");
    swatches.className = "swatches";
    swatches.dataset.role = "card-swatches";
    renderSwatches(swatches, note.color || "default", (color) => setColor(note.id, color));
    card.appendChild(swatches);
  }

  return card;
}

function renderGrid() {
  const grid = $("#grid");
  const list = visibleNotes();
  grid.innerHTML = "";

  list.forEach((note) => grid.appendChild(buildCard(note)));

  const meta = VIEWS[state.view];
  $("#view-title").textContent = meta.title;
  $("#view-count").textContent = String(list.length);

  const empty = $("#empty");
  const isEmpty = list.length === 0;
  empty.hidden = !isEmpty;
  if (isEmpty) {
    if (state.search) {
      $("#empty-title").textContent = "No matches";
      $("#empty-sub").textContent = `Nothing found for “${state.search}”.`;
    } else {
      $("#empty-title").textContent = meta.empty;
      $("#empty-sub").textContent = meta.sub;
    }
  }

  const canSeed =
    isEmpty && state.view === "notes" && !state.search && !state.label && state.notes.length === 0;
  $("#seed-btn").hidden = !canSeed;

  const trashCount = state.notes.filter((n) => n.trashed).length;
  $("#empty-trash-btn").hidden = !(state.view === "trash" && trashCount > 0);
}

function renderLabels() {
  const counts = new Map();
  state.notes
    .filter((note) => !note.trashed)
    .forEach((note) => (note.labels || []).forEach((label) => counts.set(label, (counts.get(label) || 0) + 1)));

  const list = $("#labels-list");
  list.innerHTML = "";

  const labels = Array.from(counts.keys()).sort((a, b) => a.localeCompare(b));
  labels.forEach((label) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "label-item";
    if (state.label === label) btn.classList.add("is-active");

    const name = document.createElement("span");
    name.textContent = label;
    btn.appendChild(name);

    const count = document.createElement("span");
    count.className = "label-count";
    count.textContent = String(counts.get(label));
    btn.appendChild(count);

    btn.addEventListener("click", () => {
      state.label = state.label === label ? null : label;
      if (state.label) state.view = "notes";
      render();
      closeSidebar();
    });

    list.appendChild(btn);
  });

  $("#labels-empty").hidden = labels.length > 0;
}

function renderNav() {
  $$(".nav-item").forEach((item) => {
    item.classList.toggle("is-active", item.dataset.view === state.view);
  });
  $("#composer").hidden = state.view !== "notes";
}

function render() {
  if (!state.user) return;
  renderNav();
  renderLabels();
  renderGrid();
}

/* ------------------------------------------------------------------ *
 * Note actions
 * ------------------------------------------------------------------ */
async function setColor(id, color) {
  const note = findNote(id);
  if (!note) return;
  const card = $(`.card[data-id="${id}"]`);
  if (card) {
    paintCard(card, color);
    markSwatches($('[data-role="card-swatches"]', card), color);
  }
  await patchNote(id, { color });
}

async function togglePin(id) {
  const note = findNote(id);
  if (!note) return;
  const pinned = !note.pinned;
  await patchNote(id, { pinned });
  toast(pinned ? "Note pinned" : "Note unpinned");
}

async function toggleArchive(id) {
  const note = findNote(id);
  if (!note) return;
  const archived = !note.archived;
  const ok = await patchNote(id, { archived, trashed: false });
  if (ok) toast(archived ? "Note archived" : "Note moved to Notes");
}

async function trashNote(id) {
  const ok = await patchNote(id, { trashed: true });
  if (!ok) return;
  toast("Note moved to trash", {
    label: "Undo",
    run: () => patchNote(id, { trashed: false }),
  });
}

async function restoreNote(id) {
  const ok = await patchNote(id, { trashed: false });
  if (ok) toast("Note restored");
}

async function destroyNote(id) {
  try {
    await deleteDoc(noteRef(id));
    toast("Note deleted");
  } catch (error) {
    console.error(error);
    toast(`Could not delete: ${error.message}`);
  }
}

async function emptyTrash() {
  const trashed = state.notes.filter((note) => note.trashed);
  if (!trashed.length) return;
  if (!window.confirm(`Permanently delete ${trashed.length} note(s)? This cannot be undone.`)) return;

  try {
    const batch = writeBatch(db);
    trashed.forEach((note) => batch.delete(noteRef(note.id)));
    await batch.commit();
    toast("Trash emptied");
  } catch (error) {
    console.error(error);
    toast(`Could not empty trash: ${error.message}`);
  }
}

/* ------------------------------------------------------------------ *
 * Sample notes
 * ------------------------------------------------------------------ */
async function seedNotes() {
  const btn = $("#seed-btn");
  btn.disabled = true;
  try {
    const notesRef = collection(db, "users", state.user.uid, "notes");
    const batch = writeBatch(db);

    SAMPLE_NOTES.forEach((sample) => {
      batch.set(doc(notesRef), {
        title: sample.title,
        body: sample.body,
        labels: sample.labels || [],
        color: sample.color || "default",
        pinned: Boolean(sample.pinned),
        archived: false,
        trashed: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
    toast(`${SAMPLE_NOTES.length} sample notes added`);
  } catch (error) {
    console.error(error);
    toast(`Could not add sample notes: ${error.message}`);
  } finally {
    btn.disabled = false;
  }
}

/* ------------------------------------------------------------------ *
 * Composer
 * ------------------------------------------------------------------ */
function expandComposer() {
  $("#composer").classList.add("is-open");
  $(".composer-tools").hidden = false;
  autoGrow($("#composer-body"));
}

function collapseComposer() {
  $("#composer").classList.remove("is-open");
  $(".composer-tools").hidden = true;
  $("#composer-title").value = "";
  $("#composer-body").value = "";
  $("#composer-body").style.height = "";
  state.composerColor = "default";
  state.composerLabels = [];
  paintCard($("#composer"), "default");
  markSwatches($("#composer-swatches"), "default");
  renderComposerChips();
}

function renderComposerChips() {
  const wrap = $("#composer-chips");
  wrap.innerHTML = "";
  state.composerLabels.forEach((label) => {
    wrap.appendChild(
      chip(label, () => {
        state.composerLabels = state.composerLabels.filter((item) => item !== label);
        renderComposerChips();
      })
    );
  });
}

function addComposerLabel(raw) {
  const label = raw.trim().replace(/\s+/g, " ").slice(0, 30);
  if (!label) return;
  if (state.composerLabels.includes(label)) return;
  state.composerLabels = [...state.composerLabels, label];
  renderComposerChips();
}

async function saveComposer(event) {
  event.preventDefault();
  const title = $("#composer-title").value.trim();
  const body = $("#composer-body").value.trim();

  if (!title && !body) {
    collapseComposer();
    return;
  }

  try {
    await addDoc(notesCollection(), {
      title,
      body,
      labels: state.composerLabels,
      color: state.composerColor,
      pinned: false,
      archived: false,
      trashed: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    collapseComposer();
    toast("Note saved");
  } catch (error) {
    console.error(error);
    toast(`Could not save: ${error.message}`);
  }
}

function autoGrow(textarea) {
  textarea.style.height = "auto";
  textarea.style.height = `${Math.min(textarea.scrollHeight, 340)}px`;
}

/* ------------------------------------------------------------------ *
 * Editor modal
 * ------------------------------------------------------------------ */
function renderEditorChips() {
  const wrap = $("#editor-chips");
  wrap.innerHTML = "";
  state.editorLabels.forEach((label) => {
    wrap.appendChild(
      chip(label, () => {
        state.editorLabels = state.editorLabels.filter((item) => item !== label);
        renderEditorChips();
      })
    );
  });
}

function openEditor(id) {
  const note = findNote(id);
  if (!note) return;

  state.editingId = id;
  state.editorColor = note.color || "default";
  state.editorLabels = [...(note.labels || [])];

  $("#editor-title").value = note.title || "";
  $("#editor-body").value = note.body || "";
  renderEditorChips();
  renderSwatches($("#editor-swatches"), state.editorColor, (color) => {
    state.editorColor = color;
    markSwatches($("#editor-swatches"), color);
    paintCard($("#editor-form"), color);
  });
  paintCard($("#editor-form"), state.editorColor);

  $("#editor-archive").innerHTML = icon(note.archived ? "unarchive" : "archive");
  $("#editor-archive").title = note.archived ? "Unarchive note" : "Archive note";
  $("#editor").hidden = false;
  document.body.classList.add("no-scroll");
  $("#editor-body").focus();
}

async function closeEditor() {
  const id = state.editingId;
  if (!id) return;

  const note = findNote(id);
  const title = $("#editor-title").value.trim();
  const body = $("#editor-body").value.trim();

  state.editingId = null;
  $("#editor").hidden = true;
  document.body.classList.remove("no-scroll");

  if (!note) return;

  const patch = {};
  if (title !== (note.title || "")) patch.title = title;
  if (body !== (note.body || "")) patch.body = body;
  if (state.editorColor !== (note.color || "default")) patch.color = state.editorColor;
  if (state.editorLabels.join("|") !== (note.labels || []).join("|")) patch.labels = state.editorLabels;

  if (Object.keys(patch).length) await patchNote(id, patch);

  // A note with no text and no labels is not worth keeping.
  if (!title && !body && !state.editorLabels.length && !note.trashed) {
    await destroyNote(id);
  }
}

/* ------------------------------------------------------------------ *
 * Sidebar (mobile)
 * ------------------------------------------------------------------ */
function openSidebar() {
  $("#sidebar").classList.add("is-open");
  $("#scrim").hidden = false;
}

function closeSidebar() {
  $("#sidebar").classList.remove("is-open");
  $("#scrim").hidden = true;
}

/* ------------------------------------------------------------------ *
 * Auth
 * ------------------------------------------------------------------ */
let authMode = "signin";

function showAuthError(message) {
  const box = $("#auth-error");
  box.textContent = message;
  box.hidden = false;
}

function clearAuthError() {
  $("#auth-error").hidden = true;
}

function setAuthBusy(busy) {
  $("#auth-submit").disabled = busy;
  $("#auth-submit").textContent = busy
    ? "Please wait…"
    : authMode === "signup"
    ? "Create account"
    : "Sign in";
}

function setAuthMode(mode) {
  authMode = mode;
  $$(".tab").forEach((tab) => tab.classList.toggle("is-active", tab.dataset.mode === mode));
  $("#name-field").hidden = mode !== "signup";
  $("#auth-submit").textContent = mode === "signup" ? "Create account" : "Sign in";
  $("#auth-password").autocomplete = mode === "signup" ? "new-password" : "current-password";
  clearAuthError();
}

function friendlyAuthError(error) {
  const code = error && error.code ? error.code : "";
  const map = {
    "auth/invalid-email": "That email address does not look right.",
    "auth/user-disabled": "This account has been disabled.",
    "auth/user-not-found": "No account with that email. Try creating one.",
    "auth/wrong-password": "Wrong password. Try again.",
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/invalid-login-credentials": "Email or password is incorrect.",
    "auth/email-already-in-use": "That email is already registered. Sign in instead.",
    "auth/weak-password": "Use a password with at least 6 characters.",
    "auth/too-many-requests": "Too many attempts. Wait a minute and try again.",
    "auth/network-request-failed": "Network problem. Check your connection.",
    "auth/operation-not-allowed": "Enable this sign-in method in Firebase Console → Authentication.",
    "auth/unauthorized-domain":
      "This domain is not authorised. Add it in Firebase Console → Authentication → Settings → Authorized domains.",
    "auth/popup-blocked": "Your browser blocked the popup. Allow popups for this site.",
    "auth/popup-closed-by-user": "",
    "auth/cancelled-popup-request": "",
  };
  if (code in map) return map[code];
  return error && error.message ? error.message : "Something went wrong. Try again.";
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  clearAuthError();

  const email = $("#auth-email").value.trim();
  const password = $("#auth-password").value;
  const name = $("#auth-name").value.trim();

  if (!email || !password) {
    showAuthError("Enter your email and password.");
    return;
  }
  if (password.length < 6) {
    showAuthError("Password must be at least 6 characters.");
    return;
  }

  setAuthBusy(true);
  try {
    if (authMode === "signup") {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      if (name) await updateProfile(credential.user, { displayName: name });
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }
    $("#auth-form").reset();
  } catch (error) {
    const message = friendlyAuthError(error);
    if (message) showAuthError(message);
  } finally {
    setAuthBusy(false);
  }
}

async function handleGoogleSignIn() {
  clearAuthError();
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (error) {
    const message = friendlyAuthError(error);
    if (message) showAuthError(message);
  }
}

async function handlePasswordReset() {
  clearAuthError();
  const email = $("#auth-email").value.trim();
  if (!email) {
    showAuthError("Type your email above, then tap “Forgot password?” again.");
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    toast(`Reset link sent to ${email}`);
  } catch (error) {
    const message = friendlyAuthError(error);
    if (message) showAuthError(message);
  }
}

async function handleSignOut() {
  $("#account-menu").hidden = true;
  try {
    await signOut(auth);
    toast("Signed out");
  } catch (error) {
    toast(`Could not sign out: ${error.message}`);
  }
}

/* ------------------------------------------------------------------ *
 * Export
 * ------------------------------------------------------------------ */
function exportNotes() {
  $("#account-menu").hidden = true;
  const data = state.notes.map((note) => ({
    title: note.title || "",
    body: note.body || "",
    labels: note.labels || [],
    color: note.color || "default",
    pinned: Boolean(note.pinned),
    archived: Boolean(note.archived),
    trashed: Boolean(note.trashed),
    createdAt: note.createdAt && note.createdAt.toDate ? note.createdAt.toDate().toISOString() : null,
    updatedAt: note.updatedAt && note.updatedAt.toDate ? note.updatedAt.toDate().toISOString() : null,
  }));

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `keepr-notes-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  toast(`Exported ${data.length} note(s)`);
}

/* ------------------------------------------------------------------ *
 * Wiring
 * ------------------------------------------------------------------ */
function wireChrome() {
  $("#theme-btn").addEventListener("click", () => {
    applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
  });

  $("#account-btn").addEventListener("click", (event) => {
    event.stopPropagation();
    const menu = $("#account-menu");
    menu.hidden = !menu.hidden;
    $("#account-btn").setAttribute("aria-expanded", String(!menu.hidden));
  });

  document.addEventListener("click", (event) => {
    const menu = $("#account-menu");
    if (!menu.hidden && !event.target.closest("#account-menu") && !event.target.closest("#account-btn")) {
      menu.hidden = true;
      $("#account-btn").setAttribute("aria-expanded", "false");
    }
  });

  $("#menu-btn").addEventListener("click", openSidebar);
  $("#scrim").addEventListener("click", closeSidebar);

  $$(".nav-item").forEach((item) => {
    item.addEventListener("click", () => {
      state.view = item.dataset.view;
      state.label = null;
      render();
      closeSidebar();
    });
  });

  $("#search").addEventListener("input", (event) => {
    state.search = event.target.value.trim();
    renderGrid();
  });

  $("#export-btn").addEventListener("click", exportNotes);
  $("#signout-btn").addEventListener("click", handleSignOut);
  $("#empty-trash-btn").addEventListener("click", emptyTrash);
  $("#seed-btn").addEventListener("click", seedNotes);
}

function wireAuth() {
  $$(".tab").forEach((tab) => tab.addEventListener("click", () => setAuthMode(tab.dataset.mode)));
  $("#auth-form").addEventListener("submit", handleAuthSubmit);
  $("#google-btn").addEventListener("click", handleGoogleSignIn);
  $("#reset-btn").addEventListener("click", handlePasswordReset);
}

function wireComposer() {
  $("#composer-title").addEventListener("focus", expandComposer);
  $("#composer-body").addEventListener("focus", expandComposer);
  $("#composer-body").addEventListener("input", (event) => autoGrow(event.target));
  $("#composer-close").addEventListener("click", collapseComposer);
  $("#composer").addEventListener("submit", saveComposer);

  renderSwatches($("#composer-swatches"), state.composerColor, (color) => {
    state.composerColor = color;
    markSwatches($("#composer-swatches"), color);
    paintCard($("#composer"), color);
  });

  $("#composer-label").addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addComposerLabel(event.target.value);
      event.target.value = "";
    } else if (event.key === "Backspace" && !event.target.value && state.composerLabels.length) {
      state.composerLabels = state.composerLabels.slice(0, -1);
      renderComposerChips();
    }
  });
}

function wireEditor() {
  $("#editor-form").addEventListener("submit", (event) => {
    event.preventDefault();
    closeEditor();
  });

  $$("[data-close]", $("#editor")).forEach((el) => el.addEventListener("click", closeEditor));

  $("#editor-label").addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      const label = event.target.value.trim().replace(/\s+/g, " ").slice(0, 30);
      if (label && !state.editorLabels.includes(label)) {
        state.editorLabels = [...state.editorLabels, label];
        renderEditorChips();
      }
      event.target.value = "";
    }
  });

  $("#editor-archive").addEventListener("click", async () => {
    const id = state.editingId;
    if (!id) return;
    const note = findNote(id);
    if (!note) return;
    await closeEditor();
    await toggleArchive(id);
  });

  $("#editor-delete").addEventListener("click", async () => {
    const id = state.editingId;
    if (!id) return;
    state.editingId = null;
    $("#editor").hidden = true;
    document.body.classList.remove("no-scroll");
    await trashNote(id);
  });
}

function wireGrid() {
  const grid = $("#grid");

  grid.addEventListener("click", (event) => {
    // Swatch clicks pick a colour and must not bubble into "open the editor".
    if (event.target.closest(".swatches")) return;

    const card = event.target.closest(".card");
    if (!card) return;
    const id = card.dataset.id;
    const actionEl = event.target.closest("[data-action]");

    if (!actionEl) {
      openEditor(id);
      return;
    }

    const action = actionEl.dataset.action;
    switch (action) {
      case "pin":
        togglePin(id);
        break;
      case "palette":
        $('[data-role="card-swatches"]', card).classList.toggle("is-open");
        break;
      case "archive":
        toggleArchive(id);
        break;
      case "trash":
        trashNote(id);
        break;
      case "restore":
        restoreNote(id);
        break;
      case "destroy":
        destroyNote(id);
        break;
      default:
        break;
    }
  });

  grid.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const card = event.target.closest(".card");
    if (!card || event.target.closest("button")) return;
    event.preventDefault();
    openEditor(card.dataset.id);
  });
}

function wireShortcuts() {
  document.addEventListener("keydown", (event) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);

    if (event.key === "Escape") {
      if (!$("#editor").hidden) {
        closeEditor();
        return;
      }
      if (!$("#account-menu").hidden) {
        $("#account-menu").hidden = true;
        return;
      }
      if ($("#sidebar").classList.contains("is-open")) closeSidebar();
      return;
    }

    if (typing) return;

    if (event.key === "/" && !$("#app").hidden) {
      event.preventDefault();
      $("#search").focus();
    }
    if (event.key.toLowerCase() === "n" && !$("#app").hidden && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      expandComposer();
      $("#composer-body").focus();
    }
  });
}

/* ------------------------------------------------------------------ *
 * Boot
 * ------------------------------------------------------------------ */
function boot() {
  initTheme();
  $$("[data-icon]").forEach((el) => {
    el.innerHTML = icon(el.dataset.icon);
  });
  $("#menu-btn").innerHTML = icon("menu");

  if (!isConfigured) {
    $("#loader").hidden = true;
    $("#setup").hidden = false;
    return;
  }

  wireChrome();
  wireAuth();
  wireComposer();
  wireEditor();
  wireGrid();
  wireShortcuts();

  onAuthStateChanged(auth, (user) => {
    state.user = user || null;
    $("#loader").hidden = true;

    if (!user) {
      if (state.unsubscribe) {
        state.unsubscribe();
        state.unsubscribe = null;
      }
      state.notes = [];
      $("#app").hidden = true;
      $("#auth-screen").hidden = false;
      $("#account-menu").hidden = true;
      return;
    }

    $("#auth-screen").hidden = true;
    $("#app").hidden = false;

    const displayName = user.displayName || (user.email || "you").split("@")[0];
    $("#user-name").textContent = displayName;
    $("#user-email").textContent = user.email || "";
    $("#account-btn").textContent = displayName.trim().charAt(0) || "U";

    subscribeNotes(user.uid);
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
