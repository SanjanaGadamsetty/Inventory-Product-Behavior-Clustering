# Inventory Product Behavior Clustering
# Complete Notebook Documentation

## Project Overview

**Project:** Inventory Product Behavior Clustering  
**Machine Learning Type:** Unsupervised Learning  
**Primary Objective:** Group products based on their inventory and demand behaviour using clustering algorithms.

### Dataset Overview

Our dataset contains 3,500 product records and 7 columns.

| Feature | Description |
|---|---|
| `sku_id` | Unique product identifier |
| `sales_frequency_month` | Monthly sales frequency |
| `average_monthly_demand` | Average monthly demand |
| `demand_variability_cv` | Demand variability coefficient of variation |
| `supplier_lead_time_days` | Supplier lead time in days |
| `stockout_events_12m` | Stockout events during the last 12 months |
| `storage_volume_litres` | Product storage volume |

We use six numerical features for clustering. `sku_id` is retained for identification and product lookup but excluded from the clustering feature matrix.

---

# 01. Data Understanding

**File:** `01_data_understanding.ipynb`

## 1. Objective

The purpose of this notebook is to understand the structure, quality and basic characteristics of the dataset before performing any machine learning operations.

We need to understand what information is available, identify the data types, inspect sample records and determine whether the dataset is suitable for our problem.

## 2. Code Implementation

### Import Pandas

```python
import pandas as pd
```

**What does it do?**

Pandas is a Python library used for data manipulation and analysis.

We use it because our dataset is stored in CSV format and we need a convenient structure to inspect, filter and manipulate tabular data.

**Why Pandas?**

Advantages:
- Easy CSV and Excel loading.
- Provides DataFrame and Series structures.
- Supports missing-value analysis.
- Provides statistical summaries.
- Integrates well with Scikit-learn.

Disadvantages:
- Large datasets may consume significant memory.
- Some operations can be slower than optimized alternatives.

Alternatives:
- Polars: Useful for fast, memory-efficient DataFrame operations.
- PySpark: Suitable for distributed processing of very large datasets.
- NumPy: Excellent for numerical operations but less convenient for labelled tabular data.

### Load the dataset

```python
df = pd.read_csv(
    "../dataset/raw/10_inventory_product_behavior.csv"
)
```

**What does it do?**

Reads the CSV file and stores its contents in a Pandas DataFrame named `df`.

**Why `read_csv()`?**

Our source data is a CSV file. Pandas provides a direct function to load it.

Advantages:
- Simple syntax.
- Automatically detects common data types.
- Supports different delimiters and encoding options.

Disadvantages:
- Loads the dataset into memory.
- Relative file paths depend on the notebook's working directory.

Alternatives:
- `pd.read_excel()` for Excel files.
- `pd.read_parquet()` for Parquet files.
- `pd.read_json()` for JSON data.
- `pd.read_sql()` for database tables.

### Inspect the first five records

```python
df.head()
```

**Purpose:** Displays the first five rows.

Why?
- Checks whether the dataset loaded correctly.
- Helps understand column names and sample values.
- Makes it easier to identify unexpected formatting.

Alternative:

```python
df.head(10)
```

Displays ten records instead of five.

Other useful methods:
- `df.tail()` – Last records.
- `df.sample(5)` – Random sample of five records.

### Check dataset dimensions

```python
print("Number of rows:", df.shape[0])
print("Number of columns:", df.shape[1])
```

**Purpose:** Determines the number of records and features.

Our dataset:

- Rows: 3,500
- Columns: 7

Why `shape`?

It gives both dimensions directly without iterating through the dataset.

Alternative:

```python
len(df)
```

Returns the number of rows only.

### Inspect column names

```python
print(df.columns.tolist())
```

**Purpose:** Retrieves all column names.

Why?
- Helps identify available features.
- Prevents accidental use of incorrect column names.
- Useful when defining feature lists.

### Inspect data types and null counts

```python
df.info()
```

**Purpose:** Displays:
- Column names.
- Non-null counts.
- Data types.
- Memory usage.

Why?
We need to verify that numerical features are represented as numerical data rather than strings.

Alternative:

```python
df.dtypes
```

Displays only data types.

### Generate descriptive statistics

```python
df.describe()
```

**Purpose:** Calculates:

| Statistic | Meaning |
|---|---|
| Count | Number of non-null observations |
| Mean | Arithmetic average |
| Std | Standard deviation |
| Min | Minimum value |
| 25% | First quartile |
| 50% | Median |
| 75% | Third quartile |
| Max | Maximum value |

Why?
These statistics help us understand the scale, spread and range of numerical features.

Alternative:

```python
df.describe(include="all")
```

Includes summaries for non-numerical columns as well.

