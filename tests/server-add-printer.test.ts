import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createConfigStore } from "@morphix/config";
import { addPrinter, addPrinterCli, fieldValue } from "../apps/server/src/add-printer";

const store = async () => createConfigStore(await mkdtemp(join(tmpdir(), "morphix-addp-")));

describe("add-printer (installer: which printer is it?)", () => {
  it("saves the model and its non-secret fields, selects it, and leaves the access code for the setup page", async () => {
    const s = await store();
    const { printer, secretFields } = await addPrinter(s, { modelId: "bambu-p1s", values: { host: "192.168.1.40", serial: "01P00A123456789" } });
    expect(printer).toMatchObject({ name: "Bambu Lab P1S", modelId: "bambu-p1s", driver: "bambu-lan" });
    expect(printer.connection).toMatchObject({ host: "192.168.1.40", serial: "01P00A123456789", useAms: false });
    expect(printer.connection).not.toHaveProperty("accessCode");
    expect(secretFields.map((f) => f.key)).toContain("accessCode");
    const c = await s.load();
    expect(c.activePrinterId).toBe(printer.id);
    expect(c.printers).toHaveLength(1);
    expect(await s.secretStatus()).not.toHaveProperty(`printer:${printer.id}:accessCode`);
  });

  it("refuses an unknown model, a missing required field and a bad address", async () => {
    const s = await store();
    await expect(addPrinter(s, { modelId: "nope", values: {} })).rejects.toThrow(/Unknown printer model/);
    await expect(addPrinter(s, { modelId: "bambu-p1s", values: { serial: "x" } })).rejects.toThrow(/required/);
    await expect(addPrinter(s, { modelId: "bambu-p1s", values: { host: "not a host!", serial: "x" } })).rejects.toThrow();
  });

  it("parses typed values per field kind", () => {
    expect(fieldValue({ key: "p", label: "Port", kind: "port", required: false }, "7125")).toEqual({ value: 7125 });
    expect(fieldValue({ key: "p", label: "Port", kind: "port", required: false }, "99999").problem).toBeTruthy();
    expect(fieldValue({ key: "b", label: "AMS", kind: "boolean", required: false }, "yes")).toEqual({ value: true });
    expect(fieldValue({ key: "b", label: "AMS", kind: "boolean", required: false, default: false }, "")).toEqual({ value: false });
    expect(fieldValue({ key: "o", label: "Optional", kind: "text", required: false }, "")).toEqual({});
  });

  it("works without a terminal from flags (scripts) and fails cleanly", async () => {
    const s = await store();
    expect(await addPrinterCli(s, ["--model", "prusa-mk4", "--name", "Lab MK4", "--set", "host=10.0.0.5"])).toBe(0);
    expect((await s.load()).printers[0]).toMatchObject({ name: "Lab MK4", modelId: "prusa-mk4", driver: "prusalink", connection: { host: "10.0.0.5" } });
    expect(await addPrinterCli(s, ["--model", "prusa-mk4"])).toBe(1); // host is required
  });
});
