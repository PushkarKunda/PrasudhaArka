import { useState } from 'react';
import { Sparkles, MapPin, IndianRupee, Home, Building2 } from 'lucide-react';
import { WhatsAppIcon } from '../WhatsAppIcon';
import { calculateSolarSpecs } from '../../../data/tariffs';
import './QuickQuoteCard.css';

// Telangana districts / cities and common Hyderabad localities. Anything else
// is treated as Andhra Pradesh, which matches the rest of the site's service
// area. Telugu spellings are included because the location field is free text.
const TELANGANA_HINTS = [
  'telangana', 'తెలంగాణ',
  'hyderabad', 'హైదరాబాద్', 'secunderabad', 'సికింద్రాబాద్',
  'tukkuguda', 'తుక్కుగూడ', 'gachibowli', 'kukatpally', 'shamshabad',
  'warangal', 'వరంగల్', 'hanamkonda', 'హనుమకొండ',
  'karimnagar', 'కరీంనగర్', 'nizamabad', 'నిజామాబాద్',
  'khammam', 'ఖమ్మం', 'mahbubnagar', 'మహబూబ్‌నగర్',
  'nalgonda', 'నల్గొండ', 'adilabad', 'ఆదిలాబాద్',
  'suryapet', 'సూర్యాపేట', 'siddipet', 'సిద్దిపేట',
  'medak', 'మెదక్', 'nirmal', 'నిర్మల్',
  'kamareddy', 'కామారెడ్డి', 'jagtial', 'జగిత్యాల',
  'peddapalli', 'పెద్దపల్లి', 'mancherial', 'మంచిర్యాల',
  'kothagudem', 'కొత్తగూడెం', 'bhadradri', 'భద్రాద్రి',
  'wanaparthy', 'వనపర్తి', 'gadwal', 'గద్వాల',
  'nagarkurnool', 'నాగర్‌కర్నూల్', 'jogulamba', 'జోగులాంబ',
  'medchal', 'మేడ్చల్', 'malkajgiri', 'మల్కాజ్‌గిరి',
  'rangareddy', 'రంగారెడ్డి', 'vikarabad', 'వికారాబాద్',
  'sangareddy', 'సంగారెడ్డి', 'jangaon', 'జనగాం',
  'bhongir', 'భువనగిరి', 'yadadri', 'యాదాద్రి',
];

const inferStateFromLocation = (location) => {
  const value = (location || '').trim().toLowerCase();
  if (!value) return null;
  return TELANGANA_HINTS.some((hint) => value.includes(hint.toLowerCase())) ? 'TS' : 'AP';
};

