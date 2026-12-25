import hashlib
import json
import re
from pathlib import Path
from typing import List, Dict, Optional
try:
    from backend.config.dua_categories import CATEGORY_MAPPING
except ImportError:
    from config.dua_categories import CATEGORY_MAPPING


def verified_entry(topic_number, record, evidence):
    """Pin each reviewed Hisn text and its context to the supporting report."""
    item = evidence["entries"].get(str(record["ID"]))
    if not item or item.get("grade") not in ("Sahih", "Hasan"):
        return None
    if not (item.get("grade_authority") and item.get("reference")
            and item.get("source_url", "").startswith("https://sunnah.com/")):
        return None
    raw = json.dumps([topic_number, record], sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    if hashlib.sha256(raw.encode()).hexdigest() != item.get("raw_sha256"):
        return None
    return item

class DuaService:
    _instance = None
    DATA_DIR = Path(__file__).parent.parent / "data"
    RAW_PATH = DATA_DIR / "duas_raw.json"
    EVIDENCE_PATH = DATA_DIR / "dua_evidence.json"
    READINGS_PATH = DATA_DIR / "dua_readings.json"
    NORMALIZED_PATH = DATA_DIR / "duas_normalized.json"

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(DuaService, cls).__new__(cls)
            cls._instance._initialized = False
        return cls._instance

    def __init__(self):
        if self._initialized:
            return
        self.categories = {}
        self.topics = {}
        self.duas = {}
        self.search_index = []
        self.load_data()
        self._initialized = True

    def slugify(self, text: str) -> str:
        text = text.lower().strip()
        text = re.sub(r'[^\w\s-]', '', text)
        text = re.sub(r'[\s_-]+', '_', text)
        text = re.sub(r'^-+|-+$', '', text)
        return text

    def load_data(self):
        if not self.RAW_PATH.exists():
            print(f"Warning: {self.RAW_PATH} not found.")
            return

        # Load raw data
        with open(self.RAW_PATH, "r", encoding="utf-8-sig") as f:
            raw_data = json.load(f)

        raw_list = raw_data.get("English", [])
        evidence = json.loads(self.EVIDENCE_PATH.read_text(encoding="utf-8"))
        readings = json.loads(self.READINGS_PATH.read_text(encoding="utf-8"))
        
        # Build mapping from topic title to raw topic object
        raw_topics_map = {t["TITLE"]: t for t in raw_list}

        normalized_categories = []
        
        all_topics_in_mapping = set()
        for cat_slug, cat_info in CATEGORY_MAPPING.items():
            cat_topics = []
            for topic_title in cat_info["topics"]:
                raw_topic = raw_topics_map.get(topic_title)
                if not raw_topic:
                    continue
                
                all_topics_in_mapping.add(topic_title)
                topic_id = self.slugify(topic_title)
                
                # Normalize duas
                normalized_duas = []
                for d in raw_topic.get("TEXT", []):
                    dua_id = d["ID"]
                    proof = verified_entry(raw_topic["ID"], d, evidence)
                    if not proof:
                        continue
                    review = readings["entries"].get(str(dua_id), {})
                    if review and review["raw_sha256"] != proof["raw_sha256"]:
                        continue
                    # Hisn 267 stores its original Arabic under Text. Some Quran
                    # recitations have reading instructions in the Latin field.
                    arabic = d.get("ARABIC_TEXT") or d.get("Text", "")
                    latin = d.get("LANGUAGE_ARABIC_TRANSLATED_TEXT", "")
                    pronunciation = review.get("transliteration", "" if proof.get("reading_instruction") else latin)
                    meaning = review.get("translation", d.get("TRANSLATED_TEXT", ""))
                    if not arabic.strip() or not meaning.strip() or (not pronunciation.strip() and not review.get("guidance")):
                        continue
                    dua = {
                        "id": dua_id,
                        "topic_id": topic_id,
                        "category_id": cat_slug,
                        "arabic": arabic,
                        "transliteration": pronunciation,
                        "reading_instruction": latin if proof.get("reading_instruction") else "",
                        "translation": meaning,
                        "repeat": d.get("REPEAT", 1),
                        "audio": d.get("AUDIO", "").replace("http://", "https://"),
                        "source_key": evidence["source_key"],
                        "text_url": f"https://www.hisnmuslim.com/api/en/{raw_topic['ID']}.json",
                        "checked": evidence["checked"],
                        "grade_source": evidence["grades_source"],
                        "grade_version": evidence["version"],
                        "reference": proof["reference"],
                        "source_url": proof["source_url"],
                        "grade": proof["grade"],
                        "grade_authority": proof["grade_authority"],
                        "evidence": proof["evidence"],
                        "other_grading": proof.get("other_grading", ""),
                        "benefits": [],
                        "explanation": "",
                        "keywords": []
                    }
                    if review:
                        dua.update({k: review[k] for k in ("guidance", "partial_repeat", "evening_translation",
                                    "evening_transliteration") if k in review})
                        dua["reading_url"] = f"https://sunnah.com/hisn:{dua_id}"
                        dua["reading_checked"] = readings["checked"]
                    normalized_duas.append(dua)
                    self.duas[str(dua_id)] = dua
                
                if normalized_duas:
                    topic_obj = {
                        "id": topic_id,
                        "title": topic_title,
                        "category_id": cat_slug,
                        "duas": normalized_duas,
                        "dua_count": len(normalized_duas)
                    }
                    cat_topics.append(topic_obj)
                    self.topics[topic_id] = topic_obj

            if cat_topics:
                cat_obj = {
                    "id": cat_slug,
                    "title": cat_info["title"],
                    "section": cat_info.get("section", "Others"),
                    "icon": cat_info.get("icon", "Book"),
                    "description": cat_info.get("description", ""),
                    "topic_count": len(cat_topics),
                    "topics": cat_topics
                }
                normalized_categories.append(cat_obj)
                self.categories[cat_slug] = cat_obj

        # Save normalized data for future use/debugging
        with open(self.NORMALIZED_PATH, "w", encoding="utf-8") as f:
            json.dump(normalized_categories, f, ensure_ascii=False, indent=2)

        self.build_search_index()

    def build_search_index(self):
        self.search_index = []
        for cat in self.categories.values():
            for topic in cat["topics"]:
                # Index topic title
                self.search_index.append({
                    "type": "topic",
                    "id": topic["id"],
                    "category_id": cat["id"],
                    "title": topic["title"],
                    "text": topic["title"].lower()
                })
                for dua in topic["duas"]:
                    # Index dua text
                    search_text = " ".join(dua.get(k, "") for k in (
                        "translation", "transliteration", "arabic", "evening_translation",
                        "evening_transliteration", "reading_instruction", "reference"
                    )).lower()
                    self.search_index.append({
                        "type": "dua",
                        "id": dua["id"],
                        "grade": dua["grade"],
                        "reference": dua["reference"],
                        "topic_id": topic["id"],
                        "category_id": cat["id"],
                        "title": topic["title"],
                        "text": search_text
                    })

    def get_categories(self):
        return [
            {
                "id": c["id"],
                "title": c["title"],
                "section": c.get("section", "Others"),
                "icon": c["icon"],
                "description": c["description"],
                "topic_count": c["topic_count"]
            }
            for c in self.categories.values()
        ]

    def get_category(self, category_id: str):
        cat = self.categories.get(category_id)
        if not cat:
            return None
        return {
            "id": cat["id"],
            "title": cat["title"],
            "icon": cat["icon"],
            "description": cat["description"],
            "topics": [
                {
                    "id": t["id"],
                    "title": t["title"],
                    "dua_count": t["dua_count"]
                }
                for t in cat["topics"]
            ]
        }

    def get_topic(self, topic_id: str):
        return self.topics.get(topic_id)

    def get_dua(self, dua_id: str):
        return self.duas.get(str(dua_id))

    def search(self, query: str, limit: int = 20):
        if not query:
            return []
        
        query = query.lower().strip()
        results = []
        seen_topics = set()
        
        for item in self.search_index:
            if query in item["text"]:
                if item["type"] == "topic":
                    if item["id"] not in seen_topics:
                        results.append(item)
                        seen_topics.add(item["id"])
                else:
                    results.append(item)
            
            if len(results) >= limit:
                break
                
        return results

dua_service = DuaService()
