import { useEffect, useMemo, useState } from "react"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

type Month = { month: string; lines: number; revenue: number; invoices: number }
type Country = { country: string; lines: number; revenue: number }
type Product = { stock: string; description: string; lines: number; quantity: number; revenue: number }
type Weekday = { weekday: string; lines: number; revenue: number; invoices: number }
type CountryMonth = { month: string; country: string; lines: number; revenue: number }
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
type Detail = { productCount: number; quantity: number; products: Product[]; weekdays: Weekday[]; countryMonths: CountryMonth[] }

const gbp = (value: number) => value.toLocaleString("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 })
const TABS = ["Overview", "Months", "Countries", "Products", "Exceptions", "Definitions"] as const
const METRICS = ["revenue", "lines", "invoices"] as const

function download(name: string, rows: string[][]) {
  const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n")
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }))
  const link = document.createElement("a")
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

export default function App() {
  const [mis, setMis] = useState<Mis | null>(null)
  const [detail, setDetail] = useState<Detail | null>(null)
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview")
  const [month, setMonth] = useState("")
  const [country, setCountry] = useState("Netherlands")
  const [hideUk, setHideUk] = useState(true)
  const [query, setQuery] = useState("")
  const [productQuery, setProductQuery] = useState("")
  const [sort, setSort] = useState<"revenue" | "lines" | "perLine">("revenue")
  const [desc, setDesc] = useState(true)
  const [showAll, setShowAll] = useState(false)
  const [metric, setMetric] = useState<(typeof METRICS)[number]>("revenue")
  const [cumulative, setCumulative] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    Promise.all([fetch("/mis.json").then((r) => r.json()), fetch("/detail.json").then((r) => r.json())]).then(([data, extra]: [Mis, Detail]) => {
      setMis(data)
      setDetail(extra)
      setMonth(data.peakMonth)
    })
  }, [])

  const countries = useMemo(() => {
    if (!mis) return []
    const rows = mis.countries
      .filter((row) => (hideUk ? row.country !== "United Kingdom" : true))
      .filter((row) => row.country.toLowerCase().includes(query.toLowerCase()))
      .map((row) => ({ ...row, perLine: row.revenue / row.lines }))
    rows.sort((a, b) => (desc ? b[sort] - a[sort] : a[sort] - b[sort]))
    return rows
  }, [mis, hideUk, query, sort, desc])

  const products = useMemo(() => {
    if (!detail) return []
    return detail.products.filter((row) => `${row.stock} ${row.description}`.toLowerCase().includes(productQuery.toLowerCase()))
  }, [detail, productQuery])

  if (!mis || !detail) return <main className="app">Loading the sales file...</main>

  const picked = mis.months.find((row) => row.month === month) ?? mis.months[0]
  const index = mis.months.findIndex((row) => row.month === picked.month)
  const previous = index > 0 ? mis.months[index - 1] : null
  const change = previous ? (picked.revenue / previous.revenue - 1) * 100 : 0
  const avgMonth = mis.revenue / mis.months.length
  const best = [...mis.months].sort((a, b) => b.revenue - a.revenue)[0]
  const worstFull = [...mis.months].filter((row) => row.month !== "2011-12").sort((a, b) => a.revenue - b.revenue)[0]
  const selectedCountry = mis.countries.find((row) => row.country === country) ?? mis.countries[0]
  const countryRank = [...mis.countries].sort((a, b) => b.revenue - a.revenue).findIndex((row) => row.country === selectedCountry.country) + 1
  const monthCountry = detail.countryMonths.filter((row) => row.month === picked.month).sort((a, b) => b.revenue - a.revenue)
  const trend = mis.months.map((row, i) => ({
    ...row,
    value: cumulative ? mis.months.slice(0, i + 1).reduce((sum, item) => sum + item[metric], 0) : row[metric],
  }))
  const visibleCountries = showAll ? countries : countries.slice(0, 15)

  const copyMonth = async () => {
    const text = `${picked.month}: ${gbp(picked.revenue)}, ${picked.lines} lines, ${picked.invoices} invoices`
    await navigator.clipboard.writeText(text)
    setCopied(true)
  }

  return (
    <main className="app">
      <div className="top">
        <div>
          <p className="eyebrow">UCI Online Retail · Dec 2010 to Dec 2011 · Chitrang</p>
          <h1>Online retail sales MIS</h1>
          <p className="lede">{mis.rawRows.toLocaleString("en-GB")} real invoice lines. Switch the chart metric, pin a month or a country, and export the table you are looking at.</p>
        </div>
        <div className="actions">
          <a className="excel" href="/Online-Retail-Sales-MIS.xlsx"><strong>Download Excel</strong><span>VLOOKUP, HLOOKUP, SUMIFS</span></a>
          <button className="ghost" type="button" onClick={() => window.print()}>Print this view</button>
        </div>
      </div>
      <nav>
        {TABS.map((name) => <button key={name} className={name === tab ? "on" : ""} type="button" onClick={() => setTab(name)}>{name}</button>)}
      </nav>
      <section className="kpis">
        <article className="card"><span>Sales lines</span><strong>{mis.salesLines.toLocaleString("en-GB")}</strong><em>{mis.invoices.toLocaleString("en-GB")} invoices</em></article>
        <article className="card"><span>Revenue</span><strong>{gbp(mis.revenue)}</strong><em>{gbp(mis.revenue / mis.invoices)} average invoice</em></article>
        <article className="card"><span>United Kingdom</span><strong>{(mis.ukShare * 100).toFixed(1)}%</strong><em>{gbp(mis.ukRevenue)}</em></article>
        <article className="card"><span>{picked.month}</span><strong>{gbp(picked.revenue)}</strong><em>{previous ? `${change > 0 ? "+" : ""}${change.toFixed(1)}% vs ${previous.month}` : "First month"}</em></article>
        <article className="card"><span>Products sold</span><strong>{detail.productCount.toLocaleString("en-GB")}</strong><em>{detail.quantity.toLocaleString("en-GB")} units</em></article>
        <article className="card"><span>Named customers</span><strong>{mis.customers.toLocaleString("en-GB")}</strong><em>{mis.missingCustomerRows.toLocaleString("en-GB")} lines have no customer id</em></article>
      </section>
      <section className="insights">
        <article><b>Peak month</b>{best.month} at {gbp(best.revenue)}, {((best.revenue / mis.revenue) * 100).toFixed(1)}% of revenue.</article>
        <article><b>Weakest full month</b>{worstFull.month} at {gbp(worstFull.revenue)}. December 2011 is left out because the file stops on 9 December.</article>
        <article><b>Outside the UK</b>{gbp(mis.revenue - mis.ukRevenue)} from {mis.countries.length - 1} other markets.</article>
      </section>

      {(tab === "Overview" || tab === "Months") && (
        <div className="grid">
          <section className="panel">
            <h2>Monthly trend</h2>
            <div className="tools">
              {METRICS.map((name) => <button key={name} type="button" className={metric === name ? "on" : ""} onClick={() => setMetric(name)}>{name}</button>)}
              <button type="button" className={cumulative ? "on" : ""} onClick={() => setCumulative((value) => !value)}>{cumulative ? "Cumulative" : "Each month"}</button>
            </div>
            <div className="months">
              {mis.months.map((row) => <button key={row.month} type="button" className={row.month === picked.month ? "on" : ""} onClick={() => setMonth(row.month)}>{row.month}</button>)}
            </div>
            <div className="chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} onClick={(state) => state?.activeLabel && setMonth(String(state.activeLabel))}>
                  <CartesianGrid stroke="#234255" vertical={false} />
                  <XAxis dataKey="month" stroke="#8aa0ad" tick={{ fontSize: 11 }} interval={0} angle={-35} textAnchor="end" height={52} />
                  <YAxis stroke="#8aa0ad" />
                  <Tooltip formatter={(value) => metric === "revenue" ? gbp(Number(value)) : Number(value).toLocaleString("en-GB")} />
                  <Area type="monotone" dataKey="value" stroke="#e8b86d" fill="#e8b86d" fillOpacity={0.25} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="panel">
            <h2>{picked.month}</h2>
            <p className="quiet">{picked.lines.toLocaleString("en-GB")} lines · {picked.invoices.toLocaleString("en-GB")} invoices</p>
            <div className="stats">
              <div><span>Share of revenue</span>{((picked.revenue / mis.revenue) * 100).toFixed(1)}%</div>
              <div><span>Vs average month</span>{((picked.revenue / avgMonth - 1) * 100).toFixed(1)}%</div>
              <div><span>Average invoice</span>{gbp(picked.revenue / picked.invoices)}</div>
              <div><span>Revenue per line</span>{gbp(picked.revenue / picked.lines)}</div>
            </div>
            <p className="quiet" style={{ marginTop: 12 }}>Top market this month: {monthCountry[0]?.country} at {gbp(monthCountry[0]?.revenue ?? 0)}.</p>
            <button className="ghost" type="button" onClick={copyMonth}>{copied ? "Copied" : "Copy month summary"}</button>
          </section>
        </div>
      )}

      {(tab === "Overview" || tab === "Months") && (
        <section className="panel">
          <h2>Revenue by weekday</h2>
          <p className="quiet">Invoice date on the cleaned sales lines. Saturday is thin on this file.</p>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={detail.weekdays}>
                <CartesianGrid stroke="#234255" vertical={false} />
                <XAxis dataKey="weekday" stroke="#8aa0ad" />
                <YAxis stroke="#8aa0ad" tickFormatter={(value) => `${Math.round(value / 1000)}k`} />
                <Tooltip formatter={(value) => gbp(Number(value))} />
                <Bar dataKey="revenue" fill="#3ecfb2" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {(tab === "Overview" || tab === "Countries") && (
        <div className="grid">
          <section className="panel">
            <h2>Revenue by country</h2>
            <div className="tools">
              <button type="button" className={hideUk ? "on" : ""} onClick={() => setHideUk((value) => !value)}>{hideUk ? "UK hidden" : "UK shown"}</button>
              <input value={query} placeholder="Search country" onChange={(event) => setQuery(event.target.value)} />
              <button type="button" onClick={() => setDesc((value) => !value)}>{desc ? "High to low" : "Low to high"}</button>
              <button type="button" onClick={() => setShowAll((value) => !value)}>{showAll ? "Top 15" : "Show all"}</button>
              <button type="button" onClick={() => { setQuery(""); setHideUk(true); setSort("revenue"); setDesc(true); setShowAll(false) }}>Reset</button>
              <button type="button" onClick={() => download("retail-countries.csv", [["country", "lines", "revenue"], ...countries.map((row) => [row.country, String(row.lines), String(row.revenue)])])}>Export CSV</button>
            </div>
            <div className="chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={countries.slice(0, 10)} layout="vertical" margin={{ left: 8 }} onClick={(state) => state?.activeLabel && setCountry(String(state.activeLabel))}>
                  <CartesianGrid stroke="#234255" horizontal={false} />
                  <XAxis type="number" stroke="#8aa0ad" tickFormatter={(value) => `${Math.round(Number(value) / 1000)}k`} />
                  <YAxis type="category" dataKey="country" stroke="#8aa0ad" width={118} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value) => gbp(Number(value))} />
                  <Bar dataKey="revenue" fill="#3ecfb2" radius={[0, 8, 8, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {countries.length === 0 && <p className="quiet">No country matches that search.</p>}
            <table>
              <thead>
                <tr>
                  <th>Country</th>
                  <th><button type="button" onClick={() => setSort("lines")}>Lines</button></th>
                  <th><button type="button" onClick={() => setSort("revenue")}>Revenue</button></th>
                  <th><button type="button" onClick={() => setSort("perLine")}>Per line</button></th>
                  <th>Share</th>
                </tr>
              </thead>
              <tbody>
                {visibleCountries.map((row) => (
                  <tr key={row.country} className={row.country === selectedCountry.country ? "on" : ""} onClick={() => setCountry(row.country)}>
                    <td>{row.country}</td>
                    <td>{row.lines.toLocaleString("en-GB")}</td>
                    <td>{gbp(row.revenue)}</td>
                    <td>{gbp(row.perLine)}</td>
                    <td>{((row.revenue / mis.revenue) * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="panel">
            <h2>{selectedCountry.country}</h2>
            <p className="quiet">Rank {countryRank} of {mis.countries.length} by revenue.</p>
            <div className="stats">
              <div><span>Revenue</span>{gbp(selectedCountry.revenue)}</div>
              <div><span>Lines</span>{selectedCountry.lines.toLocaleString("en-GB")}</div>
              <div><span>Share</span>{((selectedCountry.revenue / mis.revenue) * 100).toFixed(1)}%</div>
              <div><span>Per line</span>{gbp(selectedCountry.revenue / selectedCountry.lines)}</div>
            </div>
            <div className="chart" style={{ marginTop: 12 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={detail.countryMonths.filter((row) => row.country === selectedCountry.country)}>
                  <CartesianGrid stroke="#234255" vertical={false} />
                  <XAxis dataKey="month" stroke="#8aa0ad" tick={{ fontSize: 10 }} />
                  <YAxis stroke="#8aa0ad" />
                  <Tooltip formatter={(value) => gbp(Number(value))} />
                  <Line type="monotone" dataKey="revenue" stroke="#e8b86d" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}

      {(tab === "Overview" || tab === "Products") && (
        <section className="panel">
          <h2>Top products by revenue</h2>
          <p className="quiet">The 40 highest-revenue stock codes on the cleaned sales lines. Search filters this list.</p>
          <div className="tools">
            <input value={productQuery} placeholder="Search stock code or product" onChange={(event) => setProductQuery(event.target.value)} />
            <button type="button" onClick={() => download("retail-products.csv", [["stock", "description", "quantity", "revenue"], ...products.map((row) => [row.stock, row.description, String(row.quantity), String(row.revenue)])])}>Export CSV</button>
          </div>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={products.slice(0, 8)} layout="vertical" margin={{ left: 8 }}>
                <CartesianGrid stroke="#234255" horizontal={false} />
                <XAxis type="number" stroke="#8aa0ad" />
                <YAxis type="category" dataKey="stock" stroke="#8aa0ad" width={70} />
                <Tooltip formatter={(value) => gbp(Number(value))} />
                <Bar dataKey="revenue" fill="#e8b86d" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <table>
            <thead><tr><th>Stock</th><th>Product</th><th>Quantity</th><th>Lines</th><th>Revenue</th></tr></thead>
            <tbody>
              {products.slice(0, 15).map((row) => (
                <tr key={row.stock}><td>{row.stock}</td><td>{row.description}</td><td>{row.quantity.toLocaleString("en-GB")}</td><td>{row.lines.toLocaleString("en-GB")}</td><td>{gbp(row.revenue)}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === "Exceptions" && (
        <section className="panel">
          <h2>What stayed out of the sales total</h2>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={[
                { name: "Duplicates", rows: mis.duplicateRows },
                { name: "Cancellations", rows: mis.cancelRows },
                { name: "Postage and fees", rows: mis.nonProductRows },
                { name: "No customer id", rows: mis.missingCustomerRows },
              ]}>
                <CartesianGrid stroke="#234255" vertical={false} />
                <XAxis dataKey="name" stroke="#8aa0ad" />
                <YAxis stroke="#8aa0ad" />
                <Tooltip />
                <Bar dataKey="rows" fill="#f07167" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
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
        <section className="panel">
          <h2>How the workbook counts</h2>
          <p>Source: Chen, D. Online Retail. UCI Machine Learning Repository. CC BY 4.0. The lines are real.</p>
          <p>A sales line is not a cancellation, not a postage or fee code, and has quantity and unit price above zero. Line value is quantity times unit price.</p>
          <p>Product, weekday, and country-month figures are summed from those same cleaned sales lines. VLOOKUP returns the product name. HLOOKUP reads the month. SUMIFS totals a country. Author: Chitrang.</p>
        </section>
      )}
      <footer>UCI Online Retail, Chen 2015, CC BY 4.0. Dashboard by Chitrang. December 2011 stops on 9 December.</footer>
    </main>
  )
}
