import { useState, useMemo } from 'react';
import { Calculator } from 'lucide-react';
import { WhatsAppIcon } from '../../common/WhatsAppIcon';
import { SpotlightCard, ShinyText, CountUp, Magnet } from '../../reactbits';
import { computeDiscomTariff, calculateSolarPlan, billToUnits } from '../../../data/tariffs';
import { DEALERS, getWhatsAppUrl } from '../../../data/dealers';
import './SolarCalculator.css';

export const SolarCalculator = ({ lang, t }) => {
  const [state, setState] = useState('AP'); // 'AP' | 'TS'
  const [propType, setPropType] = useState('residential'); // 'residential' | 'commercial' | 'farm'
  const [panelType, setPanelType] = useState('dcr'); // 'dcr' | 'nondcr'
  const [calcMode, setCalcMode] = useState('units'); // 'units' | 'meter' | 'bill'
  
  const [units, setUnits] = useState(300);
  const [billAmount, setBillAmount] = useState(3000);
  const [currentReading, setCurrentReading] = useState(4520);
  const [prevReading, setPrevReading] = useState(4220);
  const [selectedDealer] = useState('sudhakar');

  // Compute effective units from active input mode
  const effectiveUnits = useMemo(() => {
    if (calcMode === 'meter') {
      const cur = Number(currentReading) || 0;
      const prev = Number(prevReading) || 0;
      return Math.max(10, Math.max(0, cur - prev));
    }
    if (calcMode === 'bill') {
      return billToUnits(Number(billAmount) || 3000, state, propType);
    }
    return Math.max(10, Number(units) || 300);
  }, [calcMode, units, billAmount, currentReading, prevReading, state, propType]);

  // Compute DISCOM Tariff Breakdown
  const tariffResult = useMemo(() => {
    return computeDiscomTariff(effectiveUnits, state, propType);
  }, [effectiveUnits, state, propType]);

  // Compute Solar Sizing, Subsidies, Net Metering, and ROI
  const solarPlan = useMemo(() => {
    return calculateSolarPlan(effectiveUnits, state, propType, panelType);
  }, [effectiveUnits, state, propType, panelType]);

  const isTe = lang === 'te';

  // "Zero bill" is only true when solar covers every unit, and even then the
  // fixed charges/meter rent remain. Show the actual remaining bill instead of
  // claiming a zero bill whenever there is some saving.
  const offsetCoverageText = solarPlan.offsetPct >= 100
    ? (isTe ? '100% యూనిట్లు సోలార్ కవరేజ్' : '100% unit offset')
    : (isTe
        ? `${solarPlan.offsetPct}% యూనిట్లు సోలార్ కవరేజ్`
        : `${solarPlan.offsetPct}% unit offset`);
  const remainingBillText = isTe
    ? `సోలార్ తర్వాత మిగిలిన బిల్లు: ₹${solarPlan.netBillWithSolar.toLocaleString('en-IN')}/నెల`
    : `Remaining bill after solar: ₹${solarPlan.netBillWithSolar.toLocaleString('en-IN')}/mo`;
  const roiSummary = solarPlan.monthlySavings > 0
    ? (isTe
        ? `ROI కాలం: ~${solarPlan.paybackYears} సంవత్సరాలు • ${offsetCoverageText} • ${remainingBillText}`
        : `ROI Timeline: ~${solarPlan.paybackYears} Years • ${offsetCoverageText} • ${remainingBillText}`)
    : (isTe
        ? 'ROI అంచనా వేయడానికి నెలవారీ ఆదా చాలా తక్కువగా ఉంది'
        : 'Monthly savings too low to estimate an ROI timeline');

  // Sync state changes between category and panel type
  const handlePropTypeChange = (newType) => {
    setPropType(newType);
    if (newType !== 'residential') {
      setPanelType('nondcr');
    } else {
      setPanelType('dcr');
    }
  };

  const handleSendWhatsAppPlan = () => {
    const dealerInfo = DEALERS[selectedDealer] || DEALERS.sudhakar;

    let msg;
    if (isTe) {
      msg = `*నమస్కారం! ప్రసుధార్క సోలార్ కాలిక్యులేటర్ కొటేషన్ విచారణ*\n` +
            `------------------------------------\n` +
            `• *రాష్ట్రం:* ${state === 'AP' ? 'ఆంధ్రప్రదేశ్ (APCPDCL/APSPDCL)' : 'తెలంగాణ (TSSPDCL)'}\n` +
            `• *కనెక్షన్ రకం:* ${propType === 'residential' ? 'నివాస గృహం (Cat-1)' : propType === 'commercial' ? 'వాణిజ్యం (Cat-2)' : 'వ్యవసాయం/పరిశ్రమ'}\n` +
            `• *ప్యానెల్ రకం:* ${panelType === 'dcr' ? 'DCR (సబ్సిడీ వర్తిస్తుంది)' : 'NON-DCR'}\n` +
            `• *నెలవారీ కరెంట్ వాడకం:* ${effectiveUnits} యూనిట్లు (బిల్లు: ~₹${tariffResult.totalBill.toLocaleString('en-IN')})\n` +
            `------------------------------------\n` +
            `• *సిఫార్సు సోలార్ పరిమాణం:* ${solarPlan.recKw} kW\n` +
            `• *ప్రభుత్వ సబ్సిడీ (PM Surya Ghar):* ₹${solarPlan.subsidy.toLocaleString('en-IN')}\n` +
            `• *సిస్టమ్ ఖర్చు (Gross Cost):* ₹${solarPlan.unitCost.toLocaleString('en-IN')}\n` +
            `• *మీ నికర పెట్టుబడి (Net Cost):* ₹${solarPlan.netInvestment.toLocaleString('en-IN')}\n` +
            `• *బ్యాంక్ లోన్ సదుపాయం:* ₹${solarPlan.maxLoan.toLocaleString('en-IN')} (EMI: ₹${solarPlan.estEmi.toLocaleString('en-IN')}/mo)\n` +
            `• *నెలవారీ కరెంట్ బిల్లు ఆదా:* ₹${solarPlan.monthlySavings.toLocaleString('en-IN')}/mo\n` +
            `• *25 ఏళ్ల జీవితకాల ఆదా:* ₹${solarPlan.lifetimeSavings.toLocaleString('en-IN')}\n` +
            `• *అవసరమైన స్థలం (Roof Space):* ${solarPlan.spaceDisplay} (${solarPlan.sqft} Sq.Ft)\n` +
            `------------------------------------\n` +
            `నమస్తే ${dealerInfo.name} గారు, దయచేసి మా ఇంటి వద్ద సైట్ సర్వే నిర్వహించి తుది కొటేషన్ పంపగలరు.`;
    } else {
      msg = `*Hello! Prasudharka Solar Rooftop Inquiry*\n` +
            `------------------------------------\n` +
            `• *State:* ${state === 'AP' ? 'Andhra Pradesh (APCPDCL/APSPDCL)' : 'Telangana (TSSPDCL)'}\n` +
            `• *Category:* ${propType.toUpperCase()} | *Panel:* ${panelType.toUpperCase()}\n` +
            `• *Monthly Consumption:* ${effectiveUnits} Units (Bill: ~₹${tariffResult.totalBill.toLocaleString('en-IN')})\n` +
            `------------------------------------\n` +
            `• *Recommended Solar Size:* ${solarPlan.recKw} kW\n` +
            `• *PM Surya Ghar Subsidy:* ₹${solarPlan.subsidy.toLocaleString('en-IN')}\n` +
            `• *System Cost (Unit Cost):* ₹${solarPlan.unitCost.toLocaleString('en-IN')}\n` +
            `• *Net Investment:* ₹${solarPlan.netInvestment.toLocaleString('en-IN')}\n` +
            `• *Max Bank Loan:* ₹${solarPlan.maxLoan.toLocaleString('en-IN')} (EMI: ₹${solarPlan.estEmi.toLocaleString('en-IN')}/mo)\n` +
            `• *Monthly Bill Savings:* ₹${solarPlan.monthlySavings.toLocaleString('en-IN')}/mo\n` +
            `• *25-Year Lifetime Savings:* ₹${solarPlan.lifetimeSavings.toLocaleString('en-IN')}\n` +
            `• *Roof Space Required:* ${solarPlan.spaceDisplay} (${solarPlan.sqft} Sq.Ft)\n` +
            `------------------------------------\n` +
            `Hello ${dealerInfo.name}, please share detailed solar proposal & schedule rooftop site survey.`;
    }

    window.open(getWhatsAppUrl(selectedDealer, msg), '_blank', 'noopener,noreferrer');
  };

  return (
    <section className="calculator-section section-padding" id="calculator">
      <div className="container">
        {/* Section Header */}
        <div className="section-title-wrap text-center">
          <div className="section-tag">
            <Calculator size={15} />
            <ShinyText text={t.calcTag} variant="gold" speed={3.5} />
          </div>
          <h2 className="section-title">{t.calcTitle}</h2>
          <p className="section-subtitle">{t.calcDesc}</p>
        </div>

        <div className="calculator-grid">
          {/* Left Column: Interactive Inputs with SpotlightCard */}
          <SpotlightCard 
            className="calculator-controls-card"
            spotlightColor="rgba(245, 158, 11, 0.12)"
            size={360}
          >
            {/* 1. State Selector */}
            <div className="form-group-block">
              <label className="calc-field-label">{t.lblSelectState}</label>
              <div className="state-pills-row">
                <button
                  type="button"
                  className={`state-select-btn ${state === 'AP' ? 'active' : ''}`}
                  aria-pressed={state === 'AP'}
                  onClick={() => setState('AP')}
                >
                  <span className="lightning-icon">⚡</span>
                  <span lang="te">ఆంధ్రప్రదేశ్ (AP)</span>
                </button>
                <button
                  type="button"
                  className={`state-select-btn ${state === 'TS' ? 'active' : ''}`}
                  aria-pressed={state === 'TS'}
                  onClick={() => setState('TS')}
                >
                  <span className="lightning-icon">⚡</span>
                  <span lang="te">తెలంగాణ (TG)</span>
                </button>
              </div>
            </div>

            {/* 2. Connection Category */}
            <div className="form-group-block">
              <label className="calc-field-label">
                {isTe ? 'కనెక్షన్ వర్గం (టారిఫ్ వర్గం):' : 'Connection Category (Tariff Category):'}
              </label>
              <div className="cat-selector-grid-3">
                <button
                  type="button"
                  className={`cat-card-btn ${propType === 'residential' ? 'active' : ''}`}
                  aria-pressed={propType === 'residential'}
                  onClick={() => handlePropTypeChange('residential')}
                >
                  <span className="cat-pill-tag green-tag">{isTe ? 'CAT-1 (సబ్సిడీ అర్హత)' : 'CAT-1 (SUBSIDY ELIGIBLE)'}</span>
                  <span className="cat-card-text">{isTe ? 'నివాస గృహం' : 'Residential (Home)'}</span>
                </button>

                <button
                  type="button"
                  className={`cat-card-btn ${propType === 'commercial' ? 'active' : ''}`}
                  aria-pressed={propType === 'commercial'}
                  onClick={() => handlePropTypeChange('commercial')}
                >
                  <span className="cat-pill-tag grey-tag">{isTe ? 'CAT-2 (సబ్సిడీ లేదు)' : 'CAT-2 (NO SUBSIDY)'}</span>
                  <span className="cat-card-text">{isTe ? 'వాణిజ్యం (షాప్/ఆఫీస్)' : 'Commercial (Shop/Office)'}</span>
                </button>

                <button
                  type="button"
                  className={`cat-card-btn ${propType === 'farm' ? 'active' : ''}`}
                  aria-pressed={propType === 'farm'}
                  onClick={() => handlePropTypeChange('farm')}
                >
                  <span className="cat-pill-tag grey-tag">{isTe ? 'CAT-3 (సబ్సిడీ లేదు)' : 'CAT-3 (NO SUBSIDY)'}</span>
                  <span className="cat-card-text">{isTe ? 'పరిశ్రమ / వ్యవసాయం' : 'Industry / Agriculture'}</span>
                </button>
              </div>
            </div>

            {/* 3. Solar Panel Type (DCR vs NON-DCR) */}
            <div className="form-group-block">
              <div className="field-header-row">
                <label className="calc-field-label">{t.lblPanelChoice} (DCR / NON-DCR)</label>
                <span className={`panel-status-pill ${propType === 'residential' && panelType === 'dcr' ? 'active' : 'inactive'}`}>
                  {propType === 'residential' && panelType === 'dcr'
                    ? (isTe ? '✓ Cat-1: DCR మాత్రమే (ప్రభుత్వ సబ్సిడీ అర్హత)' : '✓ Cat-1: DCR Only (Govt Subsidy Eligible)')
                    : (isTe ? 'NON-DCR: సబ్సిడీ లేదు' : 'NON-DCR: No Subsidy')}
                </span>
              </div>

              <div className="panel-toggle-grid-2">
                <button
                  type="button"
                  className={`panel-choice-card ${panelType === 'dcr' ? 'active' : 'disabled'}`}
                  aria-pressed={panelType === 'dcr'}
                  onClick={() => propType === 'residential' && setPanelType('dcr')}
                  disabled={propType !== 'residential'}
                  title={propType !== 'residential' ? 'DCR panels apply to residential (Cat-1) subsidy systems only' : undefined}
                >
                  <span className="flag-icon-wrap">🇮🇳</span>
                  <div className="panel-choice-info">
                    <strong className="panel-title">{isTe ? 'DCR ప్యానెల్స్' : 'DCR Panels'}</strong>
                    <span className="panel-desc">{isTe ? 'PM సూర్య ఘర్ సబ్సిడీ అందుబాటులో' : 'PM Surya Ghar Subsidy Available'}</span>
                  </div>
                </button>

                <button
                  type="button"
                  className={`panel-choice-card ${panelType === 'nondcr' ? 'active' : 'disabled'}`}
                  aria-pressed={panelType === 'nondcr'}
                  onClick={() => setPanelType('nondcr')}
                >
                  <span className="flag-icon-wrap globe-icon">🌐</span>
                  <div className="panel-choice-info">
                    <strong className="panel-title">{isTe ? 'NON-DCR ప్యానెల్స్' : 'NON-DCR Panels'}</strong>
                    <span className="panel-desc">{isTe ? 'వాణిజ్యం / తక్కువ ఖర్చు (సబ్సిడీ లేదు)' : 'Commercial / Cost-Effective (No Subsidy)'}</span>
                  </div>
                </button>
              </div>
            </div>

            {/* 4. Calculation Input Mode Tabs */}
            <div className="form-group-block">
              <div className="input-mode-track">
                <button
                  type="button"
                  className={`mode-track-tab ${calcMode === 'units' ? 'active' : ''}`}
                  aria-pressed={calcMode === 'units'}
                  onClick={() => setCalcMode('units')}
                >
                  {isTe ? 'యూనిట్లు' : 'Units'}
                </button>
                <button
                  type="button"
                  className={`mode-track-tab ${calcMode === 'meter' ? 'active' : ''}`}
                  aria-pressed={calcMode === 'meter'}
                  onClick={() => setCalcMode('meter')}
                >
                  {isTe ? 'మీటర్ రీడింగ్' : 'Meter Reading'}
                </button>
                <button
                  type="button"
                  className={`mode-track-tab ${calcMode === 'bill' ? 'active' : ''}`}
                  aria-pressed={calcMode === 'bill'}
                  onClick={() => setCalcMode('bill')}
                >
                  {isTe ? 'బిల్లు మొత్తం (₹)' : 'Bill Amount (₹)'}
                </button>
              </div>

              {/* Mode 1: Units Input */}
              {calcMode === 'units' && (
                <div className="calc-slider-box">
                  <div className="slider-label-row">
                    <span className="slider-left-label">{t.lblUnitsPerMonth}</span>
                    <div className="slider-val-badge">
                      <input 
                        type="number" 
                        min="10" 
                        max="10000" 
                        step="10" 
                        value={units === '' ? '' : units} 
                        onChange={(e) => {
                          const val = e.target.value;
                          setUnits(val === '' ? '' : parseInt(val, 10) || 0);
                        }}
                        onBlur={() => {
                          if (units === '' || Number(units) < 10) setUnits(300);
                        }}
                        className="calc-inline-input"
                        aria-label="Monthly Units"
                      />
                      <span className="unit-label-tag">units</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="1500"
                    step="10"
                    value={Math.min(1500, Math.max(10, Number(units) || 10))}
                    onChange={(e) => setUnits(Number(e.target.value))}
                    className="calc-blue-range"
                    aria-label="Monthly Units Slider"
                  />
                  <div className="slider-tick-labels">
                    <span>50 u</span>
                    <span>300 u</span>
                    <span>750 u</span>
                    <span>1500+ u</span>
                  </div>
                </div>
              )}

              {/* Mode 2: Meter Reading */}
              {calcMode === 'meter' && (
                <div className="calc-slider-box">
                  <div className="meter-reading-grid">
                    <div className="meter-input-cell">
                      <label htmlFor="calc-current-reading">{isTe ? 'ప్రస్తుత రీడింగ్:' : 'Current Reading:'}</label>
                      <input
                        id="calc-current-reading"
                        type="number"
                        value={currentReading === '' ? '' : currentReading}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCurrentReading(val === '' ? '' : parseInt(val, 10) || 0);
                        }}
                        onBlur={() => {
                          if (currentReading === '') setCurrentReading(4520);
                        }}
                        className="custom-input"
                      />
                    </div>
                    <div className="meter-input-cell">
                      <label htmlFor="calc-prev-reading">{isTe ? 'గత రీడింగ్:' : 'Previous Reading:'}</label>
                      <input
                        id="calc-prev-reading"
                        type="number"
                        value={prevReading === '' ? '' : prevReading}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPrevReading(val === '' ? '' : parseInt(val, 10) || 0);
                        }}
                        onBlur={() => {
                          if (prevReading === '') setPrevReading(4220);
                        }}
                        className="custom-input"
                      />
                    </div>
                  </div>
                  <div className="meter-diff-badge">
                    <span>{isTe ? 'లెక్కించిన నెలవారీ యూనిట్లు:' : 'Calculated Monthly Units:'}</span>
                    <strong className="text-gold">{effectiveUnits} {isTe ? 'యూనిట్లు' : 'units'}</strong>
                  </div>
                </div>
              )}

              {/* Mode 3: Bill Amount */}
              {calcMode === 'bill' && (
                <div className="calc-slider-box">
                  <div className="slider-label-row">
                    <span className="slider-left-label">{t.lblBillAmount}</span>
                    <div className="slider-val-badge">
                      <span className="rupee-sym-blue">₹</span>
                      <input 
                        type="number" 
                        min="500" 
                        max="500000" 
                        step="100" 
                        value={billAmount === '' ? '' : billAmount} 
                        onChange={(e) => {
                          const val = e.target.value;
                          setBillAmount(val === '' ? '' : parseInt(val, 10) || 0);
                        }}
                        onBlur={() => {
                          if (billAmount === '' || Number(billAmount) < 100) setBillAmount(3000);
                        }}
                        className="calc-inline-input"
                        aria-label="Monthly Power Bill in Rupees"
                      />
                    </div>
                  </div>
                  <input
                    type="range"
                    min="500"
                    max="25000"
                    step="100"
                    value={Math.min(25000, Math.max(500, Number(billAmount) || 500))}
                    onChange={(e) => setBillAmount(Number(e.target.value))}
                    className="calc-blue-range"
                    aria-label="Monthly Power Bill Slider"
                  />
                  <div className="slider-tick-labels">
                    <span>₹500</span>
                    <span>₹5,000</span>
                    <span>₹15,000</span>
                    <span>₹25,000+</span>
                  </div>
                </div>
              )}
            </div>

            {/* Current DISCOM Bill & Tariff Breakdown Summary */}
            <div className="discom-tariff-box" role="group" aria-label={t.resBillHeading}>
              <div className="tariff-box-header">
                <span className="tariff-header-title">
                  {state === 'AP' ? 'AP TARIFF (APCPDCL / APSPDCL)' : 'TELANGANA TARIFF (TSSPDCL)'}
                </span>
                <span className="tariff-rate-badge">
                  {isTe ? 'సగటు' : 'Avg'}: ₹{tariffResult.effectiveRate} / {isTe ? 'యూనిట్' : 'unit'}
                </span>
              </div>

              <div className="tariff-data-row">
                <span>{t.energyChargesLabel}</span>
                <strong>₹{tariffResult.energyCharges.toLocaleString('en-IN')}</strong>
              </div>

              <div className="tariff-data-row">
                <span>{t.otherChargesLabel}</span>
                <strong>₹{tariffResult.otherCharges.toLocaleString('en-IN')}</strong>
              </div>

              <div className="tariff-total-highlight-row">
                <span className="total-label">{t.totalBillLabel}</span>
                <span className="total-amount-blue">₹{tariffResult.totalBill.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </SpotlightCard>

          {/* Right Column: Dark Navy Card with SpotlightCard */}
          <SpotlightCard 
            className="calculator-dark-results-card"
            spotlightColor="rgba(6, 182, 212, 0.18)"
            size={400}
          >
            <div className="dark-card-header">
              <h3 className="dark-card-title">{isTe ? 'మీ సోలార్ అంచనా & లాభాలు' : 'Your Solar Estimate & Returns'}</h3>
              <span className="dark-card-pill-tag">
                {state} • {tariffResult.load} KW {isTe ? 'లోడ్' : 'LOAD'} • {panelType.toUpperCase()}
              </span>
            </div>

            {/* 4 Metric Cards Grid (2x2) */}
            <div className="dark-metrics-grid">
              <div className="dark-metric-box">
                <div className="dark-metric-label">{t.recSolarLabel}</div>
                <div className="dark-metric-val">{solarPlan.recKw} kW</div>
              </div>

              <div className="dark-metric-box gold-border">
                <div className="dark-metric-label">{t.subsidyAmountLabel}</div>
                <div className="dark-metric-val text-gold">
                  <CountUp to={solarPlan.subsidy} prefix="₹" duration={1} separator="," />
                </div>
              </div>

              <div className="dark-metric-box">
                <div className="dark-metric-label">{t.roofSpaceLabel}</div>
                <div className="dark-metric-val">{solarPlan.spaceDisplay}</div>
              </div>

              <div className="dark-metric-box green-border">
                <div className="dark-metric-label">{t.monthlySavingsLabel}</div>
                <div className="dark-metric-val text-green">
                  <CountUp to={solarPlan.monthlySavings} prefix="₹" suffix={isTe ? '/నెల' : '/mo'} duration={1} separator="," />
                </div>
              </div>
            </div>

            {/* Financial 2x2 Box */}
            <div className="dark-finance-specs-box">
              <div className="finance-spec-cell">
                <span className="fin-lbl">{isTe ? 'యూనిట్ ఖర్చు' : 'Unit Cost'} ({panelType.toUpperCase()})</span>
                <span className="fin-amt">₹{solarPlan.unitCost.toLocaleString('en-IN')}</span>
              </div>
              <div className="finance-spec-cell">
                <span className="fin-lbl">{isTe ? 'గరిష్ట లోన్' : 'Max Loan'}</span>
                <span className="fin-amt">₹{solarPlan.maxLoan.toLocaleString('en-IN')}</span>
              </div>
              <div className="finance-spec-cell">
                <span className="fin-lbl">{isTe ? 'అంచనా EMI' : 'Est. EMI'}</span>
                <span className="fin-emi-tag">₹{solarPlan.estEmi.toLocaleString('en-IN')} / {isTe ? 'నెల' : 'mo'}</span>
              </div>
              <div className="finance-spec-cell">
                <span className="fin-lbl">{isTe ? 'విద్యుత్ ఉత్పత్తి' : 'Power Gen.'}</span>
                <span className="fin-amt">{solarPlan.powerGenDay} {isTe ? 'యూనిట్లు/రోజు' : 'units/day'}</span>
              </div>
            </div>

            {/* Solar Generation & Offset Bar */}
            <div className="dark-offset-bar-section">
              <div className="offset-text-flex">
                <span>{isTe ? 'సోలార్ ఉత్పత్తి:' : 'Solar Generation:'} <strong>{solarPlan.solarMonthlyGen} {isTe ? 'యూనిట్లు/నెల' : 'units/mo'}</strong></span>
                <span>{isTe ? 'ఆఫ్సెట్:' : 'Offset:'} <strong>{solarPlan.offsetPct}%</strong></span>
              </div>
              <div className="offset-bar-bg-track">
                <div className="offset-bar-cyan-fill" style={{ width: `${solarPlan.offsetPct}%` }}></div>
              </div>
            </div>

            {/* 25-Year Lifetime Savings Banner with CountUp */}
            <div className="dark-lifetime-banner">
              <div className="lifetime-info-col">
                <h4 className="lifetime-heading">{t.lifetime25YrLabel}</h4>
                <p className="lifetime-subtext">{roiSummary}</p>
              </div>
              <div className="lifetime-val-blue">
                <CountUp to={solarPlan.lifetimeSavings} prefix="₹" duration={1} separator="," />
              </div>
            </div>

            {/* WhatsApp Quote Button with Magnet */}
            <Magnet magnetStrength={0.2} padding={15}>
              <button
                onClick={handleSendWhatsAppPlan}
                className="dark-calc-whatsapp-btn"
              >
                <WhatsAppIcon size={20} />
                <span>{t.btnSendCalcWhatsApp}</span>
              </button>
            </Magnet>
          </SpotlightCard>
        </div>
      </div>
    </section>
  );
};

export default SolarCalculator;
