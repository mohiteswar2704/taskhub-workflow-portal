const { pipeline } = require("@huggingface/transformers");

let extractorPromise;

async function generateEmbedding(text) {
  if (typeof text !== "string" || text.trim().length === 0) {
    throw new TypeError("text must be a non-empty string");
  }

  if (!extractorPromise) {
    extractorPromise = pipeline(
      "feature-extraction",
      "Xenova/all-MiniLM-L6-v2",
    );
  }

  try {
    const extractor = await extractorPromise;
    const output = await extractor(text, {
      pooling: "mean",
      normalize: true,
    });

    return Array.from(output.data);
  } catch (error) {
    extractorPromise = undefined;
    throw error;
  }
}

module.exports = { generateEmbedding };
