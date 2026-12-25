import { useState } from "react";
import { RotateCcw, Scale, Info, Wallet, Coins, Gem, ChartNoAxesCombined, Store, House, Bitcoin, HandCoins, CreditCard, Receipt, TrendingUp, TrendingDown } from "lucide-react";
import ToolPage from "@/components/ToolPage";

const GOLD_NISAB_GRAMS = 87.48;
const SILVER_NISAB_GRAMS = 612.36;
const ZAKAT_RATE = 0.025;

const CURRENCIES = [
  { code: "INR", symbol: "₹", label: "Indian Rupee" },
  { code: "USD", symbol: "$", label: "US Dollar" },
  { code: "PKR", symbol: "₨", label: "Pakistani Rupee" },
  { code: "AED", symbol: "د.إ", label: "UAE Dirham" },
  { code: "SAR", symbol: "﷼", label: "Saudi Riyal" },
  { code: "GBP", symbol: "£", label: "British Pound" },
  { code: "EUR", symbol: "€", label: "Euro" },
  { code: "BDT", symbol: "৳", label: "Bangladeshi Taka" },
  { code: "MYR", symbol: "RM", label: "Malaysian Ringgit" },
  { code: "IDR", symbol: "Rp", label: "Indonesian Rupiah" },
];

const ASSET_FIELDS = [
  { key: "cash", label: "Cash in Hand & Bank", tooltip: "Total cash in bank accounts and physical cash you possess." },
  { key: "gold", label: "Gold Value", tooltip: "Include the value of eligible gold. Ask about personal jewelry." },
  { key: "silver", label: "Silver Value", tooltip: "Market value of all silver you own." },
  { key: "stocks", label: "Stocks & Investments", tooltip: "Current value of shares, mutual funds, and other investments." },
  { key: "business", label: "Business Assets & Inventory", tooltip: "Value of goods for sale and business cash. Check the treatment of fixed assets separately." },
  { key: "rental", label: "Rental savings", tooltip: "Enter rental savings only if you have not included them as cash." },
  { key: "crypto", label: "Cryptocurrency", tooltip: "Current market value of all crypto holdings (Bitcoin, Ethereum, etc.)." },
  { key: "receivables", label: "Money Owed to You", tooltip: "Debts others owe you that you expect to receive." },
];

const DEDUCTION_FIELDS = [
  { key: "debts", label: "Short-term Debts", tooltip: "Include only debts your scholar advises are deductible." },
  { key: "expenses", label: "Immediate Expenses", tooltip: "Essential living expenses due immediately (rent, utilities, food)." },
];


const icons = {cash:Wallet,gold:Coins,silver:Gem,stocks:ChartNoAxesCombined,business:Store,rental:House,crypto:Bitcoin,receivables:HandCoins,debts:CreditCard,expenses:Receipt};

function Money({name,label,hint,value,change,symbol}) {
  const Icon = icons[name];
  const [show,toggle] = useState(false);
  const id = "amount-"+name;
  return <div className={Icon?"z-amount":"z-price"}>
    {Icon && <span className="z-icon"><Icon size={18}/></span>}
    <div className="z-field">
      <div className="flex items-center gap-1">
        <label htmlFor={id}>{label}</label>
        {hint && <button className="z-info" aria-label={"About "+label} aria-expanded={show} onClick={()=>toggle(!show)}><Info size={14}/></button>}
      </div>
      <div className="z-money">
        <span>{symbol}</span><input id={id} type="number" min="0" step="any" inputMode="decimal"
          placeholder="0" value={value ?? ""} onChange={e=>change(e.target.value)}/>
      </div>
    </div>
    {show && <p className="sf-hint">{hint}</p>}
  </div>;
}

