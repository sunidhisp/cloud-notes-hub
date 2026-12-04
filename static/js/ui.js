export function toast(message, type = "success") {

    const container =
        document.getElementById("toasts");

    if (!container) return;

    const element =
        document.createElement("div");

    element.className =
        `toast ${type}`;

    element.textContent = message;

    container.appendChild(element);

    setTimeout(() => {

        element.style.opacity = "0";
        element.style.transition =
            "opacity .3s";

    }, 2400);

    setTimeout(() => {
        element.remove();
    }, 2800);
}


// =====================================================
// THEME
// =====================================================

const THEME_KEY = "cloudnotes-theme";


export function applyTheme() {

    const theme =
        localStorage.getItem(
            THEME_KEY
        ) || "light";

    document.documentElement
        .setAttribute(
            "data-theme",
            theme
        );
}


export function toggleTheme() {

    const current =
        localStorage.getItem(
            THEME_KEY
        ) || "light";

    const next =
        current === "light"
            ? "dark"
            : "light";

    localStorage.setItem(
        THEME_KEY,
        next
    );

    applyTheme();

    toast(
        next === "dark"
            ? "Dark mode on 🌙"
            : "Light mode on ☀️"
    );
}


applyTheme();


document.addEventListener(
    "click",
    (event) => {

        if (
            event.target?.id ===
            "themeToggle"
        ) {
            toggleTheme();
        }

        if (
            event.target?.id ===
            "themeBtn2"
        ) {
            toggleTheme();
        }
    }
);