## 3. Findings

- 3,500 records.
- Seven columns.
- Six numerical features.
- One product identifier.
- No missing values were found.
- All 3,500 product identifiers are unique.

## 4. Why this notebook matters

Data understanding prevents us from blindly applying algorithms to unsuitable data.

It establishes the foundation for all subsequent experiments.

---

# 02. Exploratory Data Analysis (EDA)

**File:** `02_exploratory_data_analysis.ipynb`

## 1. Objective

EDA helps us discover patterns, distributions, unusual observations and relationships between features.

Instead of immediately training a model, we investigate how the data behaves.

## 2. Numerical feature selection

```python
numerical_columns = df.select_dtypes(
    include="number"
).columns

print(numerical_columns)
```

**What does it do?**

Selects columns containing numerical data types.

Why?
Clustering algorithms such as K-Means require numerical feature representations.

Advantages:
- Automatically identifies numerical columns.
- Avoids manually specifying every numerical column.

Disadvantages:
- It may include numerical identifiers that should not be used as features.
- Numerical data types do not guarantee that a feature is meaningful for clustering.

Alternative:

```python
numerical_columns = [
    "sales_frequency_month",
    "average_monthly_demand",
    "demand_variability_cv",
    "supplier_lead_time_days",
    "stockout_events_12m",
    "storage_volume_litres"
]
```

Explicit feature selection offers more control.

## 3. Missing-value analysis

```python
df.isnull().sum()
```

**What does it do?**

Counts missing values in each column.

Why?
Missing values can cause problems in machine learning algorithms.

Advantages:
- Simple and fast.
- Identifies columns requiring further treatment.

Disadvantages:
- Does not determine why values are missing.
- Does not decide how missing values should be handled.

Alternatives:
- Mean imputation.
- Median imputation.
- Mode imputation.
- KNN imputation.
- Dropping records when justified.

For our dataset, no missing values were detected, so imputation was unnecessary.

## 4. Duplicate analysis

```python
df.duplicated().sum()
```

**What does it do?**

Counts completely duplicated rows.

Why?
Duplicate records may unintentionally give certain products more influence during clustering.

Advantages:
- Easy to implement.
- Detects exact duplicate records.

Disadvantages:
- Does not detect semantically duplicated records with slightly different values.
- Duplicate SKU identifiers need separate investigation.

Alternative:

```python
df["sku_id"].duplicated().sum()
```

Checks duplicate product identifiers specifically.

Our dataset contains unique SKU identifiers and no duplicate rows.

## 5. Distribution analysis using histograms

```python
df[numerical_columns].hist(
    figsize=(15, 10),
    bins=20,
    edgecolor="black"
)

plt.tight_layout()
plt.show()
```

**What does it do?**

Creates histograms for numerical features.

Why?
We need to understand:
- Whether values are symmetric.
- Whether values are skewed.
- Whether observations are concentrated in particular ranges.
- Whether unusual distributions exist.

Advantages:
- Easy to understand.
- Displays distribution shape.
- Useful for detecting potential skewness.

Disadvantages:
- Appearance depends on the number of bins.
- Does not directly identify the cause of unusual observations.

Alternatives:
- KDE plots for smooth density estimates.
- Boxplots for spread and potential outliers.
- Violin plots for distribution shape and density.

## 6. Skewness analysis

```python
skewness = df[numerical_columns].skew()

print(skewness.sort_values(ascending=False))
```

**What does it do?**

Measures distribution asymmetry.

| Skewness | Interpretation |
|---|---|
| Approximately 0 | Symmetric |
| Positive | Right-skewed |
| Negative | Left-skewed |

Our dataset shows positive skewness in:
- Average monthly demand.
- Stockout events.

Why?
Strongly skewed features may influence distance-based algorithms and may benefit from transformations.

Advantages:
- Quantifies distribution asymmetry.
- Helps identify features worth investigating.

Disadvantages:
- Sensitive to extreme observations.
- Does not tell us which transformation is best.

Alternatives:
- Median and quartile comparisons.
- Histogram inspection.
- Robust statistical measures.

## 7. Outlier detection using IQR

```python
for column in numerical_columns:

    Q1 = df[column].quantile(0.25)
    Q3 = df[column].quantile(0.75)

    IQR = Q3 - Q1

    lower_bound = Q1 - 1.5 * IQR
    upper_bound = Q3 + 1.5 * IQR

    outliers = df[
        (df[column] < lower_bound) |
        (df[column] > upper_bound)
    ]

    print(column, ":", len(outliers))
```

**What does it do?**

Uses the Interquartile Range to identify observations outside conventional statistical boundaries.

Formula:

IQR = Q3 - Q1

