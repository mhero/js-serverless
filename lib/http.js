"use strict";

const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
  body: JSON.stringify(body),
});

const error = (statusCode, message) => json(statusCode, { error: message });

// Wraps a handler so unexpected errors are logged and returned as JSON.
// `conflict` is the response for a failed DynamoDB condition check.
const handle = (failure, fn, conflict) => async (event) => {
  try {
    return await fn(event);
  } catch (e) {
    if (conflict && e.name === "ConditionalCheckFailedException") return error(...conflict);
    console.error(`${failure}:`, e);
    return error(500, failure);
  }
};

module.exports = { json, error, handle };
