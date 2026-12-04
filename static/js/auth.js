import { auth } from "./firebase-config.js";

import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    updateProfile,
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import { toast } from "./ui.js";


// =====================================================
// ALREADY LOGGED IN
// =====================================================

onAuthStateChanged(
    auth,
    (user) => {

        const path =
            window.location.pathname;

        const authPage =
            path.endsWith(
                "/login.html"
            ) ||
            path.endsWith(
                "/register.html"
            );

        if (user && authPage) {
            window.location.href =
                "/dashboard.html";
        }
    }
);


// =====================================================
// LOGIN
// =====================================================

const loginForm =
    document.getElementById(
        "loginForm"
    );

if (loginForm) {

    loginForm.addEventListener(
        "submit",
        async (event) => {

            event.preventDefault();

            const email =
                document
                    .getElementById(
                        "email"
                    )
                    .value
                    .trim();

            const password =
                document
                    .getElementById(
                        "password"
                    )
                    .value;

            try {

                await signInWithEmailAndPassword(
                    auth,
                    email,
                    password
                );

                toast(
                    "Welcome back! ✨"
                );

                setTimeout(() => {

                    window.location.href =
                        "/dashboard.html";

                }, 500);

            } catch (error) {

                console.error(
                    error
                );

                toast(
                    firebaseError(error),
                    "error"
                );
            }
        }
    );
}


// =====================================================
// REGISTER
// =====================================================

const registerForm =
    document.getElementById(
        "registerForm"
    );

if (registerForm) {

    registerForm.addEventListener(
        "submit",
        async (event) => {

            event.preventDefault();

            const name =
                document
                    .getElementById(
                        "name"
                    )
                    .value
                    .trim();

            const email =
                document
                    .getElementById(
                        "email"
                    )
                    .value
                    .trim();

            const password =
                document
                    .getElementById(
                        "password"
                    )
                    .value;

            try {

                const credential =
                    await createUserWithEmailAndPassword(
                        auth,
                        email,
                        password
                    );

                await updateProfile(
                    credential.user,
                    {
                        displayName: name
                    }
                );

                // Get Firebase token
                const token =
                    await credential.user
                        .getIdToken();

                // Tell Flask about the user
                await fetch(
                    "/api/profile",
                    {
                        headers: {
                            Authorization:
                                `Bearer ${token}`
                        }
                    }
                );

                toast(
                    "Account created 🎉"
                );

                setTimeout(() => {

                    window.location.href =
                        "/dashboard.html";

                }, 500);

            } catch (error) {

                console.error(
                    error
                );

                toast(
                    firebaseError(error),
                    "error"
                );
            }
        }
    );
}


// =====================================================
// ERROR HANDLING
// =====================================================

function firebaseError(error) {

    const code =
        error?.code || "";

    if (
        code.includes(
            "email-already-in-use"
        )
    ) {
        return "That email is already registered.";
    }

    if (
        code.includes(
            "invalid-email"
        )
    ) {
        return "Please enter a valid email.";
    }

    if (
        code.includes(
            "weak-password"
        )
    ) {
        return "Password must be at least 6 characters.";
    }

    if (
        code.includes(
            "invalid-credential"
        ) ||
        code.includes(
            "wrong-password"
        ) ||
        code.includes(
            "user-not-found"
        )
    ) {
        return "Incorrect email or password.";
    }

    return error?.message ||
        "Something went wrong.";
}