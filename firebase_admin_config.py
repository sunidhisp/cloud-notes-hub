import os
import firebase_admin
from firebase_admin import credentials, firestore

SERVICE_ACCOUNT = os.path.join(
    os.path.dirname(__file__),
    "serviceAccountKey.json"
)

if not firebase_admin._apps:
    cred = credentials.Certificate(SERVICE_ACCOUNT)
    firebase_admin.initialize_app(cred)

db = firestore.client()