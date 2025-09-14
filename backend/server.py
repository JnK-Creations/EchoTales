from fastapi import FastAPI, APIRouter, HTTPException, Depends, File, UploadFile, Form
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timedelta, timezone
import jwt
from passlib.context import CryptContext
from elevenlabs import ElevenLabs
import base64
import io

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security setup
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()
JWT_SECRET_KEY = os.environ.get('JWT_SECRET_KEY')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_TIME = timedelta(days=7)

# ElevenLabs client
eleven_client = ElevenLabs(api_key=os.environ.get('ELEVENLABS_API_KEY'))

# Create the main app without a prefix
app = FastAPI(title="EchoTales API", description="Text-to-Speech Application with ElevenLabs")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Predefined popular voices for dropdown
POPULAR_VOICES = [
    {"id": "21m00Tcm4TlvDq8ikWAM", "name": "Rachel", "description": "Young American Female"},
    {"id": "AZnzlk1XvdvUeBnXmlld", "name": "Domi", "description": "Strong American Female"},
    {"id": "EXAVITQu4vr4xnSDxMaL", "name": "Bella", "description": "American Female"},
    {"id": "ErXwobaYiN019PkySvjV", "name": "Antoni", "description": "American Male"},
    {"id": "MF3mGyEYCl7XYWbV9V6O", "name": "Elli", "description": "American Female"},
    {"id": "TxGEqnHWrfWFTfGW9XjX", "name": "Josh", "description": "American Male"},
    {"id": "VR6AewLTigWG4xSOukaG", "name": "Arnold", "description": "American Male"},
    {"id": "pNInz6obpgDQGcFmaJgB", "name": "Adam", "description": "American Male"},
    {"id": "yoZ06aMxZJJ28mfd3POQ", "name": "Sam", "description": "American Male"},
    {"id": "CwhRBWXzGAHq8TQ4Fs17", "name": "Sarah", "description": "American Female"}
]

# Helper functions
def prepare_for_mongo(data):
    """Prepare data for MongoDB storage"""
    if isinstance(data, dict):
        if 'created_at' in data and isinstance(data['created_at'], datetime):
            data['created_at'] = data['created_at'].isoformat()
        if 'updated_at' in data and isinstance(data['updated_at'], datetime):
            data['updated_at'] = data['updated_at'].isoformat()
    return data

def parse_from_mongo(item):
    """Parse data from MongoDB"""
    if isinstance(item, dict):
        if 'created_at' in item and isinstance(item['created_at'], str):
            item['created_at'] = datetime.fromisoformat(item['created_at'])
        if 'updated_at' in item and isinstance(item['updated_at'], str):
            item['updated_at'] = datetime.fromisoformat(item['updated_at'])
    return item

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + JWT_EXPIRATION_TIME
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
        
        user = await db.users.find_one({"id": user_id})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        return User(**user)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token has expired")
    except jwt.JWTError:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")

# Models
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    username: str
    hashed_password: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    is_active: bool = True

class UserCreate(BaseModel):
    email: EmailStr
    username: str
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str

class UserResponse(BaseModel):
    id: str
    email: str
    username: str
    created_at: datetime

class Voice(BaseModel):
    id: str
    name: str
    description: str

class TTSRequest(BaseModel):
    text: str
    voice_id: str
    stability: float = 0.5
    similarity_boost: float = 0.5
    style: float = 0.0
    use_speaker_boost: bool = True

