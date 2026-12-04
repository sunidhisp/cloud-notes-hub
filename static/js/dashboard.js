import { auth } from "./firebase-config.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import { toast } from "./ui.js";


// =====================================================
// GLOBAL VARIABLES
// =====================================================

let currentUser = null;

let notes = [];

let folders = [];

let activeTag = "";

let searchTerm = "";

let currentView = "all";

let currentFolderId = "";

let openNoteId = null;

let isNewNote = false;

let currentColor = "lavender";


// =====================================================
// DOM ELEMENTS
// =====================================================

const modal =
    document.getElementById("modal");

const titleEl =
    document.getElementById("noteTitle");

const contentEl =
    document.getElementById("noteContent");

const tagsEl =
    document.getElementById("noteTags");

const folderEl =
    document.getElementById("noteFolder");

const statusEl =
    document.getElementById("saveStatus");

const colorPicker =
    document.getElementById("colorPicker");

const notesGrid =
    document.getElementById("notesGrid");

const emptyState =
    document.getElementById("emptyState");

const searchInput =
    document.getElementById("searchInput");

const saveNoteBtn =
    document.getElementById("saveNoteBtn");

const deleteNoteBtn =
    document.getElementById("deleteNoteBtn");

const closeModalBtn =
    document.getElementById("closeModalBtn");

const newNoteBtn =
    document.getElementById("newNoteBtn");

const fabBtn =
    document.getElementById("fabBtn");

const logoutBtn =
    document.getElementById("logoutBtn");

const navAll =
    document.getElementById("navAll");

const navPinned =
    document.getElementById("navPinned");

const navRecent =
    document.getElementById("navRecent");


// =====================================================
// AUTHENTICATION
// =====================================================

onAuthStateChanged(
    auth,
    async (user) => {

        if (!user) {

            window.location.href =
                "/login.html";

            return;
        }

        currentUser = user;

        // Read the URL before loading the data
        currentView =
            getViewFromUrl();

        updateActiveNavigation();

        await loadFolders();

        await loadNotes();

    }
);


// =====================================================
// GET VIEW FROM URL
// =====================================================

function getViewFromUrl() {

    const params =
        new URLSearchParams(
            window.location.search
        );

    const folderId =
        params.get("folder");

    const view =
        params.get("view");


    // ---------------------------------------------
    // FOLDER VIEW
    // ---------------------------------------------

    if (folderId) {

        currentFolderId =
            folderId;

        return "folder";
    }


    // ---------------------------------------------
    // PINNED VIEW
    // ---------------------------------------------

    if (view === "pinned") {

        currentFolderId = "";

        return "pinned";
    }


    // ---------------------------------------------
    // RECENT VIEW
    // ---------------------------------------------

    if (view === "recent") {

        currentFolderId = "";

        return "recent";
    }


    // ---------------------------------------------
    // ALL NOTES
    // ---------------------------------------------

    currentFolderId = "";

    return "all";
}


// =====================================================
// GET CURRENT FOLDER
// =====================================================

function getCurrentFolder() {

    if (!currentFolderId) {
        return null;
    }

    return folders.find(
        folder =>
            folder.id === currentFolderId
    ) || null;
}


// =====================================================
// NAVIGATION
// =====================================================

function updateActiveNavigation() {

    [
        navAll,
        navPinned,
        navRecent
    ].forEach(
        (item) => {

            if (item) {

                item.classList.remove(
                    "active"
                );

            }

        }
    );


    if (
        currentView === "pinned" &&
        navPinned
    ) {

        navPinned.classList.add(
            "active"
        );

    }

    else if (
        currentView === "recent" &&
        navRecent
    ) {

        navRecent.classList.add(
            "active"
        );

    }

    else if (
        currentView === "all" &&
        navAll
    ) {

        navAll.classList.add(
            "active"
        );

    }

}


// =====================================================
// FIREBASE TOKEN
// =====================================================

async function getToken() {

    if (!currentUser) {

        throw new Error(
            "User is not logged in."
        );

    }

    return await currentUser.getIdToken();

}


