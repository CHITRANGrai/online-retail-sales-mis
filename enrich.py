"""Extra dashboard cuts from the cleaned retail sales lines. Author: Chitrang."""

import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).parent
sales = pd.read_csv(ROOT / "data" / "sales_lines.csv", parse_dates=["InvoiceDate"])
mis = json.loads((ROOT / "public" / "mis.json").read_text(encoding="utf-8"))

revenue = round(float(sales["line"].sum()), 2)
if len(sales) != mis["salesLines"] or revenue != round(mis["revenue"], 2):
    raise SystemExit(f"Sales lines do not match mis.json: {len(sales)} {revenue}")

products = (
    sales.groupby(["StockCode", "Description"], as_index=False)
    .agg(lines=("line", "size"), quantity=("Quantity", "sum"), revenue=("line", "sum"))
    .sort_values("revenue", ascending=False)
)
weekdays = (
    sales.assign(weekday=sales["InvoiceDate"].dt.day_name())
    .groupby("weekday", as_index=False)
    .agg(lines=("line", "size"), revenue=("line", "sum"), invoices=("InvoiceNo", "nunique"))
)
order = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
weekdays["weekday"] = pd.Categorical(weekdays["weekday"], order, ordered=True)
weekdays = weekdays.sort_values("weekday")

country_month = (
    sales.groupby(["month", "Country"], as_index=False)
    .agg(lines=("line", "size"), revenue=("line", "sum"))
    .rename(columns={"Country": "country"})
)

payload = {
    "author": "Chitrang",
    "productCount": int(sales["StockCode"].nunique()),
    "quantity": int(sales["Quantity"].sum()),
    "products": [
        {
            "stock": row.StockCode,
            "description": str(row.Description).strip(),
            "lines": int(row.lines),
            "quantity": int(row.quantity),
            "revenue": round(float(row.revenue), 2),
        }
        for row in products.head(40).itertuples(index=False)
    ],
    "weekdays": [
        {
            "weekday": str(row.weekday),
            "lines": int(row.lines),
            "revenue": round(float(row.revenue), 2),
            "invoices": int(row.invoices),
        }
        for row in weekdays.itertuples(index=False)
    ],
    "countryMonths": [
        {
            "month": row.month,
            "country": row.country,
            "lines": int(row.lines),
            "revenue": round(float(row.revenue), 2),
        }
        for row in country_month.itertuples(index=False)
    ],
}
(ROOT / "public" / "detail.json").write_text(json.dumps(payload), encoding="utf-8")
print(payload["productCount"], payload["quantity"], len(payload["countryMonths"]), payload["products"][0])
