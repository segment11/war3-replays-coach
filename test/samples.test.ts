import assert from "node:assert/strict";
import { test } from "node:test";
import { findSample, loadSamples } from "../src/samples.js";

test("样本清单可加载且能按内容指纹识别", () => {
  const samples = loadSamples();
  assert.equal(samples.length, 9, "9 局样本");
  for (const sample of samples) {
    assert.match(sample.sha1, /^[0-9a-f]{40}$/);
    assert.ok(sample.label.length > 0);
  }
  assert.equal(findSample("replays/wan_vs_trunks.w3g")?.label, "负 vs Undead WaN");
  assert.equal(findSample("replays/ne-win_vs-orc_moonbg_concealedhill.w3g")?.label, "胜 vs Orc NightSix");
  assert.equal(findSample("replays/ced_vs_lyn.w3g"), undefined, "非样本对局不应命中");
});
