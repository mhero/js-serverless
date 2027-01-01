"use strict";

const { PutCommand } = require("@aws-sdk/lib-dynamodb");
const { docClient, TABLES } = require("../db");

const record = async ({ code, ip, userAgent, referer }) => {
  const Item = {
    code,
    timestamp: new Date().toISOString(),
    ip: ip || "unknown",
    userAgent: userAgent || "unknown",
    referer: referer || "direct",
  };
  await docClient.send(new PutCommand({ TableName: TABLES.clicks, Item }));
  return Item;
};

module.exports = { record };
