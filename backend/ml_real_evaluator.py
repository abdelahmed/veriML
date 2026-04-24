import argparse
import hashlib
import json
import random
import re
from datetime import datetime, timezone
from pathlib import Path

import torch
import torch.nn as nn
import torch.nn.functional as F


MODEL_VERSION = "textcls-charhash-v2"
SEED = 42
FEATURE_DIM = 1024

SUBJECTS = [
    "movie",
    "film",
    "app",
    "service",
    "dashboard",
    "tutorial",
    "device",
    "speaker",
    "camera",
    "laptop",
    "lesson",
    "workshop",
    "purchase",
    "platform",
    "tool",
    "product",
]

POSITIVE_WORDS = [
    "amazing",
    "balanced",
    "beautiful",
    "bright",
    "clean",
    "clear",
    "delightful",
    "dependable",
    "efficient",
    "engaging",
    "excellent",
    "fast",
    "friendly",
    "funny",
    "great",
    "helpful",
    "inspiring",
    "intuitive",
    "modern",
    "organized",
    "polished",
    "practical",
    "professional",
    "quick",
    "reliable",
    "responsive",
    "smooth",
    "stable",
    "strong",
    "thoughtful",
    "uplifting",
    "useful",
    "warm",
]

NEGATIVE_WORDS = [
    "awkward",
    "bad",
    "bland",
    "boring",
    "broken",
    "buggy",
    "careless",
    "chaotic",
    "cheap",
    "clumsy",
    "cold",
    "confusing",
    "difficult",
    "disappointing",
    "distorted",
    "dull",
    "fragile",
    "frustrating",
    "harsh",
    "inaccurate",
    "ineffective",
    "irrelevant",
    "messy",
    "noisy",
    "outdated",
    "poor",
    "repetitive",
    "rude",
    "slow",
    "thin",
    "ugly",
    "unclear",
    "unreliable",
    "useless",
    "vague",
    "weak",
]

POSITIVE_TEMPLATES = [
    "the {subject} is {w1} {w2} and {w3}",
    "i love this {subject} because it is {w1} and {w2}",
    "this {subject} feels {w1} {w2} and {w3}",
    "our team found the {subject} {w1} {w2} and {w3}",
    "the {subject} was {w1} {w2} and {w3}",
    "the {subject} looks {w1} {w2} and {w3}",
    "using the {subject} was {w1} {w2} and {w3}",
    "customer support made the {subject} experience {w1} and {w2}",
]

NEGATIVE_TEMPLATES = [
    "the {subject} is {w1} {w2} and {w3}",
    "i hate this {subject} because it is {w1} and {w2}",
    "this {subject} feels {w1} {w2} and {w3}",
    "our team found the {subject} {w1} {w2} and {w3}",
    "the {subject} was {w1} {w2} and {w3}",
    "the {subject} looks {w1} {w2} and {w3}",
    "using the {subject} was {w1} {w2} and {w3}",
    "customer support made the {subject} experience {w1} and {w2}",
]


def set_seed(seed: int = SEED):
    random.seed(seed)
    torch.manual_seed(seed)


def tokenize(text: str):
    return re.findall(r"[a-z']+", text.lower())


def make_sentence(rng: random.Random, label: int):
    subject = rng.choice(SUBJECTS)
    lexicon = POSITIVE_WORDS if label == 1 else NEGATIVE_WORDS
    templates = POSITIVE_TEMPLATES if label == 1 else NEGATIVE_TEMPLATES
    w1, w2, w3 = rng.sample(lexicon, 3)
    template = rng.choice(templates)
    return template.format(subject=subject, w1=w1, w2=w2, w3=w3)


def build_dataset(train_per_class=400, test_per_class=80):
    rng_train = random.Random(SEED)
    rng_test = random.Random(SEED + 999)

    train = []
    seen = set()
    pos_count = 0
    neg_count = 0
    while pos_count < train_per_class:
        text = make_sentence(rng_train, 1)
        if text not in seen:
            seen.add(text)
            train.append((text, 1))
            pos_count += 1
    while neg_count < train_per_class:
        text = make_sentence(rng_train, 0)
        if text not in seen:
            seen.add(text)
            train.append((text, 0))
            neg_count += 1

    test = []
    seen_test = set(seen)
    pos_test = 0
    neg_test = 0
    while pos_test < test_per_class:
        text = make_sentence(rng_test, 1)
        if text not in seen_test:
            seen_test.add(text)
            test.append((text, 1))
            pos_test += 1
    while neg_test < test_per_class:
        text = make_sentence(rng_test, 0)
        if text not in seen_test:
            seen_test.add(text)
            test.append((text, 0))
            neg_test += 1

    rng_train.shuffle(train)
    rng_test.shuffle(test)
    return train, test


TRAIN_DATA, TEST_DATA = build_dataset()


