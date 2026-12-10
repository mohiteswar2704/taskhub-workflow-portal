const mongoose = require("mongoose");

async function connectDatabase() {
  const { MONGODB_URI } = process.env;

  if (!MONGODB_URI) {
    throw new Error("MONGODB_URI must be set before starting the server");
  }

  await mongoose.connect(MONGODB_URI);
}

module.exports = connectDatabase;