// =====================================================
// API REQUEST
// =====================================================

async function api(
    url,
    options = {}
) {

    const token =
        await getToken();


    const requestOptions = {
        ...options,

        headers: {

            ...(options.headers || {}),

            "Authorization":
                `Bearer ${token}`

        }

    };


    if (
        options.body &&
        !requestOptions
            .headers["Content-Type"]
    ) {

        requestOptions
            .headers["Content-Type"] =
            "application/json";

    }


    const response =
        await fetch(
            url,
            requestOptions
        );


    let data = {};

    try {

        data =
            await response.json();

    }

    catch {

        data = {};

    }


    if (!response.ok) {

        throw new Error(
            data.error ||
            "Request failed."
        );

    }


    return data;
}


// =====================================================
// LOAD NOTES
// =====================================================

async function loadNotes() {

    try {

        notes =
            await api(
                "/api/notes"
            );


        if (!Array.isArray(notes)) {

            notes = [];

        }


        render();

    }

    catch (error) {

        console.error(error);

        toast(
            "Could not load notes: " +
            error.message,
            "error"
        );

    }

}


// =====================================================
// LOAD FOLDERS
// =====================================================

async function loadFolders() {

    try {

        folders =
            await api(
                "/api/folders"
            );


        if (!Array.isArray(folders)) {

            folders = [];

        }


        // Only used for the note editor dropdown.
        renderFolderSelect();

    }

    catch (error) {

        console.error(error);

        toast(
            "Could not load folders: " +
            error.message,
            "error"
        );

    }

}


// =====================================================
// FOLDER SELECT
// =====================================================

function renderFolderSelect() {

    if (!folderEl) {

        return;

    }


    folderEl.innerHTML = `

        <option value="">
            No folder
        </option>

    `;


    folders.forEach(
        (folder) => {

            const option =
                document.createElement(
                    "option"
                );


            option.value =
                folder.id;


            option.textContent =
                `📁 ${folder.name}`;


            folderEl.appendChild(
                option
            );

        }
    );

}


// =====================================================
// GET VISIBLE NOTES
// =====================================================

function getVisibleNotes() {

    const term =
        searchTerm
            .toLowerCase()
            .trim();


    let visible =
        [...notes];


    // ---------------------------------------------
    // FOLDER FILTER
    // ---------------------------------------------

    if (currentView === "folder") {

        visible =
            visible.filter(
                (note) =>
                    note.folder_id ===
                    currentFolderId
            );

    }


    // ---------------------------------------------
    // PINNED VIEW
    // ---------------------------------------------

    if (
        currentView === "pinned"
    ) {

        visible =
            visible.filter(
                (note) =>
                    note.pinned
            );

    }


    // ---------------------------------------------
    // RECENT VIEW
    // ---------------------------------------------

    if (
        currentView === "recent"
    ) {

        visible.sort(
            (a, b) => {

                return (
                    new Date(
                        b.updated_at || 0
                    ) -
                    new Date(
                        a.updated_at || 0
                    )
                );

            }
        );


        visible =
            visible.slice(
                0,
                10
            );

    }


    // ---------------------------------------------
    // TAG FILTER
    // ---------------------------------------------

    if (activeTag) {

        visible =
            visible.filter(
                (note) => {

                    return (
                        note.tags || []
                    ).includes(
                        activeTag
                    );

                }
            );

    }


    // ---------------------------------------------
    // SEARCH
    // ---------------------------------------------

    if (term) {

        visible =
            visible.filter(
                (note) => {

                    const title =
                        (
                            note.title ||
                            ""
                        ).toLowerCase();


                    const content =
                        (
                            note.content ||
                            ""
                        ).toLowerCase();


                    const tags =
                        (
                            note.tags || []
                        )
                            .join(" ")
                            .toLowerCase();


                    return (
                        title.includes(term) ||
                        content.includes(term) ||
                        tags.includes(term)
                    );

                }
            );

    }


    return visible;
}


// =====================================================
// RENDER
// =====================================================

