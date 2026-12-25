"""
DeenGuide — Phase 7 (Islamic Tools Engine) Test Suite
Verifies:
1. Zakat calculation logic (Gold 85g, Silver 595g nisab thresholds, 2.5% rate, liabilities deduction)
2. Digital Tasbih counter state math, cycling, and presets
3. Classical unit conversion (Saa', Mudd, Wasq, Dinar, Dirham, Dhira')
4. Golden Rule provenance attachment to all tool responses
"""

import pytest
from backend.services.providers.tools_provider import (
    tools_provider,
    ZakatCalculationRequest,
    DHIKR_PRESETS
)
from backend.services.providers.source_registry import source_registry


def test_zakat_source_registry_registration():
    """Verify zakat-fiqh-consensus and classical-measures are in Source Registry."""
    assert source_registry.verify_source("zakat-fiqh-consensus") is True
    assert source_registry.verify_source("classical-measures") is True
    meta = source_registry.get_source_metadata("zakat-fiqh-consensus")
    assert meta["authority_level"] == 2


def test_zakat_calculation_above_nisab():
    """Test Zakat calculation when net wealth exceeds Silver Nisab."""
    req = ZakatCalculationRequest(
        cash=5000.0,
        gold_grams=10.0,
        gold_price_per_gram=75.0,     # $750 gold
        silver_grams=100.0,
        silver_price_per_gram=1.0,    # $100 silver
        business_assets=2000.0,
        receivables=500.0,
        liabilities=350.0,
        nisab_base="silver",
        currency="USD"
    )
    result = tools_provider.calculate_zakat(req)

    # Gross: 5000 + 750 + 100 + 2000 + 500 = 8350
    # Net: 8350 - 350 = 8000
    # Silver Nisab: 595 * 1.0 = 595.0
    # 8000 >= 595.0 -> Due!
    # Zakat: 8000 * 0.025 = 200.0
    assert result.gross_assets == 8350.0
    assert result.net_zakatable_wealth == 8000.0
    assert result.silver_nisab_threshold == 595.0
    assert result.is_zakat_due is True
    assert result.zakat_amount_due == 200.0
    assert result.provenance.source_key == "zakat-fiqh-consensus"
    assert result.provenance.authority_level == 2


def test_zakat_calculation_below_nisab():
    """Test Zakat calculation when net wealth is below Gold Nisab."""
    req = ZakatCalculationRequest(
        cash=500.0,
        gold_grams=0.0,
        gold_price_per_gram=75.0,   # Gold Nisab = 85 * 75 = $6375
        silver_grams=0.0,
        silver_price_per_gram=1.0,
        business_assets=0.0,
        receivables=0.0,
        liabilities=100.0,
        nisab_base="gold",
        currency="USD"
    )
    result = tools_provider.calculate_zakat(req)

    # Net: 500 - 100 = 400
    # Gold Nisab: 6375
    # 400 < 6375 -> Not Due! Zakat = 0.0
    assert result.net_zakatable_wealth == 400.0
    assert result.gold_nisab_threshold == 6375.0
    assert result.is_zakat_due is False
    assert result.zakat_amount_due == 0.0


def test_tasbih_counter_preset_and_cycles():
    """Test Dhikr counter state math with SubhanAllah preset (target 33)."""
    # 0 counts -> 0 cycles, 0%
    state_start = tools_provider.process_tasbih_count("subhanallah", 0, increment=0)
    assert state_start.target_goal == 33
    assert state_start.current_count == 0
    assert state_start.cycles_completed == 0
    assert state_start.is_cycle_complete is False
    assert state_start.progress_percentage == 0.0

    # 33 counts -> 1 cycle, complete!
    state_full = tools_provider.process_tasbih_count("subhanallah", 0, increment=33)
    assert state_full.current_count == 33
    assert state_full.cycles_completed == 1
    assert state_full.is_cycle_complete is True
    assert state_full.progress_percentage == 100.0
    assert state_full.arabic == "سُبْحَانَ ٱللَّهِ"
    assert state_full.provenance.source_key == "hisnul-muslim"

    # 66 counts -> 2 cycles
    state_double = tools_provider.process_tasbih_count("subhanallah", 33, increment=33)
    assert state_double.current_count == 66
    assert state_double.cycles_completed == 2
    assert state_double.is_cycle_complete is True


def test_classical_unit_conversions():
    """Test classical Islamic unit conversions."""
    # 1 Saa' to Liters
    r_saa = tools_provider.convert_unit(1.0, "saa", "liters")
    assert r_saa.output_value == 2.035
    assert r_saa.provenance.source_key == "classical-measures"

    # 1 Wasq to Saa'
    r_wasq = tools_provider.convert_unit(1.0, "wasq", "saa")
    assert r_wasq.output_value == 60.0

    # 2 Dinars to Gold Grams (2 * 4.25 = 8.5g)
    r_dinar = tools_provider.convert_unit(2.0, "dinar", "gold_grams")
    assert r_dinar.output_value == 8.5

    # 10 Dirhams to Silver Grams (10 * 2.975 = 29.75g)
    r_dirham = tools_provider.convert_unit(10.0, "dirham", "silver_grams")
    assert r_dirham.output_value == 29.75

    # 1 Dhira' to Meters
    r_dhira = tools_provider.convert_unit(1.0, "dhira", "meters")
    assert r_dhira.output_value == 0.4572

    # Unsupported unit conversion raises ValueError
    with pytest.raises(ValueError):
        tools_provider.convert_unit(1.0, "saa", "lightyears")
