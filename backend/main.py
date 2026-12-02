from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import joblib
import pandas as pd

from backend.database import SessionLocal, engine, Base
from backend.models import PredictionHistory


Base.metadata.create_all(bind=engine)


app = FastAPI()


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


model = joblib.load("backend/food_predictor_model.pkl")



class FoodData(BaseModel):
    food_name: str
    temperature: float
    humidity: float
    transport_days: int



@app.get("/")
def home():
    return {
        "message": "Welcome to Perishable Food Logistics Waste Predictor"
    }



@app.post("/predict")
def predict(data: FoodData):


    input_data = pd.DataFrame([{

        "food_name": data.food_name,
        "temperature": data.temperature,
        "humidity": data.humidity,
        "transport_days": data.transport_days

    }])


    prediction = float(model.predict(input_data)[0])


    # Status classification

    if prediction > 5:
        status = "Safe"

    elif prediction > 2:
        status = "Warning"

    else:
        status = "Spoiled"



    db = SessionLocal()


    history = PredictionHistory(

        food_name=data.food_name,
        temperature=data.temperature,
        humidity=data.humidity,
        transport_days=data.transport_days,
        remaining_shelf_life=round(prediction, 1),
        status=status

    )


    db.add(history)
    db.commit()
    db.close()



    return {

        "food_name": data.food_name,
        "remaining_shelf_life": str(round(prediction, 1)) + " days",
        "status": status

    }



@app.get("/history")
def get_history():

    db = SessionLocal()

    records = db.query(PredictionHistory).all()

    db.close()


    return records