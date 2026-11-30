const test = require("node:test");
const assert = require("node:assert/strict");
const { reportSchema } = require("../src/validators/schemas");

test("accepts null status and remarks", () => {
  const result = reportSchema.safeParse({ body: {
    title: "Test report",
    bidders: [{ id: "550e8400-e29b-41d4-a716-446655440000", name: "Bidder 1", sortOrder: 0 }],
    documents: [{ id: "6ba7b810-9dad-11d1-80b4-00c04fd430c8", name: "EMD", sortOrder: 0, requirementOrders: [] }],
    evaluations: [{ bidderId: "order:0", documentId: "order:0", status: null, remarks: null }]
  } });
  assert.equal(result.success, true);
});

test("rejects an empty report title", () => {
  const result = reportSchema.safeParse({ body: {
    title: "",
    bidders: [{ name: "Bidder 1", sortOrder: 0 }],
    documents: [],
    evaluations: []
  } });
  assert.equal(result.success, false);
});