function render() {

    if (!notesGrid) {

        return;

    }


    const visibleNotes =
        getVisibleNotes();


    notesGrid.innerHTML =
        visibleNotes
            .map(noteCard)
            .join("");


    if (emptyState) {

        emptyState.style.display =
            visibleNotes.length
                ? "none"
                : "block";

    }


    // ---------------------------------------------
    // UPDATE PAGE HEADING
    // ---------------------------------------------

    const heading =
        document.querySelector(
            ".dashboard-heading"
        );


    if (heading) {

        const folder =
            getCurrentFolder();


        if (
            currentView === "folder" &&
            folder
        ) {

            heading.textContent =
                `📁 ${folder.name}`;

        }

        else if (
            currentView === "pinned"
        ) {

            heading.textContent =
                "📌 Pinned Notes";

        }

        else if (
            currentView === "recent"
        ) {

            heading.textContent =
                "🕐 Recent Notes";

        }

        else {

            heading.textContent =
                "My Notes";

        }

    }


    // ---------------------------------------------
    // NOTE CLICK + PIN BUTTON
    // ---------------------------------------------

    notesGrid.onclick =
        (event) => {

            // Pin button
            const pinButton =
                event.target.closest(
                    ".pin-btn"
                );


            if (pinButton) {

                event.stopPropagation();


                const noteId =
                    pinButton.dataset.pinId;


                togglePin(noteId);


                return;

            }


            // Note card
            const card =
                event.target.closest(
                    ".note"
                );


            if (!card) {

                return;

            }


            openModal(
                card.dataset.id
            );

        };


    renderTagFilters();

}


// =====================================================
// NOTE CARD
// =====================================================

function noteCard(note) {

    const tags =
        (note.tags || [])
            .map(
                (tag) => {

                    return `

                        <span>
                            #${escapeHTML(tag)}
                        </span>

                    `;

                }
            )
            .join("");


    const folder =
        folders.find(
            item =>
                item.id ===
                note.folder_id
        );


    return `

        <article
            class="note glass color-${escapeHTML(
                note.color || "lavender"
            )}"
            data-id="${escapeHTML(note.id)}"
        >

            <div class="note-top">

                <h3>
                    ${escapeHTML(
                        note.title ||
                        "Untitled"
                    )}
                </h3>


                <button
                    class="pin-btn"
                    type="button"
                    data-pin-id="${escapeHTML(note.id)}"
                    title="${
                        note.pinned
                            ? "Unpin note"
                            : "Pin note"
                    }"
                >

                    ${
                        note.pinned
                            ? "📌"
                            : "📍"
                    }

                </button>

            </div>


            <p>
                ${escapeHTML(
                    note.content ||
                    "No content"
                )}
            </p>


            <div class="tags">
                ${tags}
            </div>


            <div class="meta">

                <span>
                    ${formatDate(
                        note.updated_at
                    )}
                </span>


                <span>

                    ${
                        folder
                            ? `📁 ${escapeHTML(folder.name)}`
                            : ""
                    }

                    ${
                        note.pinned
                            ? " · Pinned"
                            : ""
                    }

                </span>

            </div>

        </article>

    `;

}


// =====================================================
// TAG FILTERS
// =====================================================

function renderTagFilters() {

    const container =
        document.getElementById(
            "tagFilters"
        );


    if (!container) {

        return;

    }


    const tags =
        new Set();


    notes.forEach(
        (note) => {

            (
                note.tags || []
            ).forEach(
                (tag) => {

                    tags.add(tag);

                }
            );

        }
    );


    container.innerHTML = "";


    // ---------------------------------------------
    // ALL BUTTON
    // ---------------------------------------------

    const allButton =
        document.createElement(
            "button"
        );


    allButton.className =
        `tag-chip ${
            activeTag
                ? ""
                : "active"
        }`;


    allButton.textContent =
        "All";


    allButton.addEventListener(
        "click",
        () => {

            activeTag = "";

            render();

        }
    );


    container.appendChild(
        allButton
    );


    // ---------------------------------------------
    // TAG BUTTONS
    // ---------------------------------------------

    [...tags]
        .sort()
        .forEach(
            (tag) => {

                const button =
                    document.createElement(
                        "button"
                    );


                button.className =
                    `tag-chip ${
                        activeTag === tag
                            ? "active"
                            : ""
                    }`;


                button.textContent =
                    `#${tag}`;


                button.addEventListener(
                    "click",
                    () => {

                        activeTag =
                            tag;

                        render();

                    }
                );


                container.appendChild(
                    button
                );

            }
        );

}


