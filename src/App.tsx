import { useEffect, useMemo, useState } from "react"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

type Month = { month: string; lines: number; revenue: number; invoices: number }
type Country = { country: string; lines: number; revenue: number }
type Mis = {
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

function Tip({ active, payload }: { active?: boolean; payload?: { payload: Month | Country }[] }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  if ("invoices" in row) {
    return (
      <div className="tip">
        <b>{row.month}</b>
        {gbp(row.revenue)} · {row.lines.toLocaleString("en-GB")} lines · {row.invoices.toLocaleString("en-GB")} invoices
      </div>
    )
  }
  return (
    <div className="tip">
      <b>{row.country}</b>
      {gbp(row.revenue)} · {row.lines.toLocaleString("en-GB")} lines
    </div>
  )
}

export default function App() {
  const [mis, setMis] = useState<Mis | null>(null)
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview")
  const [month, setMonth] = useState("")
  const [hideUk, setHideUk] = useState(true)
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState<"revenue" | "lines">("revenue")

  useEffect(() => {
    fetch("/mis.json")
      .then((response) => response.json())
      .then((data: Mis) => {
        setMis(data)
        setMonth(data.peakMonth)
      })
  }, [])

  const countries = useMemo(() => {
    if (!mis) return []
    return mis.countries
      .filter((row) => (hideUk ? row.country !== "United Kingdom" : true))
      .filter((row) => row.country.toLowerCase().includes(query.toLowerCase()))
      .sort((a, b) => b[sort] - a[sort])
  }, [mis, hideUk, query, sort])

  if (!mis) return <main className="app">Loading the sales file...</main>

  const picked = mis.months.find((row) => row.month === month) ?? mis.months[0]
  const index = mis.months.findIndex((row) => row.month === picked.month)
  const previous = index > 0 ? mis.months[index - 1] : null
  const change = previous ? (picked.revenue / previous.revenue - 1) * 100 : 0

  return (
    <main className="app">
      <div className="top">
        <div>
          <p className="eyebrow">UCI Online Retail · Dec 2010 to Dec 2011 · Chitrang</p>
          <h1>Online retail sales MIS</h1>
          <p className="lede">
            {mis.rawRows.toLocaleString("en-GB")} real invoice lines. Click a month or a country. The United Kingdom is large enough to hide when you want the rest of the map.
          </p>
        </div>
        <a className="excel" href="/Online-Retail-Sales-MIS.xlsx">
          <strong>Download Excel</strong>
          <span>VLOOKUP, HLOOKUP, SUMIFS</span>
        </a>
      </div>
      <nav>
        {TABS.map((name) => (
          <button key={name} className={name === tab ? "on" : ""} type="button" onClick={() => setTab(name)}>{name}</button>
        ))}
      </nav>
      <section className="kpis">
        <article className="card"><span>Sales lines</span><strong>{mis.salesLines.toLocaleString("en-GB")}</strong><em>{mis.invoices.toLocaleString("en-GB")} invoices</em></article>
        <article className="card"><span>Revenue</span><strong>{gbp(mis.revenue)}</strong><em>{mis.customers.toLocaleString("en-GB")} named customers</em></article>
        <article className="card"><span>United Kingdom</span><strong>{(mis.ukShare * 100).toFixed(1)}%</strong><em>{gbp(mis.ukRevenue)}</em></article>
        <article className="card"><span>{picked.month}</span><strong>{gbp(picked.revenue)}</strong><em>{previous ? `${change > 0 ? "+" : ""}${change.toFixed(1)}% vs ${previous.month}` : "First month"}</em></article>
      </section>

      {(tab === "Overview" || tab === "Months") && (
        <div className="grid">
          <section className="panel">
            <h2>Monthly revenue</h2>
            <p className="quiet">Click a month on the chart or below. December 2011 stops on 9 December, so it is not a full month.</p>
            <div className="months">
              {mis.months.map((row) => (
                <button key={row.month} type="button" className={row.month === picked.month ? "on" : ""} onClick={() => setMonth(row.month)}>{row.month}</button>
              ))}
            </div>
            <div className="chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={mis.months} onClick={(state) => state?.activeLabel && setMonth(String(state.activeLabel))}>
                  <CartesianGrid stroke="#234255" vertical={false} />
                  <XAxis dataKey="month" stroke="#8aa0ad" tick={{ fontSize: 11 }} interval={0} angle={-35} textAnchor="end" height={52} />
                  <YAxis stroke="#8aa0ad" tickFormatter={(value) => `${Math.round(value / 1000)}k`} />
                  <Tooltip content={<Tip />} />
                  <Area type="monotone" dataKey="revenue" stroke="#e8b86d" fill="#e8b86d" fillOpacity={0.25} activeDot={{ r: 5 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="panel">
            <h2>{picked.month}</h2>
            <p className="quiet">{picked.lines.toLocaleString("en-GB")} lines · {picked.invoices.toLocaleString("en-GB")} invoices</p>
            <p>Revenue {gbp(picked.revenue)}, {((picked.revenue / mis.revenue) * 100).toFixed(1)}% of the file.</p>
            <p>Average invoice this month is {gbp(picked.revenue / picked.invoices)}.</p>
            <p className="quiet">Peak month on the file is {mis.peakMonth} at {gbp(mis.peakRevenue)}.</p>
          </section>
        </div>
      )}

      {(tab === "Overview" || tab === "Countries") && (
        <section className="panel" style={{ marginTop: 14 }}>
          <h2>Revenue by country</h2>
          <div className="tools">
            <button type="button" className={hideUk ? "on" : ""} onClick={() => setHideUk((value) => !value)}>{hideUk ? "UK hidden" : "UK shown"}</button>
            <input value={query} placeholder="Search country" onChange={(event) => setQuery(event.target.value)} />
            <button type="button" onClick={() => setSort(sort === "revenue" ? "lines" : "revenue")}>Sort by {sort}</button>
          </div>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={countries.slice(0, 10)} layout="vertical" margin={{ left: 24 }}>
                <CartesianGrid stroke="#234255" horizontal={false} />
                <XAxis type="number" stroke="#8aa0ad" tickFormatter={(value) => `${Math.round(value / 1000)}k`} />
                <YAxis type="category" dataKey="country" stroke="#8aa0ad" width={118} tick={{ fontSize: 12 }} />
                <Tooltip content={<Tip />} />
                <Bar dataKey="revenue" fill="#3ecfb2" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <table>
            <thead><tr><th>Country</th><th>Lines</th><th>Revenue</th><th>Share</th></tr></thead>
            <tbody>
              {countries.slice(0, 15).map((row) => (
                <tr key={row.country}>
                  <td>{row.country}</td>
                  <td>{row.lines.toLocaleString("en-GB")}</td>
                  <td>{gbp(row.revenue)}</td>
                  <td>{((row.revenue / mis.revenue) * 100).toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === "Exceptions" && (
        <section className="panel" style={{ marginTop: 14 }}>
          <h2>What stayed out of the sales total</h2>
          <table>
            <thead><tr><th>Check</th><th>Rows</th><th>Value</th></tr></thead>
            <tbody>
              <tr><td>Raw rows</td><td>{mis.rawRows.toLocaleString("en-GB")}</td><td></td></tr>
              <tr><td>Exact duplicate rows removed</td><td>{mis.duplicateRows.toLocaleString("en-GB")}</td><td></td></tr>
              <tr><td>Cancellation rows kept out of sales</td><td>{mis.cancelRows.toLocaleString("en-GB")}</td><td>{gbp(mis.cancelValue)}</td></tr>
              <tr><td>Postage, fee, and manual codes kept out</td><td>{mis.nonProductRows.toLocaleString("en-GB")}</td><td></td></tr>
              <tr><td>Sales lines with no customer id, still in revenue</td><td>{mis.missingCustomerRows.toLocaleString("en-GB")}</td><td>{gbp(mis.missingCustomerValue)}</td></tr>
            </tbody>
          </table>
        </section>
      )}

      {tab === "Definitions" && (
        <section className="panel" style={{ marginTop: 14 }}>
          <h2>How the workbook counts</h2>
          <p>Source: Chen, D. Online Retail. UCI Machine Learning Repository. CC BY 4.0. The lines are real.</p>
          <p>A sales line is not a cancellation, not a postage or fee code, and has quantity and unit price above zero. Line value is quantity times unit price.</p>
          <p>VLOOKUP returns the product name. HLOOKUP reads the month. SUMIFS totals a country. Author: Chitrang.</p>
        </section>
      )}
    </main>
  )
}
