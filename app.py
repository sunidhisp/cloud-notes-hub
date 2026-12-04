from flask import Flask, render_template, request, jsonify
import boto3
import json
import uuid
import os
from datetime import datetime, timezone

import firebase_admin
from firebase_admin import credentials, auth, firestore


# =========================================================
# FLASK
# =========================================================

app = Flask(__name__)


# =========================================================
# FIREBASE ADMIN
# =========================================================

SERVICE_ACCOUNT = os.path.join(
    os.path.dirname(__file__),
    "serviceAccountKey.json"
)

if not firebase_admin._apps:
    cred = credentials.Certificate(SERVICE_ACCOUNT)
    firebase_admin.initialize_app(cred)

db = firestore.client()


# =========================================================
# LOCALSTACK S3
# =========================================================

BUCKET_NAME = "notes-bucket"

s3 = boto3.client(
    "s3",
    endpoint_url="http://localhost:4566",
    aws_access_key_id="test",
    aws_secret_access_key="test",
    region_name="ap-south-1"
)


# =========================================================
# TIME
# =========================================================

def current_time():
    return datetime.now(timezone.utc).isoformat()


# =========================================================
# FIREBASE AUTH
# =========================================================

def get_current_user():

    header = request.headers.get("Authorization", "")

    if not header.startswith("Bearer "):
        return None

    token = header.split("Bearer ", 1)[1]

    try:
        decoded = auth.verify_id_token(token)
        return decoded

    except Exception as e:
        print("Authentication error:", e)
        return None


# =========================================================
# S3 PATH HELPERS
# =========================================================

def note_key(uid, note_id):
    return f"users/{uid}/notes/{note_id}.json"


def trash_key(uid, note_id):
    return f"users/{uid}/trash/{note_id}.json"


def folder_key(uid, folder_id):
    return f"users/{uid}/folders/{folder_id}.json"


def history_key(uid, history_id):
    return f"users/{uid}/history/{history_id}.json"


# =========================================================
# S3 JSON HELPERS
# =========================================================

def read_json(key):

    response = s3.get_object(
        Bucket=BUCKET_NAME,
        Key=key
    )

    return json.loads(
        response["Body"].read().decode("utf-8")
    )


def write_json(key, data):

    s3.put_object(
        Bucket=BUCKET_NAME,
        Key=key,
        Body=json.dumps(data),
        ContentType="application/json"
    )


# =========================================================
# HISTORY
# =========================================================

def add_history(uid, action, note):

    history_id = str(uuid.uuid4())

    item = {
        "id": history_id,
        "action": action,
        "note_id": note.get("id"),
        "title": note.get("title", ""),
        "timestamp": current_time()
    }

    write_json(
        history_key(uid, history_id),
        item
    )


# =========================================================
# PAGES
# =========================================================

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/login.html")
def login():
    return render_template("login.html")


@app.route("/register.html")
def register():
    return render_template("register.html")


@app.route("/dashboard.html")
def dashboard():
    return render_template("dashboard.html")


@app.route("/profile.html")
def profile():
    return render_template("profile.html")


@app.route("/history.html")
def history():
    return render_template("history.html")


@app.route("/trash.html")
def trash():
    return render_template("trash.html")

@app.route("/folders.html")
def folders():
    return render_template("folders.html")


# =========================================================
# PROFILE
# =========================================================

@app.route("/api/profile", methods=["GET"])
def get_profile():

    user = get_current_user()

    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    uid = user["uid"]

    ref = db.collection("users").document(uid)
    snapshot = ref.get()

    if not snapshot.exists:

        profile_data = {
            "uid": uid,
            "email": user.get("email", ""),
            "displayName": user.get("name", ""),
            "createdAt": firestore.SERVER_TIMESTAMP
        }

        ref.set(profile_data)

        display_name = user.get("name", "")

    else:

        profile_data = snapshot.to_dict()

        display_name = profile_data.get(
            "displayName",
            user.get("name", "Student")
        )

    return jsonify({
        "uid": uid,
        "email": user.get("email", ""),
        "displayName": display_name
    })


# =========================================================
# NOTES - GET
# =========================================================

@app.route("/api/notes", methods=["GET"])
def get_notes():

    user = get_current_user()

    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    uid = user["uid"]

    prefix = f"users/{uid}/notes/"

    response = s3.list_objects_v2(
        Bucket=BUCKET_NAME,
        Prefix=prefix
    )

    notes = []

    for obj in response.get("Contents", []):

        try:
            notes.append(
                read_json(obj["Key"])
            )

        except Exception as e:
            print("Note read error:", e)

    notes.sort(
        key=lambda x: x.get("updated_at", ""),
        reverse=True
    )

    return jsonify(notes)


# =========================================================
# CREATE NOTE
# =========================================================

