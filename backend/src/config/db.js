const mongoose = require("mongoose");

async function connectDatabase() {
  const { MONGO_URI } = process.env;

  if (!MONGO_URI) {
    throw new Error("MONGO_URI must be set before connecting to the database");
  }

  await mongoose.connect(MONGO_URI);
}

module.exports = connectDatabase;
