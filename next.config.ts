import path from "node:path";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";

/** Load `.env*` from repo root (`ElevenLabs/`) when the app lives in `sdr-roleplay/`. */
loadEnvConfig(path.join(__dirname, ".."));

const nextConfig: NextConfig = {};

export default nextConfig;
