import { auth } from "./firebase-config.js";

import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import { toast } from "./ui.js";


const list =
    document.getElementById(
        "historyList"
    );


onAuthStateChanged(
    auth,
    async (user) => {

        if (!user) {

            window.location.href =
                "/login.html";

            return;
        }

        try {

            const token =
                await user.getIdToken();

            const response =
                await fetch(
                    "/api/history",
                    {
                        headers: {
                            Authorization:
                                `Bearer ${token}`
                        }
                    }
                );

            const history =
                await response.json();

            if (!history.length) {

                list.innerHTML = `
                    <div class="empty">
                        <div class="em">🕐</div>
                        <p>No history yet.</p>
                    </div>
                `;

                return;
            }

            list.innerHTML =
                history.map(
                    item => `
                        <div
                            class="glass"
                            style="
                                padding:18px;
                                margin-bottom:12px;
                            "
                        >

                            <strong>
                                ${escapeHTML(
                                    item.title ||
                                    "Untitled"
                                )}
                            </strong>

                            <p style="
                                color:var(--text-soft);
                                margin-top:6px;
                                font-size:13px;
                            ">
                                ${escapeHTML(
                                    formatAction(
                                        item.action
                                    )
                                )}
                            </p>

                            <small style="
                                color:var(--text-soft);
                            ">
                                ${formatDate(
                                    item.timestamp
                                )}
                            </small>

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
);


function formatAction(action) {

    const actions = {

        created:
            "Note created",

        updated:
            "Note updated",

        pinned:
            "Note pinned",

        unpinned:
            "Note unpinned",

        moved_to_trash:
            "Note moved to trash",

        restored:
            "Note restored",

        permanently_deleted:
            "Note permanently deleted"
    };

    return (
        actions[action] ||
        action
    );
}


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

    const date =
        new Date(value);

    return date.toLocaleString(
        undefined,
        {
            dateStyle: "medium",
            timeStyle: "medium"
        }
    );
}