Lower boundary = Q1 - 1.5 × IQR

Upper boundary = Q3 + 1.5 × IQR

Why IQR?
It is less sensitive to extreme observations than standard-deviation-based rules.

Advantages:
- Easy to calculate.
- Does not assume normally distributed data.
- Useful for exploratory outlier detection.

Disadvantages:
- Can flag valid observations.
- Does not understand business context.
- The 1.5 multiplier is a convention, not a universal rule.

Alternatives:
- Z-score method.
- Modified Z-score using MAD.
- Isolation Forest.
- Local Outlier Factor.

**Important project decision:** We do not automatically remove outliers. Products with unusually high demand or stockout events may represent meaningful inventory behaviour.

## 8. Correlation analysis

```python
correlation_matrix = df[numerical_columns].corr()
```

```python
sns.heatmap(
    correlation_matrix,
    annot=True,
    cmap="coolwarm",
    fmt=".2f"
)
```

**What does it do?**

Calculates pairwise Pearson correlation coefficients.

Values range from -1 to +1.

| Correlation | Meaning |
|---|---|
| +1 | Perfect positive linear relationship |
| 0 | No linear correlation |
| -1 | Perfect negative linear relationship |

Why?
We want to understand whether certain features move together.

Advantages:
- Quickly identifies linear relationships.
- Helps detect redundant features.
- Easy to visualize.

Disadvantages:
- Correlation does not imply causation.
- Pearson correlation does not capture all nonlinear relationships.
- Weak pairwise correlations do not prove that clustering is impossible.

Alternatives:
- Spearman correlation for monotonic relationships.
- Kendall correlation.
- Mutual information for more general dependence analysis.

## 9. Why EDA matters

EDA helps us choose preprocessing techniques based on observed data rather than assumptions.

It also gives us a foundation for interpreting our eventual clusters.

---

# 03. Data Preprocessing

**File:** `03_data_preprocessing.ipynb`

## 1. Objective

Prepare numerical features for clustering.

Distance-based algorithms are sensitive to differences in feature scales.

For example:

- Demand may range from 0.1 to 41.6.
- Storage volume may range from 0.12 to 99.99.
- Stockout events may range from 0 to 8.

Without scaling, features with larger numerical ranges can have disproportionate influence.

## 2. Feature selection

```python
FEATURES = [
    "sales_frequency_month",
    "average_monthly_demand",
    "demand_variability_cv",
    "supplier_lead_time_days",
    "stockout_events_12m",
    "storage_volume_litres"
]

sku_ids = df["sku_id"]

X = df[FEATURES]
```

**What does it do?**

Separates the product identifier from the numerical features.

Why?
`sku_id` is an identifier, not a meaningful numerical measurement of inventory behaviour.

Advantages:
- Prevents identifier values from distorting distances.
- Makes feature selection explicit.
- Keeps product identification available for later lookup.

Alternative:
Use a Pandas DataFrame with `drop()`:

```python
X = df.drop(columns=["sku_id"])
```

This is concise, but explicit feature selection is safer because it avoids accidentally including newly added numerical columns.

## 3. Standardization using StandardScaler

```python
from sklearn.preprocessing import StandardScaler

scaler = StandardScaler()

X_scaled = scaler.fit_transform(X)
```

**What does it do?**

Transforms each feature to approximately zero mean and unit standard deviation.

Formula:

z = (x - mean) / standard deviation

Why StandardScaler?
K-Means and many distance-based algorithms depend on distances between feature vectors.

Advantages:
- Places features on comparable scales.
- Works well when features are reasonably well-behaved.
- Commonly used with K-Means and Ward linkage.

Disadvantages:
- Sensitive to extreme values.
- Does not make distributions normal.
- Can compress the majority of observations when extreme values are present.

Alternatives:

### MinMaxScaler

Transforms values into a specified range, commonly 0 to 1.

Advantages:
- Preserves relative ordering.
- Useful when bounded feature ranges are required.

Disadvantages:
- Sensitive to extreme minimum and maximum values.

### RobustScaler

Uses the median and interquartile range.

Advantages:
- More resistant to outliers.
- Useful for skewed or heavy-tailed features.

Disadvantages:
- Does not guarantee unit variance.
- May not be the best choice for every dataset.

### Normalizer

Scales each individual sample to unit norm.

Advantages:
- Useful when direction matters more than magnitude.

Disadvantages:
- Changes the interpretation of individual product feature magnitudes.
- Not automatically suitable for our inventory measurements.

## 4. Verify scaling

```python
import numpy as np

print(np.mean(X_scaled, axis=0))
print(np.std(X_scaled, axis=0))
```

Expected:
- Means approximately zero.
- Standard deviations approximately one.

