import { configDefaults, defineConfig } from "vitest/config";

// 可玩性判定接入 `deterministic` 后，编译 / 发布链的单次集成测试会跑 2–3 次
// `auditPlayability`（每次数百毫秒）；默认 5s 对既有集成测试太紧。
// 这不是放宽断言，只是给确定性审计的 CPU 时间留出余量。
export default defineConfig({
  test: {
    // Prototype scripts use Node's test runner or top-level assertions.
    exclude: [...configDefaults.exclude, "prototypes/{homestead,kingdom-defense}/tests/**/*.test.mjs"],
    setupFiles: ["./scripts/tests/vitest-setup.ts"],
    testTimeout: 20000,
    hookTimeout: 20000,
  },
});
