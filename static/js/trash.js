import { auth } from "./firebase-config.js";

import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import { toast } from "./ui.js";


const list =
    document.getElementById(
        "trashList"
    );


let token = null;


onAuthStateChanged(
    auth,
    async (user) => {

        if (!user) {

            window.location.href =
                "/login.html";

            return;
        }

        token =
            await user.getIdToken();

        loadTrash();
    }
);


async function loadTrash() {

    try {

        const response =
            await fetch(
                "/api/trash",
                {
                    headers: {
                        Authorization:
                            `Bearer ${token}`
                    }
                }
            );

        const notes =
            await response.json();

        if (!notes.length) {

            list.innerHTML = `
                <div class="empty">
                    <div class="em">🗑️</div>
                    <p>Trash is empty.</p>
                </div>
            `;

            return;
        }

        list.innerHTML =
            notes.map(
                note => `
                    <div
                        class="glass"
                        style="
                            padding:20px;
                            margin-bottom:14px;
                        "
                    >

                        <h3>
                            ${escapeHTML(
                                note.title ||
                                "Untitled"
                            )}
                        </h3>

                        <p style="
                            color:var(--text-soft);
                            margin:8px 0;
                        ">
                            ${escapeHTML(
                                note.content ||
                                ""
                            )}
                        </p>

                        <small>
                            Deleted:
                            ${formatDate(
                                note.deleted_at
                            )}
                        </small>

                        <div style="
                            margin-top:12px;
                            display:flex;
                            gap:10px;
                        ">

                            <button
                                class="btn btn-primary"
                                onclick="restoreNote('${note.id}')"
                            >
                                Restore
                            </button>

                            <button
                                class="btn btn-danger"
                                onclick="deleteForever('${note.id}')"
                            >
                                Delete forever
                            </button>

                        </div>

                    </div>
                `
            )
            .join("");

    } catch (error) {

        toast(
            error.message,
            "error"
        );
    }
}


window.restoreNote =
    async function(noteId) {

        try {

            await fetch(
                `/api/trash/${noteId}/restore`,
                {
                    method: "PUT",

                    headers: {
                        Authorization:
                            `Bearer ${token}`
                    }
                }
            );

            toast(
                "Note restored ♻️"
            );

            loadTrash();

        } catch (error) {

            toast(
                error.message,
                "error"
            );
        }
    };


window.deleteForever =
    async function(noteId) {

        if (
            !confirm(
                "Permanently delete this note?"
            )
        ) {
            return;
        }

        try {

            await fetch(
                `/api/trash/${noteId}`,
                {
                    method: "DELETE",

                    headers: {
                        Authorization:
                            `Bearer ${token}`
                    }
                }
            );

            toast(
                "Note permanently deleted"
            );

            loadTrash();

        } catch (error) {

            toast(
                error.message,
                "error"
            );
        }
    };


function escapeHTML(value) {

    return String(value ?? "")
        .replace(
            /[&<>"']/g,
            character => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            })[character]
        );
}


function formatDate(value) {

    return new Date(value)
        .toLocaleString();
}