## 5. Compare original and scaled features

```python
scaled_df = pd.DataFrame(
    X_scaled,
    columns=FEATURES
)
```

Why?
Comparing both versions helps verify that scaling has been applied correctly.

## 6. Important improvement

In our separate experimental notebooks, we independently fit scalers for exploration.

For production, we must save and reuse the fitted scaler.

We should not fit a new scaler for every uploaded dataset or individual SKU lookup.

Otherwise, the model's feature representation becomes inconsistent.

---

# 04. K-Means Clustering

**File:** `04_kmeans_clustering.ipynb`

## 1. Objective

Group products into K clusters based on similarities in their numerical inventory features.

K-Means is an unsupervised learning algorithm.

It does not require predefined target labels.

## 2. Import KMeans

```python
from sklearn.cluster import KMeans
```

Why Scikit-learn?
It provides reliable implementations of common machine learning algorithms.

Alternatives:
- MiniBatchKMeans for larger datasets.
- Custom K-Means implementation for educational experimentation.

## 3. Create the model

```python
kmeans = KMeans(
    n_clusters=3,
    random_state=42,
    n_init=10
)
```

### Parameters

| Parameter | Purpose |
|---|---|
| `n_clusters` | Number of clusters |
| `random_state` | Reproducibility |
| `n_init` | Number of initialization attempts |

### Why K-Means?

Advantages:
- Simple and efficient.
- Scales reasonably well.
- Easy to interpret using cluster centroids.
- Suitable as a baseline clustering algorithm.

Disadvantages:
- Requires K in advance.
- Sensitive to outliers.
- Can converge to local solutions.
- Works best when clusters are reasonably compact and approximately spherical.
- Results can change with feature scaling.

Alternatives:
- Agglomerative Clustering.
- DBSCAN.
- Gaussian Mixture Models.
- K-Medoids.

## 4. Train and predict

```python
kmeans_labels = kmeans.fit_predict(X_scaled)
```

`fit_predict()`:
1. Learns cluster centres.
2. Assigns observations to their nearest centre.
3. Returns cluster labels.

Why use it?
It combines fitting and prediction for the training data in one operation.

Alternative:

```python
kmeans.fit(X_scaled)

kmeans_labels = kmeans.predict(X_scaled)
```

This separates model fitting from prediction.

The second approach is particularly useful when assigning clusters to new observations using an already fitted model.

## 5. Attach cluster labels

```python
kmeans_results = df[["sku_id"]].copy()

kmeans_results["cluster"] = kmeans_labels
```

Why?
The cluster label must remain associated with its original product identifier.

This allows us to retrieve product-level results later.

## 6. Cluster counts

```python
kmeans_results["cluster"].value_counts().sort_index()
```

Why?
A model can produce clusters that are mathematically valid but operationally unhelpful if almost all products belong to one group.

Cluster sizes help us investigate this.

## 7. Silhouette Score

```python
from sklearn.metrics import silhouette_score

score = silhouette_score(
    X_scaled,
    kmeans_labels
)
```

Silhouette measures how well each observation fits its assigned cluster compared with neighbouring clusters.

Range: -1 to +1.

- Near +1: Strong separation.
- Near 0: Overlapping clusters.
- Negative: Potentially poor assignments.

Advantages:
- Measures both cohesion and separation.
- Useful for comparing candidate cluster counts.

Disadvantages:
- Can be expensive on large datasets.
- May favour particular cluster structures.
- A high score does not automatically mean business usefulness.

Alternatives:
- Calinski-Harabasz Index.
- Davies-Bouldin Index.
- Adjusted Rand Index when reference labels exist.

## 8. Elbow Method

```python
inertia_values = []

k_values = range(2, 11)

for k in k_values:

    model = KMeans(
        n_clusters=k,
        random_state=42,
        n_init=10
    )

    model.fit(X_scaled)

    inertia_values.append(model.inertia_)
```

Inertia measures within-cluster sum of squared distances.

Why?
As K increases, inertia generally decreases. The elbow method looks for a point where additional clusters produce diminishing improvements.

Advantages:
- Simple.
- Computationally convenient.
- Helps identify candidate K values.

Disadvantages:
- The elbow may be unclear.
- Does not directly measure cluster separation.
- Choosing K visually can be subjective.

Alternatives:
- Silhouette analysis.
- Gap statistic.
- Calinski-Harabasz Index.
- Stability-based model selection.

## 9. Compare silhouette scores for different K values

```python
silhouette_values = []

for k in range(2, 11):

    model = KMeans(
        n_clusters=k,
        random_state=42,
        n_init=10
    )

    labels = model.fit_predict(X_scaled)

    score = silhouette_score(
        X_scaled,
        labels
    )

    silhouette_values.append(score)
```