export const QuickQuoteCard = ({ lang, t }) => {
  const [bill, setBill] = useState(3000);
  const [location, setLocation] = useState('');
  const [propType, setPropType] = useState('residential');
  const [dealer, setDealer] = useState('sudhakar');

  // Infer the DISCOM from the typed location; fall back to the selected
  // dealer's region so an empty field is not always charged AP tariffs.
  const inferredState = inferStateFromLocation(location);
  const stateKey = inferredState || (dealer === 'sudhakar' ? 'TS' : 'AP');

  const specs = calculateSolarSpecs({
    billAmount: bill,
    calcMode: 'bill',
    state: stateKey,
    propType,
    // Non-residential connections are not eligible for DCR/subsidy systems.
    panelType: propType === 'residential' ? 'dcr' : 'nondcr'
  });

  const handleRedirectToInquiry = (e) => {
    e.preventDefault();

    // Map recommended kW to category select options in contact form
    const recKw = specs.recommendedKW || 3;
    const mappedCap = recKw >= 10 ? '10kW+' : recKw >= 5 ? '5kW' : recKw >= 3 ? '3kW' : recKw >= 2 ? '2kW' : '1kW';

    // Dispatch event to pre-populate contact inquiry form
    window.dispatchEvent(new CustomEvent('prefillInquiryForm', {
      detail: {
        town: location || '',
        capacity: mappedCap,
        dealer: dealer || 'sudhakar'
      }
    }));

    // Smoothly scroll down to the last inquiry form
    const targetElement = document.getElementById('inquiry-form') || document.getElementById('contact');
    if (targetElement) {
      targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => {
        const nameInput = targetElement.querySelector('input[type="text"]');
        if (nameInput) {
          nameInput.focus();
        }
      }, 500);
    }
  };

  return (
    <div className="quick-quote-card glassmorphism-card-glow">
      <div className="card-header-badge">
        <Sparkles size={16} className="text-gold" />
        <span>{t.quickCardTitle}</span>
      </div>
      <p className="card-sub-desc">{t.quickCardSub}</p>

      <form onSubmit={handleRedirectToInquiry} className="quick-form">
        {/* Bill input */}
        <div className="form-group">
          <label className="form-label" htmlFor="quick-bill-input">
            <IndianRupee size={15} />
            <span>{t.lblMonthlyBill}</span>
          </label>
          <div className="range-with-input">
            <input 
              type="range" 
              min="800" 
              max="25000" 
              step="100" 
              value={Math.min(25000, Math.max(800, Number(bill) || 800))}
              onChange={(e) => setBill(Number(e.target.value))}
              className="custom-range"
              aria-label="Monthly Power Bill Slider"
            />
            <div className="bill-input-badge">
              <span className="bill-currency-symbol">₹</span>
              <input
                id="quick-bill-input"
                type="number"
                min="500"
                max="500000"
                step="100"
                value={bill === '' ? '' : bill}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '') {
                    setBill('');
                  } else {
                    const num = parseInt(val, 10);
                    setBill(isNaN(num) ? '' : num);
                  }
                }}
                onBlur={() => {
                  if (bill === '' || Number(bill) < 100) {
                    setBill(3000);
                  }
                }}
                className="bill-number-input"
                placeholder="3000"
                aria-label="Enter Monthly Power Bill in Rupees"
              />
            </div>
          </div>
        </div>

        {/* Location input */}
        <div className="form-group">
          <label htmlFor="qq-location" className="form-label">
            <MapPin size={15} />
            <span>{t.lblLocation}</span>
          </label>
          <input 
            id="qq-location"
            type="text" 
            placeholder={lang === 'te' ? 'ఉదా: జమ్మలమడుగు, కడప, హైదరాబాద్, తుక్కుగూడ...' : 'e.g. Jammalamadugu, Kadapa, Hyderabad...'}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="custom-input"
            required
          />
        </div>

        {/* Property Type Toggle */}
        <div className="form-group">
          <span className="form-label" id="qq-prop-label">
            <span>{t.lblPropType}</span>
          </span>
          <div className="prop-toggle-group" role="group" aria-labelledby="qq-prop-label">
            <button
              type="button"
              className={`prop-btn ${propType === 'residential' ? 'active' : ''}`}
              onClick={() => setPropType('residential')}
              aria-pressed={propType === 'residential'}
            >
              <Home size={15} />
              <span>{t.optRes}</span>
            </button>
            <button
              type="button"
              className={`prop-btn ${propType === 'commercial' ? 'active' : ''}`}
              onClick={() => setPropType('commercial')}
              aria-pressed={propType === 'commercial'}
            >
              <Building2 size={15} />
              <span>{t.optComm}</span>
            </button>
          </div>
        </div>

        {/* Dealer Selection */}
        <fieldset className="form-group form-fieldset">
          <legend className="form-label">
            <span>{lang === 'te' ? 'సంప్రదించాల్సిన డీలర్:' : 'Select Nearest Dealer:'}</span>
          </legend>
          <div className="dealer-radio-group">
            <label className={`dealer-chip ${dealer === 'sudhakar' ? 'active' : ''}`}>
              <input 
                type="radio" 
                name="quickDealer" 
                checked={dealer === 'sudhakar'} 
                onChange={() => setDealer('sudhakar')}
              />
              <span><strong>{lang === 'te' ? 'కె. సుధాకర్' : 'K. Sudhakar'}</strong> ({lang === 'te' ? 'హైదరాబాద్' : 'HYD'})</span>
            </label>
            <label className={`dealer-chip ${dealer === 'bhaskar' ? 'active' : ''}`}>
              <input 
                type="radio" 
                name="quickDealer" 
                checked={dealer === 'bhaskar'} 
                onChange={() => setDealer('bhaskar')}
              />
              <span><strong>{lang === 'te' ? 'కె. భాస్కర్' : 'K. Bhaskar'}</strong> ({lang === 'te' ? 'జమ్మలమడుగు / ఏపీ' : 'JMD / AP'})</span>
            </label>
          </div>
        </fieldset>

        {/* Quick Result Preview Box */}
        <div className="quick-result-box">
          <div className="result-stat-row">
            <span className="stat-name">{lang === 'te' ? 'అంచనా టారిఫ్' : 'Estimated Tariff'}</span>
            <span className="stat-val">
              {stateKey === 'TS'
                ? (lang === 'te' ? 'తెలంగాణ (TSSPDCL)' : 'Telangana (TSSPDCL)')
                : (lang === 'te' ? 'ఆంధ్రప్రదేశ్ (APSPDCL)' : 'Andhra Pradesh (APSPDCL)')}
            </span>
          </div>
          <div className="result-stat-row">
            <span className="stat-name">{lang === 'te' ? 'సిఫార్సు సామర్థ్యం' : 'Recommended Capacity'}</span>
            <span className="stat-val text-gold">{specs.recommendedKW} kW</span>
          </div>
          <div className="result-stat-row">
            <span className="stat-name">{lang === 'te' ? 'కేంద్ర ప్రభుత్వ సబ్సిడీ' : 'Govt Subsidy'}</span>
            <span className="stat-val text-emerald-400">₹{specs.subsidy.toLocaleString('en-IN')}</span>
          </div>
          <div className="result-stat-row">
            <span className="stat-name">{lang === 'te' ? 'నెలవారీ ఆదా' : 'Monthly Bill Savings'}</span>
            <span className="stat-val text-cyan-400">₹{specs.monthlySavings.toLocaleString('en-IN')}/mo</span>
          </div>
        </div>

        {/* Submit */}
        <button type="submit" className="btn btn-whatsapp btn-block btn-lg">
          <WhatsAppIcon size={18} />
          <span>{t.btnGetQuickQuote}</span>
        </button>
      </form>
    </div>
  );
};

export default QuickQuoteCard;
