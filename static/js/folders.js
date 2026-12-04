// 1. IMPORTS
import { auth } from "./firebase-config.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import { toast } from "./ui.js";


// 2. GLOBAL VARIABLES
let currentUser = null;
let folders = [];
let notes = [];
let searchTerm = "";


// 3. DOM ELEMENTS
const foldersGrid = document.getElementById("foldersGrid");
const emptyState = document.getElementById("emptyState");
const folderSearch = document.getElementById("folderSearch");
const newFolderBtn = document.getElementById("newFolderBtn");
const fabBtn = document.getElementById("fabBtn");
const logoutBtn = document.getElementById("logoutBtn");

const folderModal =
    document.getElementById("folderModal");

const folderName =
    document.getElementById("folderName");

const saveFolderBtn =
    document.getElementById("saveFolderBtn");

const closeFolderModalBtn =
    document.getElementById("closeFolderModalBtn");


// 4. AUTHENTICATION
onAuthStateChanged(auth, async (user) => {

    if (!user) {
        window.location.href = "/login.html";
        return;
    }

    currentUser = user;

    await loadFolders();
    await loadNotes();

    render();
});


// 5. FIREBASE TOKEN
async function getToken() {

    if (!currentUser) {
        throw new Error("User is not logged in.");
    }

    return await currentUser.getIdToken();
}


// 6. LOAD FOLDERS
async function loadFolders() {

    try {

        const token = await getToken();

        const response = await fetch(
            "/api/folders",
            {
                headers: {
                    Authorization:
                        `Bearer ${token}`
                }
            }
        );

        if (!response.ok) {
            throw new Error(
                "Failed to load folders."
            );
        }

        folders = await response.json();

        if (!Array.isArray(folders)) {
            folders = [];
        }

    } catch (error) {

        console.error(error);

        toast(
            "Unable to load folders."
        );

        folders = [];
    }
}


// 7. LOAD NOTES
async function loadNotes() {

    try {

        const token = await getToken();

        const response = await fetch(
            "/api/notes",
            {
                headers: {
                    Authorization:
                        `Bearer ${token}`
                }
            }
        );

        if (!response.ok) {
            throw new Error(
                "Failed to load notes."
            );
        }

        notes = await response.json();

        if (!Array.isArray(notes)) {
            notes = [];
        }

    } catch (error) {

        console.error(error);

        notes = [];
    }
}


// 8. NOTE COUNT
function getNoteCount(folderId) {

    return notes.filter(
        note =>
            note.folder_id === folderId
    ).length;
}


// 9. FILTER
function getVisibleFolders() {

    const term =
        searchTerm
            .trim()
            .toLowerCase();

    if (!term) {
        return folders;
    }

    return folders.filter(
        folder =>
            folder.name
                .toLowerCase()
                .includes(term)
    );
}


// 10. RENDER
function render() {

    const visibleFolders =
        getVisibleFolders();

    foldersGrid.innerHTML = "";

    if (visibleFolders.length === 0) {

        emptyState.style.display =
            "block";

        return;
    }

    emptyState.style.display =
        "none";

    visibleFolders.forEach(
        folder => {

            foldersGrid.appendChild(
                createFolderCard(folder)
            );

        }
    );
}


// 11. FOLDER CARD
function createFolderCard(folder) {

    const card =
        document.createElement("article");

    card.className =
        "note folder-card";

    const count =
        getNoteCount(folder.id);

    card.innerHTML = `

        <div class="folder-card-top">

            <div class="folder-icon">
                📁
            </div>

            <button
                type="button"
                class="folder-delete-btn"
                title="Delete folder"
            >
                🗑️
            </button>

        </div>

        <h3 class="folder-card-name">
            ${escapeHtml(folder.name)}
        </h3>

        <p class="folder-card-count">
            ${count}
            ${count === 1 ? "note" : "notes"}
        </p>
    `;


    // OPEN FOLDER
    card.addEventListener(
        "click",
        (event) => {

            if (
                event.target.closest(
                    ".folder-delete-btn"
                )
            ) {
                return;
            }

            window.location.href =
                `/dashboard.html?folder=${encodeURIComponent(
                    folder.id
                )}`;

        }
    );


    // DELETE FOLDER
    const deleteButton =
        card.querySelector(
            ".folder-delete-btn"
        );

    deleteButton.addEventListener(
        "click",
        async (event) => {

            event.stopPropagation();

            await deleteFolder(
                folder.id
            );

        }
    );


    return card;
}


