import { describe, expect, it } from "vitest";
import type { ConfigStore, MorphixConfig } from "@morphix/config";
import { connectInfo, lanUrls } from "../apps/server/src/connect";

describe("connect here (the device's own screen)", () => {
  it("lists LAN IPv4 addresses first, then <hostname>.local, skipping loopback, link-local and IPv6", () => {
    const ifaces = {
      lo: [{ address: "127.0.0.1", family: "IPv4", internal: true }],
      wlan0: [{ address: "192.168.1.20", family: "IPv4", internal: false }, { address: "fe80::1", family: "IPv6", internal: false }],
      eth0: [{ address: "169.254.3.4", family: "IPv4", internal: false }],
    } as unknown as ReturnType<typeof import("node:os").networkInterfaces>;
    expect(lanUrls(8080, false, ifaces, "morphix")).toEqual(["http://192.168.1.20:8080", "http://morphix.local:8080"]);
    expect(lanUrls(8443, true, ifaces, "localhost")).toEqual(["https://192.168.1.20:8443"]);
  });

  it("gives a QR code, setup state and the printer name, and nothing secret", async () => {
    const config = { setupComplete: true, printers: [{ id: "a", name: "Garage P1S" }], activePrinterId: "a" } as unknown as MorphixConfig;
    const store = { load: async () => config, getSecret: async () => "SECRET-CODE" } as unknown as ConfigStore;
    const info = await connectInfo({ port: 8080, https: false, store })();
    expect(info.setupComplete).toBe(true);
    expect(info.printer).toBe("Garage P1S");
    if (info.urls.length) expect(info.qr).toMatch(/^data:image\/png;base64,/);
    expect(JSON.stringify(info)).not.toContain("SECRET-CODE");
  });
});
