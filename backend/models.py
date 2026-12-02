from sqlalchemy import Column, Integer, String, Float
from backend.database import Base


class PredictionHistory(Base):
    __tablename__ = "prediction_history"

    id = Column(Integer, primary_key=True, index=True)
    food_name = Column(String, nullable=False)
    temperature = Column(Float, nullable=False)
    humidity = Column(Float, nullable=False)
    transport_days = Column(Integer, nullable=False)
    remaining_shelf_life = Column(Float, nullable=False)
    status = Column(String, nullable=False)