// =====================================================
// COLOR
// =====================================================

function setColor(color) {

    currentColor =
        color;


    if (!colorPicker) {

        return;

    }


    colorPicker
        .querySelectorAll("button")
        .forEach(
            (button) => {

                button.classList.toggle(
                    "selected",
                    button.dataset.color ===
                    color
                );

            }
        );

}


// =====================================================
// UNSAVED STATUS
// =====================================================

function markUnsaved() {

    if (statusEl) {

        statusEl.textContent =
            "Unsaved changes";

    }

}


// =====================================================
// OPEN NOTE MODAL
// =====================================================

function openModal(
    noteId = null
) {

    if (
        !modal ||
        !titleEl ||
        !contentEl ||
        !tagsEl
    ) {

        return;

    }


    // =================================================
    // NEW NOTE
    // =================================================

    if (!noteId) {

        openNoteId = null;

        isNewNote = true;


        titleEl.value = "";

        contentEl.value = "";

        tagsEl.value = "";


        // If the user is inside a folder,
        // automatically select that folder.

        if (folderEl) {

            folderEl.value =
                currentFolderId || "";

        }


        setColor(
            "lavender"
        );


        if (statusEl) {

            statusEl.textContent =
                "Not saved";

        }


        if (deleteNoteBtn) {

            deleteNoteBtn.style.display =
                "none";

        }


        modal.classList.add(
            "open"
        );


        titleEl.focus();


        return;

    }


    // =================================================
    // EXISTING NOTE
    // =================================================

    const note =
        notes.find(
            (item) =>
                item.id === noteId
        );


    if (!note) {

        toast(
            "Note not found.",
            "error"
        );

        return;

    }


    openNoteId =
        note.id;

    isNewNote = false;


    titleEl.value =
        note.title || "";


    contentEl.value =
        note.content || "";


    tagsEl.value =
        (note.tags || [])
            .join(", ");


    if (folderEl) {

        folderEl.value =
            note.folder_id || "";

    }


    setColor(
        note.color ||
        "lavender"
    );


    if (statusEl) {

        statusEl.textContent =
            "Saved ✓";

    }


    if (deleteNoteBtn) {

        deleteNoteBtn.style.display =
            "inline-flex";

    }


    modal.classList.add(
        "open"
    );


    titleEl.focus();

}


// =====================================================
// CLOSE MODAL
// =====================================================

function closeModal() {

    if (!modal) {

        return;

    }


    modal.classList.remove(
        "open"
    );


    openNoteId = null;

    isNewNote = false;

}


// =====================================================
// SAVE NOTE
// =====================================================

