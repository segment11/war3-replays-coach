import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sha1File } from "./db.js";

export interface SampleEntry {
  sha1: string;
  file: string;
  label: string;
}

interface SampleManifest {
  note?: string;
  samples: SampleEntry[];
}

const DEFAULT_FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../reference/samples.json");

export function loadSamples(file = process.env.COACH_SAMPLES_FILE ?? DEFAULT_FILE): SampleEntry[] {
  try {
    const raw = JSON.parse(readFileSync(file, "utf8")) as SampleManifest;
    return Array.isArray(raw.samples) ? raw.samples : [];
  } catch {
    return [];
  }
}

/** 被复盘的录像是否就是知识库样本之一（按内容 sha1 判断，改名也能认出来） */
export function findSample(replayFile: string): SampleEntry | undefined {
  const sha1 = sha1File(replayFile);
  return loadSamples().find((sample) => sample.sha1 === sha1);
}
