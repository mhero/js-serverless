"use strict";

const jwt = require("jsonwebtoken");

const { JSECRET } = process.env;

module.exports.handler = (event, _context, callback) => {
  try {
    const { username } = jwt.verify(event.authorizationToken, JSECRET);
    callback(null, {
      principalId: username,
      policyDocument: {
        Version: "2012-10-17",
        Statement: [{ Action: "execute-api:Invoke", Effect: "Allow", Resource: event.methodArn }],
      },
      context: { username },
    });
  } catch (e) {
    console.error("authorize error:", e.message);
    callback("Unauthorized");
  }
};