Why?
We need more than inertia to justify our choice of K.

## 10. Final model

```python
final_kmeans = KMeans(
    n_clusters=best_k,
    random_state=42,
    n_init=20
)

final_labels = final_kmeans.fit_predict(X_scaled)
```

We increase `n_init` to 20 for the final experiment to reduce dependence on a poor initialization.

## 11. Cluster profiling

```python
final_results = df.copy()

final_results["cluster"] = final_labels

cluster_profiles = (
    final_results.groupby("cluster")[FEATURES].mean()
)
```

Why?
Cluster labels such as 0, 1 and 2 have no inherent business meaning.

We calculate feature averages to understand what distinguishes the groups.

Alternative:
Use medians instead of means.

Median profiles can be more robust when clusters contain extreme observations.

---

# 05. Agglomerative Clustering

**File:** `05_agglomerative_clustering.ipynb`

## 1. Objective

Explore hierarchical clustering as an alternative to K-Means.

Agglomerative Clustering follows a bottom-up approach.

Initially, each observation forms its own cluster.

The algorithm repeatedly merges the closest clusters until the requested number of clusters is reached.

## 2. Import the algorithm

```python
from sklearn.cluster import AgglomerativeClustering
```

Why?
Scikit-learn provides an efficient implementation of hierarchical agglomerative clustering.

## 3. Create the model

```python
agg_model = AgglomerativeClustering(
    n_clusters=best_k,
    linkage="ward"
)
```

### Why Ward linkage?

Ward linkage merges clusters in a way that minimizes the increase in within-cluster variance.

Advantages:
- Often produces compact clusters.
- Works naturally with Euclidean distance.
- Provides a useful comparison with K-Means.

Disadvantages:
- Requires Euclidean distance.
- Can be sensitive to outliers.
- Hierarchical merging decisions cannot be reversed.
- Standard implementations can become expensive for large datasets.

Alternatives:

| Linkage | Behaviour |
|---|---|
| Single | Uses minimum pairwise distance |
| Complete | Uses maximum pairwise distance |
| Average | Uses average pairwise distance |
| Ward | Minimizes increase in within-cluster variance |

## 4. Fit and predict cluster labels

```python
agg_labels = agg_model.fit_predict(X_scaled)
```

Why?
It fits the hierarchical model and returns the resulting cluster assignments.

Important limitation:
Standard `AgglomerativeClustering` does not provide a conventional `predict()` method for assigning unseen products.

For new products, we need another documented assignment strategy or must refit the hierarchy.

## 5. Compare linkage methods

```python
linkage_methods = [
    "ward",
    "complete",
    "average"
]

for method in linkage_methods:

    model = AgglomerativeClustering(
        n_clusters=best_k,
        linkage=method
    )

    labels = model.fit_predict(X_scaled)

    score = silhouette_score(
        X_scaled,
        labels
    )

    print(method, score)
```

Why?
Different linkage methods define cluster distances differently.

Comparing them helps us understand how merging strategy affects the resulting groups.

## 6. Silhouette evaluation

We use the same silhouette metric as K-Means.

This provides a common cluster-separation measure, although it does not capture every aspect of clustering quality.

## 7. Why not use Agglomerative as our only algorithm?

It can be valuable when:
- Hierarchical structure matters.
- We want to investigate how groups merge.
- Dataset size is manageable.

It may be less suitable when:
- We frequently need to assign new products.
- The dataset becomes very large.
- Repeated full retraining is expensive.

Alternatives:
- K-Means for simpler reassignment.
- MiniBatchKMeans for large datasets.
- BIRCH for incremental clustering of larger datasets.

---

# 06. DBSCAN Clustering

**File:** `06_dbscan_clustering.ipynb`

## 1. Objective

Discover dense groups of products and identify observations that do not belong to sufficiently dense regions.

DBSCAN stands for:

Density-Based Spatial Clustering of Applications with Noise.

Unlike K-Means, DBSCAN does not require a predefined number of clusters.

## 2. Import DBSCAN

```python
from sklearn.cluster import DBSCAN
```

## 3. Understand its parameters

| Parameter | Meaning |
|---|---|
| `eps` | Maximum neighbourhood distance |
| `min_samples` | Minimum number of points required in an epsilon neighbourhood to establish a core point |

DBSCAN identifies:
- Core points.
- Border points.
- Noise points.

Noise receives label `-1`.

## 4. K-distance graph

```python
from sklearn.neighbors import NearestNeighbors

neighbors = NearestNeighbors(
    n_neighbors=5
)

neighbors_fit = neighbors.fit(X_scaled)

distances, indices = neighbors_fit.kneighbors(
    X_scaled
)

k_distances = np.sort(distances[:, -1])
```

