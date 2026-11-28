// ./install.sh (quick mode): join Wi-Fi only when offline; detect a screen; PrusaSlicer with a
// system install. install.sh is sourced with MORPHIX_INSTALL_SOURCE_ONLY=1 and stubs.
import { describe, expect, it } from "vitest";
import { INSTALL_SH, bash, fakeBin, tempDir } from "./install-helpers";

function run(snippet: string, env: Record<string, string> = {}) {
  return bash(["-c", `set -uo pipefail; MORPHIX_INSTALL_SOURCE_ONLY=1 source "${INSTALL_SH}"; ${snippet}`], { PATH: "/usr/bin:/bin", HOME: tempDir("net"), ...env });
}

describe("quick install", () => {
  it("online: no Wi-Fi questions; a screen turns on the connect page; a system install adds PrusaSlicer", () => {
    const r = run(`parse_args --interactive; online() { return 0; }; has_screen() { return 0; }; command() { [[ "$2" == prusa-slicer ]] && return 1; builtin command "$@"; }; quick_setup; echo "KIOSK=$KIOSK PRUSA=$WITH_PRUSA"`);
    expect(r.out).toMatch(/Network: connected/);
    expect(r.out).toMatch(/KIOSK=1 PRUSA=1/);
    expect(r.out).not.toMatch(/Wi-Fi/);
  });

  it("a user install doesn't add PrusaSlicer (needs sudo); no screen leaves the kiosk off", () => {
    const r = run(`parse_args --interactive --user; online() { return 0; }; has_screen() { return 1; }; quick_setup; echo "KIOSK=$KIOSK PRUSA=$WITH_PRUSA"`);
    expect(r.out).toMatch(/KIOSK=0 PRUSA=0/);
  });

  it("offline without NetworkManager: stops with what to do", () => {
    const r = run(`parse_args --interactive; online() { return 1; }; command() { [[ "$2" == nmcli ]] && return 1; builtin command "$@"; }; ensure_network`);
    expect(r.status).not.toBe(0);
    expect(r.out).toMatch(/NetworkManager \(nmcli\)/);
    expect(r.out).toMatch(/run \.\/install\.sh again/);
  });

  it("offline with nmcli but no terminal: never hangs, says to connect first", () => {
    const bin = tempDir("nmcli");
    fakeBin(bin, "nmcli", "exit 0");
    const r = run(`parse_args --interactive; online() { return 1; }; have_tty() { return 1; }; ensure_network`, { PATH: `${bin}:/usr/bin:/bin` });
    expect(r.status).not.toBe(0);
    expect(r.out).toMatch(/no terminal to ask for Wi-Fi/);
  });

  it("the Wi-Fi password is left to nmcli (--ask), never read or passed by the script", () => {
    const s = require("node:fs").readFileSync(INSTALL_SH, "utf8") as string;
    expect(s).toMatch(/nmcli --ask dev wifi connect "\$ssid"/);
    expect(s).not.toMatch(/read -rs/);
    expect(s).not.toMatch(/password "\$pass"/);
  });
});
