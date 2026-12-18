import { useEffect, useState } from "react"

type Month = { month: string; lines: number; revenue: number; invoices: number }
type Country = { country: string; lines: number; revenue: number }
type Mis = {
  source: string
  rawRows: number
  duplicateRows: number
  cancelRows: number
  cancelValue: number
  nonProductRows: number
  salesLines: number
  invoices: number
  customers: number
  revenue: number
  ukRevenue: number
  ukShare: number
  missingCustomerRows: number
  missingCustomerValue: number
  peakMonth: string
  peakRevenue: number
  months: Month[]
  countries: Country[]
}

const gbp = (value: number) =>
  value.toLocaleString("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 })

const TABS = ["Overview", "Months", "Countries", "Exceptions", "Definitions"] as const

export default function App() {
  const [mis, setMis] = useState<Mis | null>(null)
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview")
  const [month, setMonth] = useState("")
  const [country, setCountry] = useState("All")

  useEffect(() => {
    fetch("/mis.json")
      .then((response) => response.json())
      .then((data: Mis) => {
        setMis(data)
        setMonth(data.peakMonth)
      })
  }, [])

  if (!mis) return <main className="app">Loading the sales file...</main>

  const picked = mis.months.find((row) => row.month === month) ?? mis.months[0]
  const maxMonth = Math.max(...mis.months.map((row) => row.revenue))
  const countries = country === "All" ? mis.countries.slice(0, 12) : mis.countries.filter((row) => row.country === country)

  return (
    <main className="app">
      <div className="top">
        <div>
          <p className="eyebrow">UCI Online Retail · Dec 2010 to Dec 2011 · Chitrang</p>
          <h1>Online retail sales MIS</h1>
          <p className="lede">
            {mis.rawRows.toLocaleString("en-GB")} real invoice lines from a UK gift retailer.
            The workbook uses VLOOKUP for the product name and HLOOKUP for the month card.
            December 2011 stops on 9 December.
          </p>
        </div>
        <a className="excel" href="/Online-Retail-Sales-MIS.xlsx">
          <strong>Download Excel</strong>
          <span>Register, product lookup, and month card</span>
        </a>
      </div>
      <nav>
        {TABS.map((name) => (
          <button key={name} className={name === tab ? "on" : ""} type="button" onClick={() => setTab(name)}>
            {name}
          </button>
        ))}
      </nav>
      <section className="kpis">
        <article className="card"><span>Sales lines</span><strong>{mis.salesLines.toLocaleString("en-GB")}</strong></article>
        <article className="card"><span>Revenue</span><strong>{gbp(mis.revenue)}</strong></article>
        <article className="card"><span>United Kingdom</span><strong>{(mis.ukShare * 100).toFixed(1)}%</strong></article>
        <article className="card"><span>Peak month</span><strong>{mis.peakMonth}</strong></article>
      </section>

      {tab === "Overview" && (
        <section className="panel note">
          <h2>Sales note</h2>
          <p>
            After the cleaning rules, {mis.salesLines.toLocaleString("en-GB")} lines remain, across {mis.invoices.toLocaleString("en-GB")} invoices and {mis.customers.toLocaleString("en-GB")} customers with an id.
            Revenue is {gbp(mis.revenue)}. The United Kingdom is {gbp(mis.ukRevenue)}, {(mis.ukShare * 100).toFixed(1)}% of that revenue.
            {mis.peakMonth} is the peak month at {gbp(mis.peakRevenue)}.
            {mis.missingCustomerRows.toLocaleString("en-GB")} sales lines have no customer id. They stay in revenue, at {gbp(mis.missingCustomerValue)}.
          </p>
        </section>
      )}

      {tab === "Months" && (
        <section className="panel">
          <div className="tools">
            <label htmlFor="month">Month</label>
            <select id="month" value={month} onChange={(event) => setMonth(event.target.value)}>
              {mis.months.map((row) => <option key={row.month}>{row.month}</option>)}
            </select>
          </div>
          <p><b>{picked.month}.</b> {gbp(picked.revenue)} across {picked.lines.toLocaleString("en-GB")} lines and {picked.invoices.toLocaleString("en-GB")} invoices.</p>
          {mis.months.map((row) => (
            <div className="row" key={row.month}>
              <b>{row.month}</b>
              <div className="track"><i style={{ width: `${(row.revenue / maxMonth) * 100}%` }} /></div>
              <span>{gbp(row.revenue)}</span>
            </div>
          ))}
        </section>
      )}

      {tab === "Countries" && (
        <section className="panel">
          <div className="tools">
            <label htmlFor="country">Country</label>
            <select id="country" value={country} onChange={(event) => setCountry(event.target.value)}>
              <option>All</option>
              {mis.countries.map((row) => <option key={row.country}>{row.country}</option>)}
            </select>
          </div>
          <table>
            <thead><tr><th>Country</th><th>Lines</th><th>Revenue</th></tr></thead>
            <tbody>
              {countries.map((row) => (
                <tr key={row.country}>
                  <td>{row.country}</td>
                  <td>{row.lines.toLocaleString("en-GB")}</td>
                  <td>{gbp(row.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === "Exceptions" && (
        <section className="panel">
          <h2>Kept out of sales, or flagged</h2>
          <table>
            <thead><tr><th>Check</th><th>Rows</th><th>Value</th></tr></thead>
            <tbody>
              <tr><td>Raw rows</td><td>{mis.rawRows.toLocaleString("en-GB")}</td><td></td></tr>
              <tr><td>Exact duplicate rows removed</td><td>{mis.duplicateRows.toLocaleString("en-GB")}</td><td></td></tr>
              <tr><td>Cancellation rows kept out of sales</td><td>{mis.cancelRows.toLocaleString("en-GB")}</td><td>{gbp(mis.cancelValue)}</td></tr>
              <tr><td>Postage, fee, and manual codes kept out</td><td>{mis.nonProductRows.toLocaleString("en-GB")}</td><td></td></tr>
              <tr><td>Sales lines with no customer id</td><td>{mis.missingCustomerRows.toLocaleString("en-GB")}</td><td>{gbp(mis.missingCustomerValue)}</td></tr>
            </tbody>
          </table>
        </section>
      )}

      {tab === "Definitions" && (
        <section className="panel">
          <h2>How the workbook counts</h2>
          <p>Source: {mis.source}. Chen, D. Online Retail. UCI Machine Learning Repository. CC BY 4.0.</p>
          <p>A sales line is not a cancellation, not a postage or fee code, and has quantity and unit price above zero. Line value is quantity times unit price.</p>
          <p>VLOOKUP returns the product name from the Products sheet. HLOOKUP reads the month typed on the Dashboard. SUMIFS totals a country.</p>
          <p>The same cut is in sql/sales.sql. Author: Chitrang.</p>
        </section>
      )}
    </main>
  )
}
