import { readFile, rename, writeFile } from "node:fs/promises";
import { parseCsv } from "../csv.js";

const { GA_PROPERTY_ID: property, GA_ACCESS_TOKEN: token } = process.env;
if (!/^\d+$/.test(property || "") || !token) {
  throw new Error("GA_PROPERTY_ID と GA_ACCESS_TOKEN を設定してください。");
}

function stringFilter(fieldName, value, matchType = "EXACT") {
  return { filter: { fieldName, stringFilter: { matchType, value } } };
}

function report(dimension, metric, filter) {
  return {
    dateRanges: [{ startDate: "2020-10-14", endDate: "today" }],
    dimensions: [{ name: dimension }],
    metrics: [{ name: metric }],
    dimensionFilter: {
      andGroup: {
        expressions: [stringFilter("hostName", "towapc.com"), filter],
      },
    },
    limit: 250000,
  };
}

const response = await fetch(
  `https://analyticsdata.googleapis.com/v1beta/properties/${property}:batchRunReports`,
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      requests: [
        report(
          "pagePath",
          "screenPageViews",
          stringFilter("pagePath", "^/(en/)?news/[^/]+/?$", "FULL_REGEXP"),
        ),
        report(
          "itemId",
          "itemsViewed",
          stringFilter("itemId", "^[a-z0-9-]+$", "FULL_REGEXP"),
        ),
      ],
    }),
    signal: AbortSignal.timeout(20000),
  },
);
if (!response.ok) {
  throw new Error(
    `GA4から閲覧数を取得できませんでした（HTTP ${response.status}）。`,
  );
}
const { reports } = await response.json();
if (!Array.isArray(reports) || reports.length !== 2) {
  throw new Error("GA4の集計結果を確認できませんでした。");
}

async function toCounts(reportResult, file, toId) {
  const { rows = [], rowCount = 0 } = reportResult;
  if (rows.length < rowCount)
    throw new Error("GA4の集計に未取得の行があります。");
  const csv = await readFile(
    new URL(`../data/${file}`, import.meta.url),
    "utf8",
  );
  const counts = new Map(parseCsv(csv).rows.map(({ id }) => [id, 0]));
  for (const row of rows) {
    const id = toId(row.dimensionValues[0].value);
    const count = Number(row.metricValues[0].value);
    if (counts.has(id) && Number.isSafeInteger(count) && count >= 0) {
      counts.set(id, counts.get(id) + count);
    }
  }
  return Object.fromEntries(counts);
}

const snapshot = {
  news: await toCounts(reports[0], "news.csv", (path) =>
    path.split("/").filter(Boolean).at(-1),
  ),
  product: await toCounts(reports[1], "products.csv", (id) => id),
};
const target = new URL("../data/catalog-views.json", import.meta.url);
const temporary = new URL("../data/catalog-views.json.tmp", import.meta.url);
await writeFile(temporary, JSON.stringify(snapshot, null, 2) + "\n", "utf8");
await rename(temporary, target);
