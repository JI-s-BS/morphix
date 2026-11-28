// ./install.sh from a clone: --interactive asks questions; without a terminal (or with --yes,
// or --dry-run) it never blocks and uses the defaults.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { OS, ROOT, installSandbox } from "./install-helpers";

describe("clone-and-run installer", () => {
  it("./install.sh runs the installer with --interactive and the clone's origin as the repo", () => {
    const w = readFileSync(join(ROOT, "install.sh"), "utf8");
    expect(w).toMatch(/args=\(--interactive\)/);
    expect(w).toMatch(/remote get-url origin/);
    expect(w).toMatch(/git@.*https:/s); // SSH clone URLs become HTTPS for the service account
  });

  it("--interactive never waits for an answer on a dry run, and keeps the chosen options", () => {
    const r = installSandbox({ os: OS.debian }).run("--interactive", "--dry-run", "--user", "--with-prusaslicer");
    expect(r.status).toBe(0);
    expect(r.out).not.toMatch(/A few questions/);
    expect(r.out).toMatch(/prusa-slicer/);
  });

  it("asks about the printer, the screen and updates, and points keys to the setup page", () => {
    const s = readFileSync(join(ROOT, "scripts/install/install.sh"), "utf8");
    for (const q of [/connect here/, /PrusaSlicer/, /automatic nightly updates/, /Choose your printer/, /system service/]) expect(s).toMatch(q);
    expect(s).toMatch(/API keys .* are entered later on the setup/s);
    expect(s).toMatch(/add-printer <\/dev\/tty/);
  });

  it("the kiosk opens the connect page (with a Firefox fallback)", () => {
    const k = readFileSync(join(ROOT, "scripts/install/morphix-kiosk"), "utf8");
    expect(k).toMatch(/\?kiosk=1/);
    expect(k).toMatch(/firefox --kiosk/);
  });
});
