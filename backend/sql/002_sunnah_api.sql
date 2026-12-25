-- Mirrors the approved sunnah-api provider in services/providers/source_registry.py.
INSERT INTO sources (source_key, name, type, url, publisher, license, language, version, authority_level,
                     allowed_for_ai, allowed_for_display, allowed_for_redistribution, notes)
VALUES ('sunnah-api','Sunnah.com API','api_provider','https://api.sunnah.com/v1','Sunnah.com Foundation',
        'API Key Agreement','ar,en','v1',3,TRUE,TRUE,TRUE,
        'Keep collection, book, hadith number, URN and provider grades together. Do not infer missing grades.')
ON CONFLICT (source_key) DO NOTHING;
