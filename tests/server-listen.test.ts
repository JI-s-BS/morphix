import { createServer } from "node:http";
import { connect, type AddressInfo } from "node:net";
import { describe, expect, it } from "vitest";
import { listenAll } from "../apps/server/src/server";

const reach = (host: string, port: number) =>
  new Promise<boolean>((ok) => {
    const s = connect({ host, port }, () => (s.end(), ok(true)));
    s.on("error", () => ok(false));
  });

describe("listening on all addresses", () => {
  it("0.0.0.0 answers on IPv4 and, where the system has IPv6, on ::1 (localhost on Debian 13)", async () => {
    const server = createServer((_q, r) => r.end("ok"));
    const host = await listenAll(server, 0, "0.0.0.0");
    const { port } = server.address() as AddressInfo;
    try {
      expect(await reach("127.0.0.1", port)).toBe(true);
      if (host === "::") expect(await reach("::1", port)).toBe(true);
      else expect(host).toBe("0.0.0.0"); // no IPv6 here: IPv4 only
    } finally {
      server.close();
    }
  });

  it("a specific address is used as given", async () => {
    const server = createServer((_q, r) => r.end("ok"));
    expect(await listenAll(server, 0, "127.0.0.1")).toBe("127.0.0.1");
    expect((server.address() as AddressInfo).address).toBe("127.0.0.1");
    server.close();
  });
});