async function saveNote() {

    if (
        !titleEl ||
        !contentEl ||
        !tagsEl
    ) {

        return;

    }


    const title =
        titleEl.value
            .trim()
            .slice(
                0,
                200
            );


    const content =
        contentEl.value;


    const tags =
        tagsEl.value
            .split(",")
            .map(
                (tag) =>
                    tag.trim()
            )
            .filter(Boolean)
            .slice(
                0,
                10
            );


    // ---------------------------------------------
    // DON'T SAVE EMPTY NOTE
    // ---------------------------------------------

    if (
        !title &&
        !content.trim() &&
        tags.length === 0
    ) {

        toast(
            "Please enter something before saving.",
            "error"
        );

        return;

    }


    try {

        if (saveNoteBtn) {

            saveNoteBtn.disabled =
                true;

        }


        if (statusEl) {

            statusEl.textContent =
                "Saving...";

        }


        const payload = {

            title: title,

            content: content,

            tags: tags,

            color: currentColor,

            folder_id:
                folderEl
                    ? folderEl.value || null
                    : null

        };


        // =================================================
        // CREATE NEW NOTE
        // =================================================

        if (isNewNote) {

            const created =
                await api(
                    "/api/notes",
                    {
                        method: "POST",

                        body:
                            JSON.stringify(
                                payload
                            )
                    }
                );


            notes.unshift(
                created
            );


            openNoteId =
                created.id;


            isNewNote = false;


            if (deleteNoteBtn) {

                deleteNoteBtn.style.display =
                    "inline-flex";

            }


            toast(
                "Note saved ✓"
            );

        }


        // =================================================
        // UPDATE EXISTING NOTE
        // =================================================

        else {

            if (!openNoteId) {

                throw new Error(
                    "No note selected."
                );

            }


            const updated =
                await api(
                    `/api/notes/${openNoteId}`,
                    {
                        method: "PUT",

                        body:
                            JSON.stringify(
                                payload
                            )
                    }
                );


            const index =
                notes.findIndex(
                    (note) =>
                        note.id ===
                        openNoteId
                );


            if (index !== -1) {

                notes[index] =
                    updated;

            }


            toast(
                "Note updated ✓"
            );

        }


        if (statusEl) {

            statusEl.textContent =
                "Saved ✓";

        }


        render();

    }

    catch (error) {

        console.error(error);


        if (statusEl) {

            statusEl.textContent =
                "Save failed";

        }


        toast(
            error.message,
            "error"
        );

    }

    finally {

        if (saveNoteBtn) {

            saveNoteBtn.disabled =
                false;

        }

    }

}


// =====================================================
// MOVE NOTE TO TRASH
// =====================================================

async function moveCurrentNoteToTrash() {

    if (!openNoteId) {

        closeModal();

        return;

    }


    if (
        !confirm(
            "Move this note to trash?"
        )
    ) {

        return;

    }


    try {

        await api(
            `/api/notes/${openNoteId}/trash`,
            {
                method: "PUT"
            }
        );


        notes =
            notes.filter(
                (note) =>
                    note.id !==
                    openNoteId
            );


        toast(
            "Note moved to trash 🗑️"
        );


        closeModal();

        render();

    }

    catch (error) {

        console.error(error);


        toast(
            error.message,
            "error"
        );

    }

}


// =====================================================
// PIN / UNPIN
// =====================================================

async function togglePin(
    noteId
) {

    try {

        const updated =
            await api(
                `/api/notes/${noteId}/pin`,
                {
                    method: "PUT"
                }
            );


        const index =
            notes.findIndex(
                (note) =>
                    note.id ===
                    noteId
            );


        if (index !== -1) {

            notes[index] =
                updated;

        }


        render();


        toast(
            updated.pinned
                ? "Note pinned 📌"
                : "Note unpinned"
        );

    }

    catch (error) {

        console.error(error);


        toast(
            error.message,
            "error"
        );

    }

}


// =====================================================
// SEARCH
// =====================================================

if (searchInput) {

    searchInput.addEventListener(
        "input",
        (event) => {

            searchTerm =
                event.target.value;

            render();

        }
    );

}


// =====================================================
// COLOR PICKER
// =====================================================

if (colorPicker) {

    colorPicker
        .querySelectorAll("button")
        .forEach(
            (button) => {

                button.addEventListener(
                    "click",
                    () => {

                        setColor(
                            button.dataset.color
                        );


                        markUnsaved();

                    }
                );

            }
        );

}


// =====================================================
// INPUT CHANGES
// =====================================================

[
    titleEl,
    contentEl,
    tagsEl
].forEach(
    (element) => {

        if (element) {

            element.addEventListener(
                "input",
                markUnsaved
            );

        }

    }
);


// =====================================================
// FOLDER CHANGES
// =====================================================

if (folderEl) {

    folderEl.addEventListener(
        "change",
        markUnsaved
    );

}


// =====================================================
// SAVE BUTTON
// =====================================================

if (saveNoteBtn) {

    saveNoteBtn.addEventListener(
        "click",
        saveNote
    );

}


