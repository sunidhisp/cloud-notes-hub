import { auth } from "./firebase-config.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import { toast } from "./ui.js";


// =====================================================
// ELEMENTS
// =====================================================

const displayNameEl =
    document.getElementById("displayName");

const emailDisplayEl =
    document.getElementById("emailDisplay");

const avatarEl =
    document.getElementById("avatar");

const notesCountEl =
    document.getElementById("notesCount");

const foldersCountEl =
    document.getElementById("foldersCount");

const editNameBtn =
    document.getElementById("editNameBtn");

const nameEditor =
    document.getElementById("nameEditor");

const nameInput =
    document.getElementById("nameInput");

const saveNameBtn =
    document.getElementById("saveNameBtn");

const cancelNameBtn =
    document.getElementById("cancelNameBtn");


// =====================================================
// CURRENT USER
// =====================================================

let currentUser = null;


// =====================================================
// API HELPER
// =====================================================

async function api(url, options = {}) {

    if (!currentUser) {
        throw new Error(
            "User is not logged in."
        );
    }

    const token =
        await currentUser.getIdToken();

    const response =
        await fetch(
            url,
            {
                ...options,

                headers: {
                    ...(options.headers || {}),

                    Authorization:
                        `Bearer ${token}`
                }
            }
        );


    let data = {};

    try {
        data =
            await response.json();

    } catch {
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
// LOAD PROFILE
// =====================================================

async function loadProfile() {

    const profile =
        await api(
            "/api/profile"
        );


    const name =
        profile.displayName ||
        "Student";


    displayNameEl.textContent =
        name;


    emailDisplayEl.textContent =
        profile.email || "";


    avatarEl.textContent =
        (
            name ||
            profile.email ||
            "?"
        )[0].toUpperCase();
}


// =====================================================
// LOAD STATISTICS
// =====================================================

async function loadStatistics() {

    const notes =
        await api(
            "/api/notes"
        );


    const folders =
        await api(
            "/api/folders"
        );


    notesCountEl.textContent =
        Array.isArray(notes)
            ? notes.length
            : 0;


    foldersCountEl.textContent =
        Array.isArray(folders)
            ? folders.length
            : 0;
}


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


        try {

            await loadProfile();

            await loadStatistics();

        } catch (error) {

            console.error(
                "Profile error:",
                error
            );

            toast(
                error.message,
                "error"
            );
        }
    }
);


// =====================================================
// OPEN NAME EDITOR
// =====================================================

editNameBtn?.addEventListener(
    "click",
    () => {

        nameInput.value =
            displayNameEl.textContent.trim();


        nameEditor.style.display =
            "block";


        nameInput.focus();

        nameInput.select();
    }
);


// =====================================================
// CANCEL NAME EDIT
// =====================================================

cancelNameBtn?.addEventListener(
    "click",
    () => {

        nameEditor.style.display =
            "none";

        nameInput.value = "";
    }
);


// =====================================================
// SAVE NAME
// =====================================================

saveNameBtn?.addEventListener(
    "click",
    async () => {

        const newName =
            nameInput.value.trim();


        if (!newName) {

            toast(
                "Please enter a name.",
                "error"
            );

            return;
        }


        if (newName.length > 50) {

            toast(
                "Name must be 50 characters or less.",
                "error"
            );

            return;
        }


        try {

            saveNameBtn.disabled =
                true;

            saveNameBtn.textContent =
                "Saving...";


            const result =
                await api(
                    "/api/profile",
                    {
                        method: "PUT",

                        headers: {
                            "Content-Type":
                                "application/json"
                        },

                        body:
                            JSON.stringify({
                                displayName:
                                    newName
                            })
                    }
                );


            const updatedName =
                result.displayName ||
                newName;


            displayNameEl.textContent =
                updatedName;


            avatarEl.textContent =
                updatedName[0].toUpperCase();


            nameEditor.style.display =
                "none";


            nameInput.value = "";


            toast(
                "Name updated successfully!",
                "success"
            );


        } catch (error) {

            console.error(
                "Name update error:",
                error
            );


            toast(
                error.message,
                "error"
            );

        } finally {

            saveNameBtn.disabled =
                false;

            saveNameBtn.textContent =
                "Save";
        }
    }
);


// =====================================================
// ENTER KEY TO SAVE
// =====================================================

nameInput?.addEventListener(
    "keydown",
    (event) => {

        if (event.key === "Enter") {

            event.preventDefault();

            saveNameBtn.click();
        }


        if (event.key === "Escape") {

            cancelNameBtn.click();
        }
    }
);


// =====================================================
// LOGOUT
// =====================================================

document
    .getElementById("logoutBtn")
    ?.addEventListener(
        "click",
        async () => {

            try {

                await signOut(auth);

                window.location.href =
                    "/login.html";

            } catch (error) {

                console.error(error);

                toast(
                    error.message,
                    "error"
                );
            }
        }
    );


// =====================================================
// THEME
// =====================================================

document
    .getElementById("themeBtnProfile")
    ?.addEventListener(
        "click",
        () => {

            const currentTheme =
                document.body.dataset.theme;


            if (
                currentTheme === "dark"
            ) {

                document.body.dataset.theme =
                    "light";

                localStorage.setItem(
                    "theme",
                    "light"
                );

            } else {

                document.body.dataset.theme =
                    "dark";

                localStorage.setItem(
                    "theme",
                    "dark"
                );
            }
        }
    );


// =====================================================
// LOAD SAVED THEME
// =====================================================

const savedTheme =
    localStorage.getItem("theme");


if (savedTheme) {

    document.body.dataset.theme =
        savedTheme;
}