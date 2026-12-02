import pandas as pd
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder
from sklearn.ensemble import RandomForestRegressor
import joblib

# Load dataset
data = pd.read_csv("backend/dataset/food_data.csv")

# Input and Output
X = data[["food_name", "temperature", "humidity", "transport_days"]]
y = data["remaining_shelf_life"]

# Preprocessing
preprocessor = ColumnTransformer(
    transformers=[
        ("cat", OneHotEncoder(handle_unknown="ignore"), ["food_name"]),
        ("num", "passthrough", ["temperature", "humidity", "transport_days"])
    ]
)

# Complete pipeline
model = Pipeline([
    ("preprocessor", preprocessor),
    ("regressor", RandomForestRegressor(n_estimators=100, random_state=42))
])

# Train model
model.fit(X, y)

# Save model
joblib.dump(model, "backend/food_predictor_model.pkl")

print("Model trained successfully!")