@app.route("/api/notes", methods=["POST"])
def create_note():

    user = get_current_user()

    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    uid = user["uid"]

    data = request.get_json() or {}

    note_id = str(uuid.uuid4())

    timestamp = current_time()

    note = {
        "id": note_id,

        "title": data.get("title", ""),

        "content": data.get("content", ""),

        "tags": data.get("tags", []),

        "color": data.get(
            "color",
            "lavender"
        ),

        "folder_id": data.get(
            "folder_id"
        ),

        "pinned": False,

        # Never change this later
        "created_at": timestamp,

        "updated_at": timestamp
    }

    write_json(
        note_key(uid, note_id),
        note
    )

    add_history(
        uid,
        "created",
        note
    )

    return jsonify(note), 201


# =========================================================
# UPDATE NOTE
# =========================================================


@app.route("/api/notes/<note_id>", methods=["PUT"])
def update_note(note_id):

    user = get_current_user()

    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    uid = user["uid"]

    key = note_key(uid, note_id)

    try:
        note = read_json(key)

    except Exception:

        return jsonify({
            "error": "Note not found"
        }), 404


    data = request.get_json() or {}

    changed = False


    # ---------------------------------------------
    # TITLE
    # ---------------------------------------------

    if (
        "title" in data and
        data["title"] != note.get("title", "")
    ):

        note["title"] = data["title"]

        changed = True


    # ---------------------------------------------
    # CONTENT
    # ---------------------------------------------

    if (
        "content" in data and
        data["content"] != note.get("content", "")
    ):

        note["content"] = data["content"]

        changed = True


    # ---------------------------------------------
    # TAGS
    # ---------------------------------------------

    if (
        "tags" in data and
        data["tags"] != note.get("tags", [])
    ):

        note["tags"] = data["tags"]

        changed = True


    # ---------------------------------------------
    # COLOR
    # ---------------------------------------------

    if (
        "color" in data and
        data["color"] != note.get(
            "color",
            "lavender"
        )
    ):

        note["color"] = data["color"]

        changed = True


    # ---------------------------------------------
    # FOLDER
    # ---------------------------------------------

    if (
        "folder_id" in data and
        data["folder_id"] != note.get(
            "folder_id"
        )
    ):

        note["folder_id"] = data["folder_id"]

        changed = True


    # ---------------------------------------------
    # PINNED
    # ---------------------------------------------

    if (
        "pinned" in data and
        data["pinned"] != note.get(
            "pinned",
            False
        )
    ):

        note["pinned"] = data["pinned"]

        changed = True


    # ---------------------------------------------
    # SAVE + HISTORY
    # ---------------------------------------------

    if changed:

        note["updated_at"] = current_time()


        write_json(
            key,
            note
        )


        # IMPORTANT:
        # Create history entry only when
        # something actually changed.

        add_history(
            uid,
            "updated",
            note
        )


    return jsonify(note)



# =========================================================
# PIN / UNPIN
# =========================================================

@app.route("/api/notes/<note_id>/pin", methods=["PUT"])
def toggle_pin(note_id):

    user = get_current_user()

    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    uid = user["uid"]

    key = note_key(uid, note_id)

    try:
        note = read_json(key)

    except Exception:
        return jsonify({
            "error": "Note not found"
        }), 404

    note["pinned"] = not note.get(
        "pinned",
        False
    )

    note["updated_at"] = current_time()

    write_json(key, note)

    action = (
        "pinned"
        if note["pinned"]
        else "unpinned"
    )

    add_history(
        uid,
        action,
        note
    )

    return jsonify(note)


# =========================================================
# MOVE NOTE TO TRASH
# =========================================================

@app.route("/api/notes/<note_id>/trash", methods=["PUT"])
def move_to_trash(note_id):

    user = get_current_user()

    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    uid = user["uid"]

    active_key = note_key(uid, note_id)
    deleted_key = trash_key(uid, note_id)

    try:
        note = read_json(active_key)

    except Exception:
        return jsonify({
            "error": "Note not found"
        }), 404

    note["deleted_at"] = current_time()

    write_json(
        deleted_key,
        note
    )

    s3.delete_object(
        Bucket=BUCKET_NAME,
        Key=active_key
    )

    add_history(
        uid,
        "moved_to_trash",
        note
    )

    return jsonify({
        "message": "Note moved to trash"
    })


# =========================================================
# GET TRASH
# =========================================================

@app.route("/api/trash", methods=["GET"])
def get_trash():

    user = get_current_user()

    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    uid = user["uid"]

    prefix = f"users/{uid}/trash/"

    response = s3.list_objects_v2(
        Bucket=BUCKET_NAME,
        Prefix=prefix
    )

    notes = []

    for obj in response.get("Contents", []):

        try:
            notes.append(
                read_json(obj["Key"])
            )

        except Exception:
            pass

    notes.sort(
        key=lambda x: x.get(
            "deleted_at",
            ""
        ),
        reverse=True
    )

    return jsonify(notes)


# =========================================================
# RESTORE
# =========================================================

