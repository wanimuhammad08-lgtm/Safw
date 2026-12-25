-- DeenGuide Migration 001: Source Registry & Provenance Core

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Source Registry
CREATE TABLE IF NOT EXISTS sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_key VARCHAR(64) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL,
    url TEXT,
    publisher VARCHAR(255),
    license VARCHAR(100) NOT NULL,
    language VARCHAR(10) NOT NULL DEFAULT 'ar',
    version VARCHAR(50) NOT NULL DEFAULT '1.0',
    authority_level INT NOT NULL,
    last_checked TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    allowed_for_ai BOOLEAN NOT NULL DEFAULT TRUE,
    allowed_for_display BOOLEAN NOT NULL DEFAULT TRUE,
    allowed_for_redistribution BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_sources_key ON sources(source_key);
CREATE INDEX IF NOT EXISTS idx_sources_type ON sources(type);
CREATE INDEX IF NOT EXISTS idx_sources_authority ON sources(authority_level);

-- 2. Populate Foundational Approved Islamic Sources
INSERT INTO sources (source_key, name, type, url, publisher, license, language, version, authority_level, allowed_for_ai, allowed_for_display, allowed_for_redistribution, notes)
VALUES
    ('quran-uthmani', 'The Noble Qur''an (Uthmani Text)', 'quran_corpus', 'https://quran.com', 'King Fahd Complex for the Printing of the Holy Quran', 'Public Domain', 'ar', 'Medina Mushaf v2', 1, TRUE, TRUE, TRUE, 'Divine Scripture, canonical preservation'),
    ('bukhari-corpus', 'Sahih al-Bukhari', 'hadith_collection', 'https://sunnah.com/bukhari', 'Imam Muhammad ibn Ismail al-Bukhari', 'Scholarly Public Heritage', 'ar', 'Darussalam / Al-Bugha Edition', 2, TRUE, TRUE, TRUE, 'Highest level of authentic prophetic tradition'),
    ('muslim-corpus', 'Sahih Muslim', 'hadith_collection', 'https://sunnah.com/muslim', 'Imam Muslim ibn al-Hajjaj', 'Scholarly Public Heritage', 'ar', 'Darussalam / Abdul Baqi Edition', 2, TRUE, TRUE, TRUE, 'Second canonical Sahih collection'),
    ('hisnul-muslim', 'Hisn al-Muslim (Fortress of the Muslim)', 'dua_compilation', 'https://hisnmuslim.com', 'Sheikh Sa''id bin Ali bin Wahf al-Qahtani', 'Public Religious Waqf', 'ar', 'Canonical Riyadh Edition', 2, TRUE, TRUE, TRUE, 'Curated authentic duas referenced directly to Sahih/Hasan Hadiths'),
    ('hadeethenc', 'Encyclopedia of Translated Prophetic Hadiths', 'hadith_translation', 'https://hadeethenc.com', 'HadeethEnc Scholarly Committee', 'CC BY-NC-SA 4.0', 'en', '2026 Revision', 3, TRUE, TRUE, TRUE, 'Subject to attribution, non-commercial, version tracking requirements'),
    ('quran-foundation', 'Quran Foundation API v4', 'api_provider', 'https://api.quran.com', 'Quran.com Foundation', 'Developer API Agreement', 'en', 'v4.0', 3, TRUE, TRUE, TRUE, 'Official API provider for verses, recitation audio, word-by-word')
ON CONFLICT (source_key) DO NOTHING;

-- 3. Daily Content Repetition Guard
CREATE TABLE IF NOT EXISTS daily_content_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    category VARCHAR(50) NOT NULL,
    item_reference VARCHAR(128) NOT NULL,
    displayed_at DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_daily_history_lookup ON daily_content_history(user_id, category, displayed_at);

-- 4. User Preferences & Madhhab
CREATE TABLE IF NOT EXISTS user_preferences (
    user_id UUID PRIMARY KEY,
    madhhab VARCHAR(20) DEFAULT 'shafi',
    calc_method VARCHAR(30) DEFAULT 'karachi',
    juristic_method VARCHAR(20) DEFAULT 'shafi',
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    location_name VARCHAR(128),
    high_latitude_rule VARCHAR(30) DEFAULT 'angle_based',
    language VARCHAR(10) DEFAULT 'en',
    theme VARCHAR(10) DEFAULT 'light',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Content Audit Trail
CREATE TABLE IF NOT EXISTS content_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(64) NOT NULL,
    action VARCHAR(20) NOT NULL,
    performed_by VARCHAR(128) NOT NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
