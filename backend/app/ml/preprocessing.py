from sklearn.preprocessing import StandardScaler

from .feature_selection import select_features


def preprocess_features(df):

    # Select the numerical features
    X = select_features(df)

    # Create the scaler
    scaler = StandardScaler()

    # Fit and transform the features
    X_scaled = scaler.fit_transform(X)

    return X_scaled, scaler