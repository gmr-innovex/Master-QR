from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pymongo import MongoClient
from datetime import datetime, timezone
import random, string
import easyocr
import re
from fastapi import UploadFile, File


app = FastAPI()
class VerifyRequest(BaseModel):
    passport_no: str
    pnr: str
reader = easyocr.Reader(['en'], gpu=False)
# Allow CORS for local frontend during development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------------
# MongoDB Connection
# -------------------------
client = MongoClient("mongodb://localhost:27017/")
db = client["boarding_system"]

groups_collection = db["groups"]
passengers_collection = db["passengers"]

# -------------------------
# MODELS
# -------------------------

class GroupCreate(BaseModel):
    flight_no: str

class PassengerCreate(BaseModel):
    group_id: str
    passport_no: str
    pnr: str
    name: str

# -------------------------
# HELPERS
# -------------------------

def generate_group_id():
    return "GRP-" + ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))
def extract_passport_number(image_path):
    results = reader.readtext(image_path)

    passport_no = None

    for (_, text, _) in results:
        clean = text.replace(" ", "").upper()

        # Passport number pattern (example: A12345678)
        if re.match(r'[A-Z][0-9]{7,8}', clean):
            passport_no = clean
            break

    return passport_no

# -------------------------
# GROUP APIs (MASTER QR)
# -------------------------

@app.post("/group/create")
def create_group(group: GroupCreate):
    group_doc = {
        "group_id": generate_group_id(),
        "flight_no": group.flight_no,
        "status": "active",
        "created_at": datetime.now(timezone.utc)
    }

    result = groups_collection.insert_one(group_doc)

    return {
        "id": str(result.inserted_id),
        "group_id": group_doc["group_id"],
        "flight_no": group_doc["flight_no"],
        "status": group_doc["status"]
    }

@app.get("/group/all")
def get_all_groups():
    groups = []
    for g in groups_collection.find():
        g["_id"] = str(g["_id"])
        groups.append(g)
    return groups

# -------------------------
# PASSENGER APIs
# -------------------------

@app.post("/passenger/add")
def add_passenger(passenger: PassengerCreate):
    # Check group exists
    group = groups_collection.find_one({"group_id": passenger.group_id})
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    passenger_doc = {
        "group_id": passenger.group_id,
        "passport_no": passenger.passport_no,
        "pnr": passenger.pnr,
        "name": passenger.name,
        "status": "in_progress",
        "created_at": datetime.now(timezone.utc)
    }

    result = passengers_collection.insert_one(passenger_doc)

    return {
        "message": "Passenger saved",
        "passenger_id": str(result.inserted_id)
    }

@app.get("/passenger/group/{group_id}")
def get_passengers_by_group(group_id: str):
    passengers = []
    for p in passengers_collection.find({"group_id": group_id}):
        p["_id"] = str(p["_id"])
        passengers.append(p)
    return passengers
@app.post("/verify")
def verify_passenger(data: VerifyRequest):
    passenger = db.passengers.find_one({
        "passport_no": data.passport_no,
        "pnr": data.pnr
    })
    return { "valid": bool(passenger) }


@app.put("/passenger/finish/{passport_no}")
def finish_passenger(passport_no: str):
    result = passengers_collection.update_one(
        {"passport_no": passport_no},
        {"$set": {"status": "finished"}}
    )

    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Passenger not found")

    return {"message": "Passenger finished"}
@app.post("/verify")
def verify(data: dict):
    code = data["code"]

    passenger = passengers_collection.find_one({"boarding_id": code})

    if not passenger:
        return {"status": "INVALID"}

    return {
        "passport": passenger["passport"],
        "pnr": passenger["pnr"],
        "status": passenger["status"]
    }
@app.post("/passport/scan")
async def scan_passport(file: UploadFile = File(...)):

    image_path = f"temp_{file.filename}"

    with open(image_path, "wb") as f:
        f.write(await file.read())

    passport_no = extract_passport_number(image_path)

    if not passport_no:
        raise HTTPException(status_code=400, detail="Passport number not found")

    return {
        "passport_no": passport_no
    }