def dataset_hash():
    payload = json.dumps(
        {
            "train": TRAIN_DATA,
            "test": TEST_DATA,
            "version": MODEL_VERSION,
            "feature_dim": FEATURE_DIM,
        },
        sort_keys=True,
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def _hash_index(value: str, dim: int):
    digest = hashlib.sha256(value.encode("utf-8")).digest()
    return int.from_bytes(digest[:8], "big") % dim


def vectorize(text: str, dim: int = FEATURE_DIM):
    vec = torch.zeros(dim, dtype=torch.float32)
    normalized = re.sub(r"\s+", " ", text.lower().strip())

    for token in tokenize(normalized):
        vec[_hash_index(f"w:{token}", dim)] += 1.0

    padded = f"^{normalized}$"
    for n in (3, 4):
        for i in range(len(padded) - n + 1):
            gram = padded[i : i + n]
            vec[_hash_index(f"c{n}:{gram}", dim)] += 1.0

    norm = torch.linalg.vector_norm(vec)
    if norm.item() > 0:
        vec /= norm
    return vec


def build_tensor_dataset(samples):
    xs = torch.stack([vectorize(text) for text, _ in samples])
    ys = torch.tensor([label for _, label in samples], dtype=torch.long)
    return xs, ys


class TinyTextClassifier(nn.Module):
    def __init__(self, input_dim: int):
        super().__init__()
        self.fc1 = nn.Linear(input_dim, 64)
        self.fc2 = nn.Linear(64, 2)

    def forward(self, x):
        x = F.relu(self.fc1(x))
        return self.fc2(x)


def split_train_val(samples):
    indices = list(range(len(samples)))
    rng = random.Random(SEED)
    rng.shuffle(indices)
    val_size = max(40, len(samples) // 5)
    val_indices = set(indices[:val_size])
    train_subset = [samples[i] for i in range(len(samples)) if i not in val_indices]
    val_subset = [samples[i] for i in range(len(samples)) if i in val_indices]
    return train_subset, val_subset


def train_model():
    set_seed()
    train_samples, val_samples = split_train_val(TRAIN_DATA)
    train_x, train_y = build_tensor_dataset(train_samples)
    val_x, val_y = build_tensor_dataset(val_samples)

    model = TinyTextClassifier(FEATURE_DIM)
    optimizer = torch.optim.Adam(model.parameters(), lr=0.02, weight_decay=1e-4)
    best_state = None
    best_val_acc = -1.0

    for _ in range(80):
        model.train()
        optimizer.zero_grad()
        logits = model(train_x)
        loss = F.cross_entropy(logits, train_y)
        loss.backward()
        optimizer.step()

        model.eval()
        with torch.no_grad():
            val_logits = model(val_x)
            val_preds = torch.argmax(val_logits, dim=1)
            val_acc = float((val_preds == val_y).float().mean().item())

        if val_acc > best_val_acc:
            best_val_acc = val_acc
            best_state = {k: v.detach().clone() for k, v in model.state_dict().items()}

    model.load_state_dict(best_state)
    temperature = fit_temperature(model, val_x, val_y)
    return model, float(temperature)


def fit_temperature(model, val_x, val_y):
    model.eval()
    with torch.no_grad():
        logits = model(val_x)

    best_temp = 1.0
    best_loss = float("inf")
    for raw_temp in range(70, 201, 5):
        temp = raw_temp / 100.0
        loss = F.cross_entropy(logits / temp, val_y).item()
        if loss < best_loss:
            best_loss = loss
            best_temp = temp
    return best_temp


def load_or_train_model(artifacts_dir: Path):
    model_dir = artifacts_dir / "models"
    model_dir.mkdir(parents=True, exist_ok=True)
    checkpoint_path = model_dir / "textcls_demo_model.pt"
    meta_path = model_dir / "textcls_demo_model.meta.json"
    current_hash = dataset_hash()

    if checkpoint_path.exists():
        checkpoint = torch.load(checkpoint_path, map_location="cpu")
        if checkpoint.get("dataset_hash") == current_hash and checkpoint.get("version") == MODEL_VERSION:
            model = TinyTextClassifier(FEATURE_DIM)
            model.load_state_dict(checkpoint["model_state_dict"])
            model.eval()
            return model, float(checkpoint.get("temperature", 1.0)), checkpoint_path, meta_path

    model, temperature = train_model()
    checkpoint = {
        "version": MODEL_VERSION,
        "dataset_hash": current_hash,
        "temperature": temperature,
        "feature_dim": FEATURE_DIM,
        "model_state_dict": model.state_dict(),
    }
    torch.save(checkpoint, checkpoint_path)
    meta_path.write_text(
        json.dumps(
            {
                "version": MODEL_VERSION,
                "dataset_hash": current_hash,
                "temperature": temperature,
                "feature_dim": FEATURE_DIM,
                "train_samples": len(TRAIN_DATA),
                "test_samples": len(TEST_DATA),
            },
            indent=2,
        )
    )
    model.eval()
    return model, temperature, checkpoint_path, meta_path


def predict(model, texts, temperature=1.0):
    x = torch.stack([vectorize(text) for text in texts])
    with torch.no_grad():
        logits = model(x) / temperature
        probs = torch.softmax(logits, dim=1)
        confs, preds = probs.max(dim=1)
    return preds, confs, probs


def expected_calibration_error(confidences, predictions, labels, bins=10):
    boundaries = torch.linspace(0, 1, bins + 1)
    ece = torch.tensor(0.0)
    labels = labels.float()

    for i in range(bins):
        lower = boundaries[i]
        upper = boundaries[i + 1]
        if i == 0:
            mask = (confidences >= lower) & (confidences <= upper)
        else:
            mask = (confidences > lower) & (confidences <= upper)

        if mask.any():
            accuracy = (predictions[mask].float() == labels[mask]).float().mean()
            avg_conf = confidences[mask].mean()
            ece += (avg_conf - accuracy).abs() * mask.float().mean()

    return float(ece.item())


def typo_inject_text(text: str, rate: float = 0.04):
    chars = list(text)
    alpha_positions = [i for i, ch in enumerate(chars) if ch.isalpha()]
    if len(alpha_positions) < 4:
        return text

    edits = max(1, int(round(len(alpha_positions) * rate)))
    rng = random.Random(int(hashlib.sha256(text.encode("utf-8")).hexdigest(), 16))
    candidate_positions = alpha_positions[:-1]
    rng.shuffle(candidate_positions)

    used = 0
    for pos in candidate_positions:
        if used >= edits:
            break
        if not chars[pos].isalpha() or not chars[pos + 1].isalpha():
            continue
        chars[pos], chars[pos + 1] = chars[pos + 1], chars[pos]
        used += 1

    return "".join(chars)


def basis_points(value: float):
    return max(0, min(10000, int(round(value * 10000))))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model-id", required=True, type=int)
    parser.add_argument("--metadata-uri", required=True)
    parser.add_argument("--model-uri", required=True)
    parser.add_argument("--profile-path", required=True)
    parser.add_argument("--artifacts-dir", required=True)
    args = parser.parse_args()

    artifacts_dir = Path(args.artifacts_dir)
    artifacts_dir.mkdir(parents=True, exist_ok=True)

    model, temperature, checkpoint_path, meta_path = load_or_train_model(artifacts_dir)

    test_texts = [text for text, _ in TEST_DATA]
    test_labels = torch.tensor([label for _, label in TEST_DATA], dtype=torch.long)
    preds, confs, _ = predict(model, test_texts, temperature)
    accuracy = float((preds == test_labels).float().mean().item())

    perturbed_texts = [typo_inject_text(text, rate=0.04) for text in test_texts]
    robust_preds, _, _ = predict(model, perturbed_texts, temperature)
    robustness = float((robust_preds == test_labels).float().mean().item())

    ece = expected_calibration_error(confs, preds, test_labels, bins=10)
    calibration_goodness = max(0.0, 1.0 - ece)
    fairness = 0.0
    overall = accuracy * 0.45 + robustness * 0.35 + calibration_goodness * 0.20

    report = {
        "version": "1.0",
        "mode": "real-ai-sentiment-v1",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "modelId": int(args.model_id),
        "metadataURI": args.metadata_uri,
        "modelURI": args.model_uri,
        "benchmark": {
            "profilePath": args.profile_path,
            "dataset": "embedded_synthetic_sentiment_v2",
            "split": "test",
            "trainSamples": len(TRAIN_DATA),
            "testSamples": len(TEST_DATA),
        },
        "model": {
            "type": "pytorch_charhash_classifier",
            "version": MODEL_VERSION,
            "featureDim": FEATURE_DIM,
            "temperature": temperature,
            "checkpoint": str(checkpoint_path),
            "metadata": str(meta_path),
        },
        "metrics": {
            "accuracy": accuracy,
            "robustness": robustness,
            "calibration": calibration_goodness,
            "fairness": fairness,
        },
        "overall": overall,
        "tier": None,
        "notes": [
            "Tiny real AI evaluator built with PyTorch",
            "Model is trained on an embedded synthetic sentiment benchmark",
            "Features combine hashed word and character n-grams for typo robustness",
        ],
        "examples": {
            "cleanSample": test_texts[0],
            "perturbedSample": perturbed_texts[0],
        },
    }

    payload = {
        "report": report,
        "scores": {
            "acc_bps": basis_points(accuracy),
            "rob_bps": basis_points(robustness),
            "cal_bps": basis_points(calibration_goodness),
            "fair_bps": basis_points(fairness),
            "overall_bps": basis_points(overall),
        },
        "artifacts": {
            "checkpoint": str(checkpoint_path),
            "metadata": str(meta_path),
        },
    }

    print(json.dumps(payload))


if __name__ == "__main__":
    main()