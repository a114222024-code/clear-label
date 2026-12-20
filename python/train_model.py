"""
安心成分 CLEAR LABEL — 傳統機器學習模型訓練與匯出
================================================
流程：TF-IDF（1~2 gram）→ 比較三種傳統分類器 → 以 Logistic Regression 作為上線模型
→ 把詞彙表、IDF、權重匯出成 ../model.js，讓網頁在瀏覽器裡直接做推論。

全程只使用傳統機器學習（線性模型 / 單純貝氏），沒有任何神經網路或深度學習。

執行方式：
    pip install pandas numpy scikit-learn
    python train_model.py
"""
import json
import pickle
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import make_pipeline
from sklearn.svm import LinearSVC

HERE = Path(__file__).resolve().parent
LABEL_NAMES = ["safe", "moderate_risk", "high_risk"]

# 網頁端會用同樣的規則重現 TF-IDF，所以這裡的參數要和 index.html 的 JS 一致：
#   - 預設 token_pattern：(?u)\b\w\w+\b（底線算字元，所以 palm_oil 是一個詞）
#   - lowercase=True、smooth_idf=True、norm="l2"、sublinear_tf=False
VEC_PARAMS = dict(ngram_range=(1, 2))
# 資料只有 80 筆且 moderate_risk 很少，用 class_weight="balanced" 補償類別不平衡
LR_PARAMS = dict(max_iter=2000, C=3.0, class_weight="balanced", random_state=42)


def extract_top_features(vectorizer, model, top_n=8):
    names = np.array(vectorizer.get_feature_names_out())
    if not hasattr(model, "coef_"):
        return {}
    out = {}
    for idx, label in enumerate(LABEL_NAMES):
        w = model.coef_[idx]
        top = np.argsort(w)[::-1][:top_n]
        out[label] = [{"token": str(names[i]), "weight": round(float(w[i]), 4)} for i in top]
    return out


def main():
    df = pd.read_csv(HERE / "preprocessed_ingredients.csv")
    X = df["cleaned_tokens"].fillna("")
    y = df["label_code"]

    # ---------- 1. 留出測試集，比較三種傳統模型 ----------
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.25, random_state=42, stratify=y
    )
    candidates = {
        "LogisticRegression": LogisticRegression(**LR_PARAMS),
        "LinearSVC": LinearSVC(class_weight="balanced", random_state=42),
        "MultinomialNB": MultinomialNB(),
    }
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    model_results = {}
    print("模型比較（測試集 25% ＋ 5-fold 交叉驗證）")
    for name, clf in candidates.items():
        vec = TfidfVectorizer(**VEC_PARAMS)
        clf.fit(vec.fit_transform(X_train), y_train)
        pred = clf.predict(vec.transform(X_test))
        cv_f1 = cross_val_score(
            make_pipeline(TfidfVectorizer(**VEC_PARAMS), clf), X, y, cv=cv, scoring="f1_macro"
        )
        model_results[name] = {
            "accuracy": float(accuracy_score(y_test, pred)),
            "macro_f1": float(f1_score(y_test, pred, average="macro", zero_division=0)),
            "cv_macro_f1": float(cv_f1.mean()),
            "confusion_matrix": confusion_matrix(y_test, pred).tolist(),
            "classification_report": classification_report(
                y_test, pred, target_names=LABEL_NAMES, zero_division=0
            ),
            "top_features": extract_top_features(vec, clf),
        }
        r = model_results[name]
        print(f"  [{name:18s}] Acc {r['accuracy']:.2%} | Macro-F1 {r['macro_f1']:.3f} | CV Macro-F1 {r['cv_macro_f1']:.3f}")

    print("\nLogisticRegression 測試集報告：")
    print(model_results["LogisticRegression"]["classification_report"])

    # ---------- 2. 用全部資料訓練上線模型 ----------
    vectorizer = TfidfVectorizer(**VEC_PARAMS)
    X_all = vectorizer.fit_transform(X)
    final_clf = LogisticRegression(**LR_PARAMS).fit(X_all, y)

    with open(HERE / "model_artifacts.pkl", "wb") as f:
        pickle.dump(
            {
                "vectorizer": vectorizer,
                "classifier": final_clf,
                "model_results": model_results,
            },
            f,
        )

    # ---------- 3. 匯出給網頁用的 model.js ----------
    vocab = {k: int(v) for k, v in vectorizer.vocabulary_.items()}
    export = {
        "labels": LABEL_NAMES,
        "classes": [int(c) for c in final_clf.classes_],
        "vocab": vocab,
        "idf": [round(float(v), 6) for v in vectorizer.idf_],
        "coef": [[round(float(v), 6) for v in row] for row in final_clf.coef_],
        "intercept": [round(float(v), 6) for v in final_clf.intercept_],
        "metrics": {
            name: {
                "accuracy": round(r["accuracy"], 4),
                "macro_f1": round(r["macro_f1"], 4),
                "cv_macro_f1": round(r["cv_macro_f1"], 4),
            }
            for name, r in model_results.items()
        },
        "n_samples": int(len(df)),
    }
    out_path = HERE.parent / "model.js"
    out_path.write_text(
        "// 由 python/train_model.py 自動產生，請勿手動修改\n"
        "window.CLEAR_MODEL = " + json.dumps(export, ensure_ascii=False) + ";\n",
        encoding="utf-8",
    )

    # 匯出幾筆 Python 的預測機率，讓 test_parity.js 檢查網頁推論是否和 sklearn 一致
    probe = list(X[:10]) + ["sugar palm_oil salt", "water green_tea", "milk butter egg"]
    (HERE / "parity_cases.json").write_text(
        json.dumps(
            [{"text": t, "proba": final_clf.predict_proba(vectorizer.transform([t]))[0].tolist()} for t in probe],
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    print(f"已輸出 {out_path.name}（詞彙 {len(vocab)} 個）與 model_artifacts.pkl")


if __name__ == "__main__":
    main()
