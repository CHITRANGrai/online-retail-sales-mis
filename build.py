"""Online retail sales MIS from the UCI Online Retail workbook. Author: Chitrang."""

import json
from pathlib import Path

import pandas as pd
from openpyxl import Workbook
from openpyxl.chart import BarChart, Reference
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.table import Table, TableStyleInfo

ROOT = Path(__file__).parent
RAW = ROOT / "data" / "raw" / "Online Retail.xlsx"
PUBLIC = ROOT / "public"
PUBLIC.mkdir(exist_ok=True)
NAVY = "1B3A4B"
WHITE = "FFFFFF"
NON_PRODUCT = {"POST", "DOT", "M", "D", "S", "AMAZONFEE", "CRUK", "B", "BANK CHARGES", "C2"}


def header(ws, headers):
    for col, name in enumerate(headers, 1):
        cell = ws.cell(1, col, name)
        cell.font = Font(bold=True, color=WHITE, name="Calibri")
        cell.fill = PatternFill("solid", fgColor=NAVY)
        cell.alignment = Alignment(horizontal="center")
    ws.freeze_panes = "A2"


def main():
    raw = pd.read_excel(RAW)
    raw_rows = len(raw)
    duplicate_rows = int(raw.duplicated().sum())
    frame = raw.drop_duplicates().copy()
    frame["InvoiceNo"] = frame["InvoiceNo"].astype(str)
    frame["StockCode"] = frame["StockCode"].astype(str).str.upper()
    cancelled = frame["InvoiceNo"].str.startswith("C")
    cancel_rows = int(cancelled.sum())
    cancel_value = float((frame.loc[cancelled, "Quantity"] * frame.loc[cancelled, "UnitPrice"]).sum())
    non_product = frame["StockCode"].isin(NON_PRODUCT)
    non_product_rows = int((~cancelled & non_product).sum())
    sales = frame.loc[~cancelled & ~non_product & (frame["Quantity"] > 0) & (frame["UnitPrice"] > 0)].copy()
    sales["line"] = sales["Quantity"] * sales["UnitPrice"]
    sales["month"] = sales["InvoiceDate"].dt.strftime("%Y-%m")
    missing_customer_rows = int(sales["CustomerID"].isna().sum())
    missing_customer_value = float(sales.loc[sales["CustomerID"].isna(), "line"].sum())
    blank_description = int(sales["Description"].isna().sum())

    products = (
        sales.dropna(subset=["Description"])
        .groupby("StockCode", as_index=False)["Description"]
        .agg(lambda s: s.astype(str).value_counts().index[0])
    )
    revenue = float(sales["line"].sum())
    by_country = (
        sales.groupby("Country", as_index=False)
        .agg(lines=("InvoiceNo", "count"), revenue=("line", "sum"))
        .sort_values("revenue", ascending=False)
    )
    by_month = (
        sales.groupby("month", as_index=False)
        .agg(lines=("InvoiceNo", "count"), revenue=("line", "sum"), invoices=("InvoiceNo", "nunique"))
        .sort_values("month")
    )
    uk = float(by_country.loc[by_country.Country == "United Kingdom", "revenue"].sum())
    peak = by_month.loc[by_month["revenue"].idxmax()]

    sales_out = sales[["InvoiceNo", "StockCode", "Description", "Quantity", "InvoiceDate", "UnitPrice", "CustomerID", "Country", "month", "line"]].copy()
    sales_out.to_csv(ROOT / "data" / "sales_lines.csv", index=False)
    products.to_csv(ROOT / "data" / "products.csv", index=False)

    wb = Workbook()
    cover = wb.active
    cover.title = "Cover"
    cover["A1"] = "Online retail sales MIS"
    cover["A1"].font = Font(size=22, bold=True, color=NAVY, name="Calibri")
    cover["A3"] = "Author"
    cover["B3"] = "Chitrang"
    cover["A4"] = "Source"
    cover["B4"] = "Chen, D. Online Retail. UCI Machine Learning Repository. Real UK gift retailer, 1 Dec 2010 to 9 Dec 2011. CC BY 4.0."
    cover["A5"] = "Raw rows"
    cover["B5"] = raw_rows
    cover["A6"] = "Excel"
    cover["B6"] = "The Register sheet is the cleaned sales lines. VLOOKUP returns the product name. HLOOKUP reads the month card. SUMIFS totals a country or a month."
    cover["A7"] = "Kept out"
    cover["B7"] = "Exact duplicate rows, cancellation invoices, postage and fee codes, and lines with quantity or price at or below zero. Missing customer ids stay in revenue and are counted on Exceptions."
    for row in range(3, 8):
        cover.cell(row, 1).font = Font(bold=True, color=NAVY, name="Calibri")
    cover.column_dimensions["A"].width = 16
    cover.column_dimensions["B"].width = 120

    prod = wb.create_sheet("Products")
    header(prod, ["Stock code", "Description"])
    for i, row in enumerate(products.itertuples(index=False), 2):
        prod.cell(i, 1, row.StockCode)
        prod.cell(i, 2, row.Description)
    last_prod = len(products) + 1
    prod.auto_filter.ref = f"A1:B{last_prod}"
    prod.column_dimensions["A"].width = 16
    prod.column_dimensions["B"].width = 42

    reg = wb.create_sheet("Register")
    header(reg, ["Invoice", "Stock code", "Product", "Quantity", "Invoice date", "Unit price", "Customer", "Country", "Month", "Line value"])
    for i, row in enumerate(sales_out.itertuples(index=False), 2):
        reg.cell(i, 1, row.InvoiceNo)
        reg.cell(i, 2, row.StockCode)
        reg.cell(i, 3, f'=IFERROR(VLOOKUP(B{i},Products!$A$2:$B${last_prod},2,FALSE),"")')
        reg.cell(i, 4, int(row.Quantity))
        reg.cell(i, 5, row.InvoiceDate.to_pydatetime())
        reg.cell(i, 6, float(row.UnitPrice))
        reg.cell(i, 7, None if pd.isna(row.CustomerID) else int(row.CustomerID))
        reg.cell(i, 8, row.Country)
        reg.cell(i, 9, row.month)
        reg.cell(i, 10, f"=D{i}*F{i}")
        reg.cell(i, 5).number_format = "DD-MMM-YYYY"
        reg.cell(i, 6).number_format = "0.00"
        reg.cell(i, 10).number_format = "#,##0.00"
    last = len(sales_out) + 1
    reg.auto_filter.ref = f"A1:J{last}"
    reg.add_table(Table(displayName="SalesRegister", ref=f"A1:J{last}", tableStyleInfo=TableStyleInfo(name="TableStyleMedium2", showRowStripes=True)))
    for col, width in enumerate([12, 14, 36, 12, 16, 12, 12, 18, 12, 14], 1):
        reg.column_dimensions[get_column_letter(col)].width = width

    months = by_month["month"].tolist()
    card = wb.create_sheet("MonthCard")
    card["A1"] = "Month"
    card["A2"] = "Revenue"
    card["A3"] = "Lines"
    for col, month in enumerate(months, 2):
        letter = get_column_letter(col)
        card.cell(1, col, month).font = Font(bold=True, color=WHITE, name="Calibri")
        card.cell(1, col).fill = PatternFill("solid", fgColor=NAVY)
        card.cell(2, col, f"=SUMIF(Register!$I$2:$I$600000,{letter}$1,Register!$J$2:$J$600000)")
        card.cell(3, col, f"=COUNTIF(Register!$I$2:$I$600000,{letter}$1)")
        card.cell(2, col).number_format = "#,##0.00"
        card.column_dimensions[letter].width = 12
    card.column_dimensions["A"].width = 14

    dash = wb.create_sheet("Dashboard", 1)
    dash["A1"] = "Online retail sales MIS"
    dash["A1"].font = Font(size=20, bold=True, color=NAVY, name="Calibri")
    dash["A3"] = "Month to read"
    dash["B3"] = str(peak["month"])
    dash["A5"] = "Sales lines"
    dash["B5"] = "=COUNTA(Register!A2:A600000)"
    dash["A6"] = "Revenue"
    dash["B6"] = "=SUM(Register!J2:J600000)"
    dash["B6"].number_format = '"£"#,##0.00'
    dash["A7"] = "Selected month revenue"
    dash["B7"] = f"=HLOOKUP(B3,MonthCard!$B$1:${get_column_letter(1+len(months))}$3,2,FALSE)"
    dash["B7"].number_format = '"£"#,##0.00'
    dash["A9"] = "Country"
    dash["B9"] = "Revenue"
    dash["A9"].font = Font(bold=True, color=WHITE, name="Calibri")
    dash["B9"].font = Font(bold=True, color=WHITE, name="Calibri")
    dash["A9"].fill = PatternFill("solid", fgColor=NAVY)
    dash["B9"].fill = PatternFill("solid", fgColor=NAVY)
    for i, row in enumerate(by_country.head(8).itertuples(index=False), 10):
        dash.cell(i, 1, row.Country)
        dash.cell(i, 2, f'=SUMIF(Register!$H$2:$H$600000,A{i},Register!$J$2:$J$600000)')
        dash.cell(i, 2).number_format = '"£"#,##0.00'
    chart = BarChart()
    chart.type = "bar"
    chart.title = "Revenue by country"
    chart.style = 10
    chart.legend = None
    chart.add_data(Reference(dash, min_col=2, min_row=9, max_row=17), titles_from_data=True)
    chart.set_categories(Reference(dash, min_col=1, min_row=10, max_row=17))
    chart.width = 18
    chart.height = 8
    dash.add_chart(chart, "D9")
    dash["A19"] = "December 2011 stops on 9 December, so that month is not a full month."
    dash["A19"].font = Font(name="Calibri", italic=True, color="3D4A54")
    dash.column_dimensions["A"].width = 28
    dash.column_dimensions["B"].width = 18
    dash.oddHeader.left.text = "Chitrang · Online retail sales MIS"

    exc = wb.create_sheet("Exceptions")
    header(exc, ["Check", "Rows", "Value"])
    checks = [
        ("Raw rows", raw_rows, None),
        ("Exact duplicate rows removed", duplicate_rows, None),
        ("Cancellation rows kept out of sales", cancel_rows, round(cancel_value, 2)),
        ("Postage, fee, and manual codes kept out", non_product_rows, None),
        ("Sales lines with no customer id", missing_customer_rows, round(missing_customer_value, 2)),
        ("Sales lines with a blank description", blank_description, None),
    ]
    for i, (label, count, value) in enumerate(checks, 2):
        exc.cell(i, 1, label)
        exc.cell(i, 2, count)
        if value is not None:
            exc.cell(i, 3, value)
    exc.column_dimensions["A"].width = 48
    exc.column_dimensions["B"].width = 12
    exc.column_dimensions["C"].width = 16
    wb.save(PUBLIC / "Online-Retail-Sales-MIS.xlsx")

    (ROOT / "sql").mkdir(exist_ok=True)
    (ROOT / "sql" / "sales.sql").write_text(
        """-- Online retail sales MIS. Author: Chitrang.
-- Source: UCI Online Retail. Line value is quantity times unit price.
-- Sales lines exclude cancellations, postage and fee codes, and non-positive quantity or price.

SELECT country, ROUND(SUM(quantity * unit_price), 2) AS revenue
FROM sales_lines
GROUP BY country
ORDER BY revenue DESC;

SELECT month, ROUND(SUM(quantity * unit_price), 2) AS revenue
FROM sales_lines
GROUP BY month
ORDER BY month;
""",
        encoding="utf-8",
    )

    payload = {
        "author": "Chitrang",
        "source": "UCI Online Retail, Chen 2015",
        "rawRows": raw_rows,
        "duplicateRows": duplicate_rows,
        "cancelRows": cancel_rows,
        "cancelValue": round(cancel_value, 2),
        "nonProductRows": non_product_rows,
        "salesLines": int(len(sales)),
        "invoices": int(sales["InvoiceNo"].nunique()),
        "customers": int(sales["CustomerID"].nunique()),
        "revenue": round(revenue, 2),
        "ukRevenue": round(uk, 2),
        "ukShare": round(uk / revenue, 4),
        "missingCustomerRows": missing_customer_rows,
        "missingCustomerValue": round(missing_customer_value, 2),
        "blankDescription": blank_description,
        "peakMonth": str(peak["month"]),
        "peakRevenue": round(float(peak["revenue"]), 2),
        "months": [
            {"month": row.month, "lines": int(row.lines), "revenue": round(float(row.revenue), 2), "invoices": int(row.invoices)}
            for row in by_month.itertuples(index=False)
        ],
        "countries": [
            {"country": row.Country, "lines": int(row.lines), "revenue": round(float(row.revenue), 2)}
            for row in by_country.itertuples(index=False)
        ],
    }
    (PUBLIC / "mis.json").write_text(json.dumps(payload), encoding="utf-8")
    print(json.dumps({k: payload[k] for k in ["rawRows", "duplicateRows", "cancelRows", "nonProductRows", "salesLines", "invoices", "customers", "revenue", "ukRevenue", "ukShare", "missingCustomerRows", "peakMonth", "peakRevenue"]}))


if __name__ == "__main__":
    main()