class TTSResponse(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    audio_url: str
    text: str
    voice_id: str
    voice_name: str
    user_id: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SavedTTS(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    text: str
    voice_id: str
    voice_name: str
    audio_url: str
    user_id: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SaveTTSRequest(BaseModel):
    title: str
    tts_id: str

# Routes
@api_router.get("/")
async def root():
    return {"message": "Welcome to EchoTales API"}

# Authentication routes
@api_router.post("/auth/register", response_model=UserResponse)
async def register(user_data: UserCreate):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    existing_username = await db.users.find_one({"username": user_data.username})
    if existing_username:
        raise HTTPException(status_code=400, detail="Username already taken")
    
    # Create user
    hashed_password = get_password_hash(user_data.password)
    user = User(
        email=user_data.email,
        username=user_data.username,
        hashed_password=hashed_password
    )
    
    user_dict = prepare_for_mongo(user.dict())
    await db.users.insert_one(user_dict)
    
    return UserResponse(**user.dict())

@api_router.post("/auth/login", response_model=Token)
async def login(user_data: UserLogin):
    user = await db.users.find_one({"email": user_data.email})
    if not user or not verify_password(user_data.password, user["hashed_password"]):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    
    access_token = create_access_token(data={"sub": user["id"]})
    return {"access_token": access_token, "token_type": "bearer"}

@api_router.get("/auth/me", response_model=UserResponse)
async def get_current_user_info(current_user: User = Depends(get_current_user)):
    return UserResponse(**current_user.dict())

# TTS routes
@api_router.get("/voices", response_model=List[Voice])
async def get_voices():
    """Get list of popular voices"""
    return [Voice(**voice) for voice in POPULAR_VOICES]

@api_router.post("/tts", response_model=TTSResponse)
async def generate_tts(
    request: TTSRequest,
    current_user: User = Depends(get_current_user)
):
    """Generate text-to-speech audio using ElevenLabs"""
    try:
        # Find voice name
        voice_name = next((v["name"] for v in POPULAR_VOICES if v["id"] == request.voice_id), "Unknown")
        
        # Generate audio using ElevenLabs
        audio_generator = eleven_client.text_to_speech.convert(
            text=request.text,
            voice_id=request.voice_id,
            model_id="eleven_multilingual_v2",
            voice_settings={
                "stability": request.stability,
                "similarity_boost": request.similarity_boost,
                "style": request.style,
                "use_speaker_boost": request.use_speaker_boost
            }
        )
        
        # Collect audio data
        audio_data = b""
        for chunk in audio_generator:
            audio_data += chunk
        
        # Convert to base64 for storage/transfer
        audio_b64 = base64.b64encode(audio_data).decode()
        
        # Create response
        tts_response = TTSResponse(
            audio_url=f"data:audio/mpeg;base64,{audio_b64}",
            text=request.text,
            voice_id=request.voice_id,
            voice_name=voice_name,
            user_id=current_user.id
        )
        
        # Save to database
        tts_dict = prepare_for_mongo(tts_response.dict())
        await db.tts_generations.insert_one(tts_dict)
        
        return tts_response
        
    except Exception as e:
        logging.error(f"Error generating TTS: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error generating TTS: {str(e)}")

@api_router.post("/tts/save", response_model=SavedTTS)
async def save_tts(
    request: SaveTTSRequest,
    current_user: User = Depends(get_current_user)
):
    """Save a generated TTS for later use"""
    # Find the TTS generation
    tts_gen = await db.tts_generations.find_one({"id": request.tts_id, "user_id": current_user.id})
    if not tts_gen:
        raise HTTPException(status_code=404, detail="TTS generation not found")
    
    # Create saved TTS
    saved_tts = SavedTTS(
        title=request.title,
        text=tts_gen["text"],
        voice_id=tts_gen["voice_id"],
        voice_name=tts_gen["voice_name"],
        audio_url=tts_gen["audio_url"],
        user_id=current_user.id
    )
    
    saved_dict = prepare_for_mongo(saved_tts.dict())
    await db.saved_tts.insert_one(saved_dict)
    
    return saved_tts

@api_router.get("/tts/saved", response_model=List[SavedTTS])
async def get_saved_tts(current_user: User = Depends(get_current_user)):
    """Get user's saved TTS"""
    saved_list = await db.saved_tts.find({"user_id": current_user.id}).sort("created_at", -1).to_list(100)
    return [SavedTTS(**parse_from_mongo(item)) for item in saved_list]

@api_router.delete("/tts/saved/{tts_id}")
async def delete_saved_tts(tts_id: str, current_user: User = Depends(get_current_user)):
    """Delete a saved TTS"""
    result = await db.saved_tts.delete_one({"id": tts_id, "user_id": current_user.id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Saved TTS not found")
    return {"message": "TTS deleted successfully"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()