We then plot the sorted neighbour distances.

Why?
The graph can help us identify a candidate range for `eps`.

Advantages:
- Provides a data-driven starting point.
- Helps understand density structure.

Disadvantages:
- The bend may not be obvious.
- Results depend on the selected neighbour count.
- It does not guarantee optimal parameters.

Alternatives:
- Grid search over candidate parameters.
- Domain-informed distance thresholds.
- Automated parameter-selection methods.

## 5. Train DBSCAN

```python
dbscan = DBSCAN(
    eps=0.5,
    min_samples=5
)

dbscan_labels = dbscan.fit_predict(X_scaled)
```

Why DBSCAN?

Advantages:
- Does not require the number of clusters in advance.
- Can discover non-spherical clusters.
- Identifies noise and unusual observations.
- Does not require random centroid initialization.

Disadvantages:
- Sensitive to `eps` and `min_samples`.
- Struggles when clusters have very different densities.
- High-dimensional data can make neighbourhood distances less informative.
- Does not provide a conventional prediction method for unseen samples.

Alternatives:
- OPTICS.
- HDBSCAN.
- K-Means.
- Agglomerative Clustering.

## 6. Count clusters and noise

```python
unique_labels = set(dbscan_labels)

n_clusters = len(
    unique_labels - {-1}
)

n_noise = np.sum(
    dbscan_labels == -1
)

noise_percentage = (
    n_noise / len(df)
) * 100
```

Why?
We need to understand whether DBSCAN discovered meaningful groups or classified most observations as noise.

## 7. Calculate silhouette score

```python
valid_mask = dbscan_labels != -1

valid_labels = dbscan_labels[valid_mask]

if len(set(valid_labels)) >= 2:

    score = silhouette_score(
        X_scaled[valid_mask],
        valid_labels
    )

else:
    print(
        "Silhouette Score cannot be calculated meaningfully."
    )
```

Why exclude noise?
The `-1` label represents noise, not an actual cluster.

We calculate the score only when at least two non-noise clusters exist.

Important:
The resulting silhouette score is conditional on the non-noise observations. Always report the noise percentage alongside it.

## 8. Parameter experimentation

```python
eps_values = [0.3, 0.5, 0.7, 0.9, 1.1]

min_samples_values = [5, 10, 15]

for eps in eps_values:

    for min_samples in min_samples_values:

        model = DBSCAN(
            eps=eps,
            min_samples=min_samples
        )

        labels = model.fit_predict(X_scaled)

        clusters = len(
            set(labels) - {-1}
        )

        noise = np.sum(labels == -1)

        print(eps, min_samples, clusters, noise)
```

Why?
DBSCAN performance depends heavily on parameter selection.

A systematic search helps us understand how parameter changes affect density groups and noise.

Alternatives:
- Randomized parameter exploration.
- OPTICS reachability analysis.
- HDBSCAN's density hierarchy.

## 9. Our observed challenge

In our initial model comparison:

- DBSCAN discovered one cluster.
- 3,492 observations were classified as noise.
- Noise percentage was approximately 99.77%.
- A meaningful silhouette score could not be calculated.

This indicates that the tested DBSCAN configuration did not produce a useful multi-cluster solution.

It does not establish that DBSCAN is inherently unsuitable for the dataset.

---

# 07. Model Comparison

**File:** `07_model_comparison.ipynb`

## 1. Objective

Compare K-Means, Agglomerative Clustering and DBSCAN under a common feature representation.

We want to determine which algorithm produces the most useful and explainable product groups.

## 2. Prepare common features

```python
FEATURES = [
    "sales_frequency_month",
    "average_monthly_demand",
    "demand_variability_cv",
    "supplier_lead_time_days",
    "stockout_events_12m",
    "storage_volume_litres"
]

X = df[FEATURES]

scaler = StandardScaler()

X_scaled = scaler.fit_transform(X)
```

Why?
All algorithms should initially operate on the same features and scaled representation.

This improves comparison consistency.

## 3. Train all three algorithms

### K-Means

```python
kmeans = KMeans(
    n_clusters=best_k,
    random_state=42,
    n_init=20
)

kmeans_labels = kmeans.fit_predict(X_scaled)
```

### Agglomerative

```python
agglomerative = AgglomerativeClustering(
    n_clusters=best_k,
    linkage="ward"
)

agg_labels = agglomerative.fit_predict(X_scaled)
```

### DBSCAN

```python
dbscan = DBSCAN(
    eps=0.5,
    min_samples=5
)

dbscan_labels = dbscan.fit_predict(X_scaled)
```

## 4. Create an evaluation function

