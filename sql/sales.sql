-- Online retail sales MIS. Author: Chitrang.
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
