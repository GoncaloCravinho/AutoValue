import pandas as pd
import joblib
import json

from pathlib import Path


# Load machine learning artifact

MODEL_PATH = (
    Path(__file__).resolve().parents[2]
    / "models"
    / "autovalue_model.joblib"
)

artifact = joblib.load(MODEL_PATH)

model = artifact["model"]
categories = artifact["categories"]
features = artifact["features"]


# Load valid brand-model combinations

MODELS_BY_BRAND_PATH = (
    Path(__file__).resolve().parents[3]
    / "data"
    / "models_by_brand.json"
)

with MODELS_BY_BRAND_PATH.open(encoding="utf-8") as file:
    models_by_brand = json.load(file)


# Validate input categories and brand-model combination

def validate_categories(data: dict) -> None:

    for col, allowed_values in categories.items():

        if data[col] not in allowed_values:
            raise ValueError(
                f"Invalid value for {col}: {data[col]}"
            )

    brand = data["brand"]
    car_model = data["model"]

    if car_model not in models_by_brand.get(brand, []):
        raise ValueError(
            f"Invalid model for {brand}: {car_model}"
        )


# Predict vehicle market price

def predict_price(data: dict) -> float:

    validate_categories(data)

    X = pd.DataFrame([data], columns=features)

    for col, allowed_values in categories.items():
        X[col] = pd.Categorical(
            X[col],
            categories=allowed_values
        )

    prediction = model.predict(X)[0]

    return float(prediction)


# Predict market price by mileage

def predict_mileage_insights(data: dict) -> dict:

    validate_categories(data)

    mileage_values = list(range(0, 200001, 10000))

    observations = [
        {**data, "mileage": mileage}
        for mileage in mileage_values
    ]

    X = pd.DataFrame(observations, columns=features)

    for col, allowed_values in categories.items():
        X[col] = pd.Categorical(
            X[col],
            categories=allowed_values
        )

    predictions = model.predict(X)

    return {
        "mileage": mileage_values,
        "estimated_prices": [
            round(float(price), 2)
            for price in predictions
        ]
    }