```python
def evaluate_clustering(name, labels, X_scaled):

    unique_labels = set(labels)

    n_clusters = len(
        unique_labels - {-1}
    )

    n_noise = np.sum(
        labels == -1
    )

    noise_percentage = (
        n_noise / len(labels)
    ) * 100

    valid_mask = labels != -1

    valid_labels = labels[valid_mask]

    if len(set(valid_labels)) >= 2:

        score = silhouette_score(
            X_scaled[valid_mask],
            valid_labels
        )

    else:
        score = np.nan

    return {
        "Algorithm": name,
        "Clusters": n_clusters,
        "Noise Points": n_noise,
        "Noise Percentage": round(
            noise_percentage, 2
        ),
        "Silhouette Score": round(
            score, 4
        ) if not np.isnan(score) else np.nan
    }
```

Why create a function?

Advantages:
- Reduces repeated code.
- Makes evaluation reusable.
- Improves readability.
- Ensures consistent metric calculation.

Disadvantages:
- A single function may become difficult to maintain if it handles too many unrelated responsibilities.

Alternative:
Create a separate evaluation module with individual metric functions and a common evaluation service.

## 5. Comparison results

Our observed results:

| Algorithm | Clusters | Noise points | Noise % | Silhouette |
|---|---:|---:|---:|---:|
| K-Means | 3 | 0 | 0.00 | 0.1311 |
| Agglomerative | 3 | 0 | 0.00 | 0.0641 |
| DBSCAN | 1 | 3492 | 99.77 | N/A |

### Interpretation

**K-Means**

Highest silhouette score among the tested configurations.

However, 0.1311 is relatively low, indicating weak separation.

**Agglomerative**

Produced three clusters but had a lower silhouette score.

**DBSCAN**

Its tested configuration produced only one non-noise cluster and a very high noise percentage.

It needs further parameter investigation.

## 6. Important evaluation limitation

The current evaluation function calculates silhouette after removing noise points for all algorithms.

For K-Means and Agglomerative, there are no noise points, so all observations are included.

For DBSCAN, the score only measures the non-noise subset.

Therefore, DBSCAN's silhouette score must not be interpreted as directly equivalent to a score calculated over all observations.

## 7. What else should we evaluate?

Silhouette alone is insufficient.

Future improvements:

### Calinski-Harabasz Index

Measures cluster separation relative to within-cluster dispersion.

### Davies-Bouldin Index

Measures similarity between clusters. Lower values are generally preferred.

### Stability

Check whether clusters remain similar when:
- Random seeds change.
- Samples are perturbed.
- Small portions of the dataset are removed.

Adjusted Rand Index can compare cluster assignments between runs.

### Runtime

Measure training and evaluation time.

### Interpretability

Check whether each cluster has understandable feature characteristics.

### Operational usefulness

Investigate whether the resulting groups can help inventory planners understand product behaviour.

---

# 08. Cluster Interpretation

**File:** `08_cluster_interpretation.ipynb`

## 1. Objective

Convert numerical cluster assignments into understandable descriptions of product behaviour.

Cluster IDs such as 0, 1 and 2 do not have inherent meaning.

We need to study their feature profiles before assigning descriptive labels.

## 2. Recreate the K-Means model

```python
best_k = 3

kmeans = KMeans(
    n_clusters=best_k,
    random_state=42,
    n_init=20
)

labels = kmeans.fit_predict(X_scaled)

df["cluster"] = labels
```

Why recreate the model?
Each notebook has an independent Python kernel. We load and prepare the data again so the notebook is independently reproducible.

For final development, we will centralize model creation in reusable modules rather than duplicate code throughout the application.

## 3. Calculate cluster profiles

```python
cluster_profiles = (
    df.groupby("cluster")[FEATURES].mean()
)

display(cluster_profiles.round(2))
```

**What does it do?**

Calculates the mean of every feature within each cluster.

Why?
It helps us identify which inventory characteristics are relatively high or low in each group.

Advantages:
- Easy to understand.
- Provides business-readable measurements.
- Helps explain cluster differences.

Disadvantages:
- Means are sensitive to extreme observations.
- Can hide variation within clusters.
- Does not describe the entire distribution.

Alternative:

```python
df.groupby("cluster")[FEATURES].median()
```

Median profiles can be useful when extreme observations influence the mean.

Additional alternatives:
- Standard deviation within each cluster.
- Quartile profiles.
- Minimum and maximum values.
- Distribution plots for individual clusters.

## 4. Standardize cluster profiles for visualization

```python
profile_scaler = StandardScaler()

scaled_profiles = pd.DataFrame(
    profile_scaler.fit_transform(
        cluster_profiles
    ),
    columns=FEATURES,
    index=cluster_profiles.index
)
```