@app.route("/api/trash/<note_id>/restore", methods=["PUT"])
def restore_note(note_id):

    user = get_current_user()

    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    uid = user["uid"]

    trash = trash_key(uid, note_id)
    active = note_key(uid, note_id)

    try:
        note = read_json(trash)

    except Exception:
        return jsonify({
            "error": "Note not found in trash"
        }), 404

    note.pop(
        "deleted_at",
        None
    )

    note["updated_at"] = current_time()

    write_json(
        active,
        note
    )

    s3.delete_object(
        Bucket=BUCKET_NAME,
        Key=trash
    )

    add_history(
        uid,
        "restored",
        note
    )

    return jsonify(note)


# =========================================================
# PERMANENT DELETE
# =========================================================

@app.route("/api/trash/<note_id>", methods=["DELETE"])
def permanent_delete(note_id):

    user = get_current_user()

    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    uid = user["uid"]

    key = trash_key(uid, note_id)

    try:
        note = read_json(key)

    except Exception:
        return jsonify({
            "error": "Note not found"
        }), 404

    s3.delete_object(
        Bucket=BUCKET_NAME,
        Key=key
    )

    add_history(
        uid,
        "permanently_deleted",
        note
    )

    return jsonify({
        "message": "Note permanently deleted"
    })


# =========================================================
# FOLDERS - GET
# =========================================================

@app.route("/api/folders", methods=["GET"])
def get_folders():

    user = get_current_user()

    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    uid = user["uid"]

    prefix = f"users/{uid}/folders/"

    response = s3.list_objects_v2(
        Bucket=BUCKET_NAME,
        Prefix=prefix
    )

    folders = []

    for obj in response.get("Contents", []):

        try:
            folders.append(
                read_json(obj["Key"])
            )

        except Exception:
            pass

    return jsonify(folders)


# =========================================================
# CREATE FOLDER
# =========================================================

@app.route("/api/folders", methods=["POST"])
def create_folder():

    user = get_current_user()

    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    uid = user["uid"]

    data = request.get_json() or {}

    name = data.get(
        "name",
        ""
    ).strip()

    if not name:

        return jsonify({
            "error": "Folder name is required"
        }), 400

    folder_id = str(uuid.uuid4())

    timestamp = current_time()

    folder = {
        "id": folder_id,
        "name": name,
        "created_at": timestamp,
        "updated_at": timestamp
    }

    write_json(
        folder_key(
            uid,
            folder_id
        ),
        folder
    )

    return jsonify(folder), 201


# =========================================================
# DELETE FOLDER
# =========================================================

@app.route("/api/folders/<folder_id>", methods=["DELETE"])
def delete_folder(folder_id):

    user = get_current_user()

    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    uid = user["uid"]

    key = folder_key(
        uid,
        folder_id
    )

    try:
        read_json(key)

    except Exception:
        return jsonify({
            "error": "Folder not found"
        }), 404

    # Remove folder assignment
    prefix = f"users/{uid}/notes/"

    response = s3.list_objects_v2(
        Bucket=BUCKET_NAME,
        Prefix=prefix
    )

    for obj in response.get("Contents", []):

        try:

            note = read_json(
                obj["Key"]
            )

            if note.get(
                "folder_id"
            ) == folder_id:

                note["folder_id"] = None
                note["updated_at"] = current_time()

                write_json(
                    obj["Key"],
                    note
                )

        except Exception:
            pass

    s3.delete_object(
        Bucket=BUCKET_NAME,
        Key=key
    )

    return jsonify({
        "message": "Folder deleted"
    })


# =========================================================
# HISTORY
# =========================================================

@app.route("/api/history", methods=["GET"])
def get_history():

    user = get_current_user()

    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    uid = user["uid"]

    prefix = f"users/{uid}/history/"

    response = s3.list_objects_v2(
        Bucket=BUCKET_NAME,
        Prefix=prefix
    )

    history_items = []

    for obj in response.get("Contents", []):

        try:

            history_items.append(
                read_json(obj["Key"])
            )

        except Exception:
            pass

    history_items.sort(
        key=lambda x: x.get(
            "timestamp",
            ""
        ),
        reverse=True
    )

    return jsonify(history_items)


# =========================================================
# UPDATE PROFILE NAME
# =========================================================

@app.route("/api/profile", methods=["PUT"])
def update_profile():

    user = get_current_user()

    if not user:
        return jsonify({
            "error": "Unauthorized"
        }), 401

    uid = user["uid"]

    data = request.get_json() or {}

    display_name = data.get(
        "displayName",
        ""
    ).strip()

    if not display_name:
        return jsonify({
            "error": "Name cannot be empty"
        }), 400

    if len(display_name) > 50:
        return jsonify({
            "error": "Name must be 50 characters or less"
        }), 400

    ref = db.collection(
        "users"
    ).document(uid)

    # Update only the display name.
    # Other profile information remains unchanged.
    ref.set(
        {
            "displayName": display_name
        },
        merge=True
    )

    return jsonify({
        "message": "Profile updated successfully",
        "displayName": display_name
    })


# =========================================================
# RUN
# =========================================================

if __name__ == "__main__":

    app.run(
        host="0.0.0.0",
        port=5000,
        debug=True
    )


