"""
安心成分 CLEAR LABEL — 傳統機器學習模型訓練與匯出（v14.17）
================================================
資料：store_products.csv，420 項便利商店實際販售的商品（公開的原料與營養標示）
標籤：由營養標示計算，不靠人工判斷（英國食品標準局的紅綠燈門檻，飲料用飲料門檻）
      任一項（糖、飽和脂肪、脂肪、鈉）偏高 → high_risk；四項都低 → safe；其餘 → moderate_risk
流程：只看「成分有哪些」→ TF-IDF → 比較三種傳統分類器 → 上線模型用 Logistic Regression
      → 匯出詞彙表、IDF、權重到 ../model.js，網頁直接在瀏覽器推論。

全程只使用傳統機器學習（線性模型／單純貝氏），沒有任何神經網路或深度學習。

執行方式：
    pip install -r requirements.txt
    python train_model.py
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import make_pipeline
from sklearn.svm import LinearSVC

HERE = Path(__file__).resolve().parent
LABEL_NAMES = ["safe", "moderate_risk", "high_risk"]

# 每 100 公克（毫升）的門檻：(低於等於算低, 高於算高)。鈉由食鹽 0.3 g／1.5 g 換算，單位毫克
LIMITS = {
    "food": {"sugar": (5, 22.5), "satfat": (1.5, 5), "fat": (3, 17.5), "sodium": (120, 600)},
    "drink": {"sugar": (2.5, 11.25), "satfat": (0.75, 2.5), "fat": (1.5, 8.75), "sodium": (120, 300)},
}
# 網頁端（ml.js）用同樣規則重現：預設 token_pattern、小寫、smooth_idf、L2 正規化
VEC_PARAMS = dict(ngram_range=(1, 1))
LR_PARAMS = dict(max_iter=3000, C=3.0, class_weight="balanced", random_state=42)


def label_of(row):
    """依營養標示算出 0（低）、1（中）、2（高）"""
    limits = LIMITS[row["kind"]]
    if any(row[k] > high for k, (_, high) in limits.items()):
        return 2
    return 0 if all(row[k] <= low for k, (low, _) in limits.items()) else 1


def scores(y_true, pred):
    """準確率與 Macro-F1（三個等級同樣重要）"""
    return accuracy_score(y_true, pred), f1_score(y_true, pred, average="macro", zero_division=0)


def main():
    df = pd.read_csv(HERE / "store_products.csv", dtype={"item_no": str}).fillna({"tokens": ""})
    df["label"] = df.apply(label_of, axis=1)
    train, test = df[df.split == "train"], df[df.split == "test"]
    print(f"訓練 {len(train)} 項 {np.bincount(train.label)}｜驗收 {len(test)} 項 {np.bincount(test.label)}（低／中／高）")

    # ---------- 1. 比較三種傳統模型：訓練組內 5 折交叉驗證，再用沒看過的驗收組測一次 ----------
    candidates = {
        "LogisticRegression": LogisticRegression(**LR_PARAMS),
        "LinearSVC": LinearSVC(class_weight="balanced", random_state=42),
        "MultinomialNB": MultinomialNB(),
    }
    folds = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    metrics, fitted = {}, {}
    for name, clf in candidates.items():
        pipe = make_pipeline(TfidfVectorizer(**VEC_PARAMS), clf)
        cv_acc, cv_f1 = scores(train.label, cross_val_predict(pipe, train.tokens, train.label, cv=folds))
        pipe.fit(train.tokens, train.label)
        acc, f1 = scores(test.label, pipe.predict(test.tokens))
        fitted[name] = pipe
        metrics[name] = {"accuracy": round(acc, 4), "macro_f1": round(f1, 4), "cv_accuracy": round(cv_acc, 4), "cv_macro_f1": round(cv_f1, 4)}
        print(f"  [{name:18s}] 交叉驗證 準確率 {cv_acc:.1%} Macro-F1 {cv_f1:.3f} | 驗收組 準確率 {acc:.1%} Macro-F1 {f1:.3f}")

    # ---------- 2. 對照：舊版模型（80 筆自訂標籤）在同一批驗收商品上的成績 ----------
    old = pd.read_csv(HERE / "preprocessed_ingredients.csv")
    old_pipe = make_pipeline(TfidfVectorizer(ngram_range=(1, 2)), LogisticRegression(max_iter=2000, C=3.0, class_weight="balanced", random_state=42))
    old_acc, old_f1 = scores(test.label, old_pipe.fit(old.cleaned_tokens.fillna(""), old.label_code).predict(test.tokens))
    print(f"  [舊版 80 筆            ] 驗收組 準確率 {old_acc:.1%} Macro-F1 {old_f1:.3f}")

    # ---------- 3. 匯出上線模型 ----------
    vectorizer, model = fitted["LogisticRegression"].steps[0][1], fitted["LogisticRegression"].steps[1][1]
    pred = model.predict(vectorizer.transform(test.tokens))
    print(classification_report(test.label, pred, target_names=LABEL_NAMES, zero_division=0))
    print(confusion_matrix(test.label, pred))
    export = {
        "labels": LABEL_NAMES,
        "classes": [int(c) for c in model.classes_],
        "vocab": {k: int(v) for k, v in vectorizer.vocabulary_.items()},
        "idf": [round(float(v), 6) for v in vectorizer.idf_],
        "coef": [[round(float(v), 6) for v in row] for row in model.coef_],
        "intercept": [round(float(v), 6) for v in model.intercept_],
        "metrics": metrics,
        "n_samples": int(len(train)),
    }
    (HERE.parent / "model.js").write_text(
        "// 由 python/train_model.py 自動產生，請勿手動修改\nwindow.CLEAR_MODEL = " + json.dumps(export, ensure_ascii=False) + ";\n",
        encoding="utf-8",
    )
    print(f"已輸出 model.js（詞彙 {len(export['vocab'])} 個）")


if __name__ == "__main__":
    main()