Why?
The features have different units. A heatmap of raw averages may make comparisons visually misleading.

Standardizing cluster means allows us to compare relative feature patterns.

Important:
This is for visualization and comparison, not for replacing the original feature measurements.

## 5. Heatmap

```python
sns.heatmap(
    scaled_profiles,
    annot=True,
    cmap="coolwarm",
    center=0,
    fmt=".2f"
)
```

Interpretation:

- Positive: Above the average cluster profile for that feature.
- Negative: Below the average cluster profile.
- Near zero: Close to the average.

Advantages:
- Makes patterns easy to identify.
- Allows comparison across many features.
- Useful for reporting.

Disadvantages:
- Can hide within-cluster variability.
- Depends on the selected scaling method.
- Does not prove business significance.

Alternatives:
- Radar charts.
- Parallel-coordinate plots.
- Grouped bar charts.
- PCA visualizations.

## 6. Cluster distribution

```python
cluster_sizes = (
    df["cluster"]
    .value_counts()
    .sort_index()
)
```

Why?
We need to know whether the clusters contain reasonable numbers of products.

Alternative visualizations:
- Pie charts.
- Donut charts.
- Bar charts.

Bar charts are generally preferable when comparing several cluster sizes.

## 7. Compare cluster means with overall means

```python
overall_profile = df[FEATURES].mean()

profile_difference = (
    cluster_profiles - overall_profile
)
```

**What does it do?**

Calculates how much each cluster's feature average differs from the overall dataset average.

Example:

If a cluster has average monthly demand of 15 and the overall average is 8:

Difference = 15 - 8 = +7.

This indicates that the cluster has above-average demand.

Why?
It makes interpretation easier because we can compare every cluster against a common baseline.

Disadvantages:
- Absolute differences are difficult to compare across features with different units.
- Means alone do not indicate statistical significance.

Alternative:
Compare standardized differences or use ratios where mathematically and operationally appropriate.

## 8. Assigning descriptive cluster names

We should not arbitrarily name clusters.

For example:

- High-demand products.
- Low-variability products.
- Long-lead-time products.
- Frequent-stockout products.

These names should only be assigned when supported by the actual feature profiles.

We should also avoid claiming seasonal behaviour because this dataset does not contain monthly time-series observations.

## 9. Important business limitation

The dataset does not contain current on-hand stock quantity or reorder-point information.

Therefore, our clustering results cannot directly determine:
- Current inventory availability.
- Exact reorder quantities.
- Whether a product must be purchased immediately.
- Seasonal demand patterns.

Our application provides descriptive inventory behaviour insights, not automatic purchasing decisions.

---

# Overall Notebook Development Summary

| Notebook | Purpose | Main techniques |
|---|---|---|
| 01 | Understand dataset | Pandas, descriptive statistics |
| 02 | Explore data | Histograms, skewness, IQR, correlation |
| 03 | Prepare features | Feature selection, StandardScaler |
| 04 | K-Means | Inertia, Elbow, Silhouette, profiling |
| 05 | Agglomerative | Hierarchical clustering, linkage |
| 06 | DBSCAN | Density clustering, k-distance graph |
| 07 | Compare models | Silhouette, noise, cluster counts |
| 08 | Interpret clusters | Profiles, heatmaps, mean differences |

# Important Improvements for the Next Development Phase

Before considering the notebook experiments production-ready, we should address the following:

1. Centralize preprocessing so all notebooks and backend services use consistent transformations.
2. Compare StandardScaler with RobustScaler and evaluate a log transformation for positively skewed features.
3. Use consistent preprocessing when comparing algorithms.
4. Investigate DBSCAN parameter selection further.
5. Evaluate clustering stability using repeated runs or sample perturbations.
6. Compare silhouette with Calinski-Harabasz and Davies-Bouldin metrics.
7. Save the fitted scaler and final model using Joblib.
8. Add a documented strategy for assigning new products to clusters.
9. Generate cluster descriptions from measured feature profiles.
10. Keep all recommendations descriptive and evidence-based.

# Final Learning Perspective

The project follows this pipeline:

Data Understanding  
↓  
Exploratory Data Analysis  
↓  
Data Preprocessing  
↓  
K-Means  
↓  
Agglomerative Clustering  
↓  
DBSCAN  
↓  
Model Evaluation  
↓  
Cluster Interpretation  
↓  
Backend Development  
↓  
Frontend Development  
↓  
Integration and Deployment

**The central principle:** Every preprocessing choice, algorithm, evaluation metric and interpretation should have a reason behind it.

We are not simply applying machine learning algorithms. We are building an explainable inventory behaviour analysis system.