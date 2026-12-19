# Online retail sales MIS

Author: **Chitrang**

A sales pack built from the UCI Online Retail dataset: real invoice lines from a UK gift retailer, 1 December 2010 to 9 December 2011.

Chen, D. (2015). Online Retail. UCI Machine Learning Repository. https://doi.org/10.24432/C5BW33. Licence: CC BY 4.0.

## Cleaning

- Exact duplicate rows are removed.
- Cancellation invoices stay out of sales.
- Postage, fee, discount, sample, and manual codes stay out of product sales.
- Lines with quantity or unit price at or below zero stay out.
- A missing customer id stays in revenue and is counted on the Exceptions sheet.

December 2011 stops on 9 December, so that month is not a full month.

## Excel

- **Register** is the cleaned sales lines. VLOOKUP returns the product name. Line value is quantity times unit price.
- **MonthCard** is read with HLOOKUP.
- **Dashboard** uses SUMIFS for the country totals.

`sql/sales.sql` is the same cut. The live page reads `public/mis.json` and `public/detail.json`. Product, weekday, and country-month figures are summed from `data/sales_lines.csv`.