// =====================================================
// DELETE BUTTON
// =====================================================

if (deleteNoteBtn) {

    deleteNoteBtn.addEventListener(
        "click",
        moveCurrentNoteToTrash
    );

}


// =====================================================
// CLOSE BUTTON
// =====================================================

if (closeModalBtn) {

    closeModalBtn.addEventListener(
        "click",
        closeModal
    );

}


// =====================================================
// NEW NOTE BUTTON
// =====================================================

if (newNoteBtn) {

    newNoteBtn.addEventListener(
        "click",
        () => openModal()
    );

}


// =====================================================
// FAB
// =====================================================

if (fabBtn) {

    fabBtn.addEventListener(
        "click",
        () => openModal()
    );

}


// =====================================================
// CLOSE MODAL BY CLICKING OUTSIDE
// =====================================================

if (modal) {

    modal.addEventListener(
        "click",
        (event) => {

            if (
                event.target ===
                modal
            ) {

                closeModal();

            }

        }
    );

}


// =====================================================
// ESCAPE KEY
// =====================================================

document.addEventListener(
    "keydown",
    (event) => {

        if (
            event.key === "Escape" &&
            modal &&
            modal.classList.contains(
                "open"
            )
        ) {

            closeModal();

        }

    }
);


// =====================================================
// ALL NOTES NAVIGATION
// =====================================================

if (navAll) {

    navAll.addEventListener(
        "click",
        (event) => {

            event.preventDefault();


            currentView =
                "all";

            currentFolderId =
                "";

            activeTag =
                "";


            window.history.replaceState(
                {},
                "",
                "/dashboard.html"
            );


            updateActiveNavigation();

            render();

        }
    );

}


// =====================================================
// PINNED NAVIGATION
// =====================================================

if (navPinned) {

    navPinned.addEventListener(
        "click",
        (event) => {

            event.preventDefault();


            currentView =
                "pinned";

            currentFolderId =
                "";

            activeTag =
                "";


            window.history.replaceState(
                {},
                "",
                "/dashboard.html?view=pinned"
            );


            updateActiveNavigation();

            render();

        }
    );

}


// =====================================================
// RECENT NAVIGATION
// =====================================================

if (navRecent) {

    navRecent.addEventListener(
        "click",
        (event) => {

            event.preventDefault();


            currentView =
                "recent";

            currentFolderId =
                "";

            activeTag =
                "";


            window.history.replaceState(
                {},
                "",
                "/dashboard.html?view=recent"
            );


            updateActiveNavigation();

            render();

        }
    );

}


// =====================================================
// LOGOUT
// =====================================================

if (logoutBtn) {

    logoutBtn.addEventListener(
        "click",
        async () => {

            try {

                await signOut(
                    auth
                );


                window.location.href =
                    "/login.html";

            }

            catch (error) {

                console.error(error);


                toast(
                    "Logout failed: " +
                    error.message,
                    "error"
                );

            }

        }
    );

}


// =====================================================
// ESCAPE HTML
// =====================================================

function escapeHTML(value) {

    return String(
        value ?? ""
    ).replace(
        /[&<>"']/g,
        (character) => {

            return {

                "&":
                    "&amp;",

                "<":
                    "&lt;",

                ">":
                    "&gt;",

                '"':
                    "&quot;",

                "'":
                    "&#39;"

            }[character];

        }
    );

}


// =====================================================
// FORMAT DATE
// =====================================================

function formatDate(value) {

    if (!value) {

        return "Just now";

    }


    const date =
        new Date(value);


    if (
        Number.isNaN(
            date.getTime()
        )
    ) {

        return "Just now";

    }


    const diff =
        (
            Date.now() -
            date.getTime()
        ) / 1000;


    if (diff < 60) {

        return "Just now";

    }


    if (diff < 3600) {

        return `${Math.floor(
            diff / 60
        )}m ago`;

    }


    if (diff < 86400) {

        return `${Math.floor(
            diff / 3600
        )}h ago`;

    }


    return date.toLocaleString(
        undefined,
        {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit"
        }
    );

}