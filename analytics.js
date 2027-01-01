"use strict";

const clicks = require("./model/clicks");
const links = require("./model/links");

// Triggered by SQS. Failed messages are reported back so SQS retries only those.
module.exports.handler = async ({ Records }) => {
  const results = await Promise.allSettled(
    Records.map(async (record) => {
      const click = JSON.parse(record.body);
      await Promise.all([clicks.record(click), links.incrementClicks(click.code)]);
    })
  );

  const batchItemFailures = [];
  results.forEach((result, i) => {
    if (result.status === "rejected") {
      console.error(`Failed to process record ${i}:`, result.reason);
      batchItemFailures.push({ itemIdentifier: Records[i].messageId });
    }
  });
  return { batchItemFailures };
};