export default function ZakatCalculator() {
  const [values,setValues] = useState({});
  const [currency,setCurrency] = useState("INR");
  const [metal,setMetal] = useState("Silver");
  const symbol = CURRENCIES.find(c=>c.code===currency).symbol;
  const fmt = number => number.toLocaleString(undefined,{style:"currency",currency});
  const total = fields => fields.reduce((sum,{key})=>sum+Number(values[key]||0),0);
  const assets = total(ASSET_FIELDS);
  const deductions = total(DEDUCTION_FIELDS);
  const net = Math.max(0,assets-deductions);
  const price = Number(values[metal] || 0);
  const threshold = price*(metal==="Gold"?GOLD_NISAB_GRAMS:SILVER_NISAB_GRAMS);
  const invalid = Object.values(values).some(v=>Number(v)<0 || !Number.isFinite(Number(v))) || ![assets,deductions,threshold].every(Number.isFinite);
  const input = (key,label,hint) => <Money name={key} key={key} label={label} hint={hint} symbol={symbol}
    value={values[key]} change={value=>setValues({...values,[key]:value})}/>;
  function clear() {
    if (Object.values(values).some(Boolean) && !window.confirm("Clear amounts and metal prices? Currency changes do not convert balances.")) return false;
    setValues({});
    return true;
  }
  return <ToolPage title="Zakat Calculator" eyebrow="Financial" className="sf-zakat"
    actions={<button className="tool-icon" onClick={clear} aria-label="Clear amounts" title="Clear amounts"><RotateCcw size={17}/></button>}>
    <div className="tool-note"><HandCoins size={19}/><p>Estimate <strong>2.5%</strong> of eligible net wealth if it reaches nisab and the lunar-year requirement is met.</p></div>
    <section className="tool-card">
      <h2 className="flex items-center gap-2 font-semibold"><Scale size={18} className="text-primary"/>Nisab & currency settings</h2>
      <label className="mt-5 block text-sm font-medium">Currency
        <select value={currency} onChange={e=>{if(clear())setCurrency(e.target.value);}}>
          {CURRENCIES.map(c=><option key={c.code} value={c.code}>{c.symbol}{"\u3000"}{c.code} — {c.label}</option>)}
        </select>
      </label>
      <fieldset className="my-4">
        <legend className="mb-2 text-sm font-medium">Nisab type</legend>
        <div className="z-cols">{["Silver","Gold"].map(m=>
          <button key={m} aria-pressed={metal===m} onClick={()=>setMetal(m)}>
            <Coins size={17} color={m==="Silver"?"#67797a":"#a57423"}/>
            <span>{m} Nisab<small>{m==="Silver"?SILVER_NISAB_GRAMS:GOLD_NISAB_GRAMS} g</small></span>
          </button>)}</div>
      </fieldset>
      <div className="z-cols">{input("Gold","Gold price / gram")}{input("Silver","Silver price / gram")}</div>
      <p className="sf-hint mt-3">{price>0 && !invalid?"Nisab threshold · "+fmt(threshold):"Enter the current "+metal.toLowerCase()+" price in "+currency+"."}</p>
    </section>
    {[[ASSET_FIELDS,"Your assets",assets,TrendingUp],[DEDUCTION_FIELDS,"Deductions",deductions,TrendingDown]].map(([fields,title,sum,Icon],i)=>
      <details key={title} className="sf-ledger" open={i===0}>
        <summary><Icon size={18}/>{title}<span>{invalid?"—":sum>0?fmt(sum):""}</span></summary>
        {fields.map(({key,label,tooltip})=>input(key,label,tooltip))}
      </details>)}
    <div className="tool-card mt-6">
      <h2 className="mb-3 font-semibold">Your calculation</h2>
      {[["Total assets",assets],["Deductions",deductions],["Net wealth",net],[metal+" nisab",threshold]].map(([label,n],i)=>
        <div key={label} className="flex justify-between gap-3 py-1.5 text-sm"><span>{label}</span><strong>{invalid || (i===3 && price<=0) ? "—" : fmt(n)}</strong></div>)}
    </div>
    <div className="tool-result mt-5" aria-live="polite">
      <small>Estimated Zakat</small>
      {invalid ? <p>Enter valid amounts of zero or more.</p> : <>
        <p className="my-1 text-3xl font-semibold">{price>0?fmt(net>=threshold?net*ZAKAT_RATE:0):"—"}</p>
        <p className="text-sm">Net wealth · {fmt(net)}</p>
        <p className="mt-3 text-sm">{!price ? "Enter the "+metal.toLowerCase()+" price to calculate your estimate." : net>=threshold ? "At or above nisab · 2.5% of eligible net wealth" : "Below the selected nisab"}</p>
      </>}
    </div>
    <div className="tool-group">
      <details><summary>How the estimate works</summary>
        <p>Use amounts eligible on your lunar-year assessment date. The calculator subtracts deductions once, compares the balance with the selected threshold and applies 2.5% to the full eligible balance if it reaches that threshold.</p>
        <p>Ask a qualified scholar about your holding period, jewelry, investments, debt deductions and which threshold to use. Avoid counting any amounts twice.</p>
        <p className="sf-hint"><a data-source="bukhari-corpus" className="underline" href="https://sunnah.com/bukhari:1454" target="_blank" rel="noreferrer">Silver rate · Sahih al-Bukhari 1454 · Anas ibn Malik</a><br/>
          <a className="underline" href="https://www.islamic-relief.org.uk/giving/islamic-giving/zakat/nisab/" target="_blank" rel="noreferrer">Nisab weights used by Islamic Relief UK</a></p>
      </details>
    </div>
  </ToolPage>;
}
