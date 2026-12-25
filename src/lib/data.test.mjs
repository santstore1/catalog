// npm test: порядок вещей в каталоге
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseProducts } from "./data.ts";

test("бренды по группам, аксессуары после одежды, новые первыми", () => {
  const csv = ["id,title,category", "1,Levi's Jeans,Штаны", "2,Stone Island Cap,Аксессуары", "3,C.P. Company Fleece,Худи",
    "4,Arc'teryx Jacket,Куртки", "5,Stone Island Hoodie,Худи", "6,ARNE Trousers,Штаны"].join("\n");
  const ids = parseProducts(csv, { top_brands: [["Stone Island", "C.P. Company"], ["Arc'teryx"]] }).map((p) => p.id);
  assert.deepEqual(ids, ["5", "3", "2", "4", "6", "1"]);
});