// 12. CREATE FOLDER
async function createFolder() {

    const name =
        folderName.value.trim();

    if (!name) {

        toast(
            "Please enter a folder name."
        );

        folderName.focus();

        return;
    }

    try {

        saveFolderBtn.disabled =
            true;

        const token =
            await getToken();

        const response =
            await fetch(
                "/api/folders",
                {
                    method: "POST",

                    headers: {
                        "Content-Type":
                            "application/json",

                        Authorization:
                            `Bearer ${token}`
                    },

                    body: JSON.stringify({
                        name: name
                    })
                }
            );

        const data =
            await response.json();

        if (!response.ok) {

            throw new Error(
                data.error ||
                "Failed to create folder."
            );
        }

        folders.push(data);

        closeModal();

        render();

        toast(
            "Folder created."
        );

    } catch (error) {

        console.error(error);

        toast(
            error.message ||
            "Unable to create folder."
        );

    } finally {

        saveFolderBtn.disabled =
            false;
    }
}


// 13. DELETE FOLDER
async function deleteFolder(folderId) {

    const folder =
        folders.find(
            item =>
                item.id === folderId
        );

    if (!folder) {
        return;
    }

    const count =
        getNoteCount(folderId);

    let message =
        `Delete the folder "${folder.name}"?`;

    if (count > 0) {

        message +=
            `\n\n${count} ${
                count === 1
                    ? "note is"
                    : "notes are"
            } currently in this folder. ` +
            `They will not be deleted.`;

    }

    if (!confirm(message)) {
        return;
    }

    try {

        const token =
            await getToken();

        const response =
            await fetch(
                `/api/folders/${encodeURIComponent(folderId)}`,
                {
                    method: "DELETE",

                    headers: {
                        Authorization:
                            `Bearer ${token}`
                    }
                }
            );

        const data =
            await response.json();

        if (!response.ok) {

            throw new Error(
                data.error ||
                "Failed to delete folder."
            );
        }

        folders =
            folders.filter(
                folder =>
                    folder.id !== folderId
            );

        render();

        toast(
            "Folder deleted."
        );

    } catch (error) {

        console.error(error);

        toast(
            error.message ||
            "Unable to delete folder."
        );
    }
}


// 14. OPEN MODAL
function openModal() {

    folderName.value = "";

    folderModal.classList.add("open");

    setTimeout(() => {
        folderName.focus();
    }, 50);
}


// 15. CLOSE MODAL
function closeModal() {

    folderModal.classList.remove("open");

    folderName.value = "";
}


// 16. SEARCH
folderSearch.addEventListener(
    "input",
    (event) => {

        searchTerm =
            event.target.value;

        render();
    }
);


// 17. NEW FOLDER BUTTON
newFolderBtn.addEventListener(
    "click",
    openModal
);


// 18. FAB BUTTON
fabBtn.addEventListener(
    "click",
    openModal
);


// 19. CREATE BUTTON
saveFolderBtn.addEventListener(
    "click",
    createFolder
);


// 20. ENTER KEY
folderName.addEventListener(
    "keydown",
    (event) => {

        if (event.key === "Enter") {

            event.preventDefault();

            createFolder();
        }

        if (event.key === "Escape") {

            closeModal();
        }
    }
);


// 21. CANCEL BUTTON
closeFolderModalBtn.addEventListener(
    "click",
    closeModal
);


// 22. CLICK OUTSIDE MODAL
folderModal.addEventListener(
    "click",
    (event) => {

        if (
            event.target ===
            folderModal
        ) {

            closeModal();
        }
    }
);


// 23. LOGOUT
logoutBtn.addEventListener(
    "click",
    async () => {

        try {

            await signOut(auth);

            window.location.href =
                "/login.html";

        } catch (error) {

            console.error(error);

            toast(
                "Unable to log out."
            );
        }
    }
);


// 24. ESCAPE HTML
function escapeHtml(value) {

    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}