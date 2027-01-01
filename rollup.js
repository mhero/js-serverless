"use strict";

const { ScanCommand, PutCommand } = require("@aws-sdk/lib-dynamodb");
const { docClient, TABLES } = require("./db");

// Triggered daily by EventBridge: scans all links and writes a summary
module.exports.handler = async () => {
  const { Items: allLinks } = await docClient.send(new ScanCommand({ TableName: TABLES.links }));

  const createdAt = new Date().toISOString();
  const summary = {
    date: createdAt.split("T")[0],
    totalLinks: allLinks.length,
    totalClicks: allLinks.reduce((sum, link) => sum + (link.clicks || 0), 0),
    topLinks: [...allLinks]
      .sort((a, b) => (b.clicks || 0) - (a.clicks || 0))
      .slice(0, 10)
      .map(({ code, url, clicks }) => ({ code, url, clicks })),
    createdAt,
  };

  await docClient.send(new PutCommand({ TableName: TABLES.rollups, Item: summary }));
  console.log(`Rollup ${summary.date}: ${summary.totalLinks} links, ${summary.totalClicks} clicks`);
  return summary;
};
