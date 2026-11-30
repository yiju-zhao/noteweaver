import { test } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadInstance, snapshot } from "../src/bank/node";
import { execute } from "../src/bank/operations";

test("a Claim has no status field; superseded and conflicting are not written", (t) => {
  const tmp = mkdtempSync(join(tmpdir(), "noteweaver-claims-"));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const vault = join(tmp, "example-vault");
  cpSync(join(process.env.NOTEWEAVER_ROOT!, "example-vault"), vault, { recursive: true });
  appendFileSync(join(vault, "bank/entities/models/alpha-model.md"),
    "\n## 断言\n\n```yaml\n- id: alpha-model--tpf\n  attribute: tpf\n  value: 8\n  unit: token/forward\n" +
    "  basis: direct\n  status: superseded\n```\n");
  const findings = execute(snapshot(loadInstance(tmp)), { operation: "check" }).data.findings;
  const status = findings.filter((f: any) => /status/.test(f.message));
  assert.deepEqual(status.map((f: any) => [f.code, f.severity]), [["claim-field", "error"]]);
});

test("lifting the final English claim preserves earlier fenced heading examples", (t) => {
  const tmp = mkdtempSync(join(tmpdir(), "noteweaver-lift-"));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const vault = join(tmp, "example-vault");
  cpSync(join(process.env.NOTEWEAVER_ROOT!, "example-vault"), vault, { recursive: true });
  const model = join(vault, "bank/entities/models/alpha-model.md");
  const example = "\n```md\n## Claims\n```\n\nNarrative before the real block.\n";
  appendFileSync(model, example + "\n## Claims\n\n```yaml\n- id: alpha-model--params-total\n" +
    "  attribute: params-total\n  value: 8.00B\n  basis: direct\n```\n\nNarrative after the real block.\n");
  const result = execute(snapshot(loadInstance(tmp)), { operation: "lift" });
  assert.equal(result.code, 0);
  assert.equal(result.changes.length, 1);
  const { after } = result.changes[0];
  assert.ok(after.includes(example));
  assert.ok(after.endsWith("Narrative after the real block.\n"));
  assert.equal(after.split("## Claims").length, 2);
});
