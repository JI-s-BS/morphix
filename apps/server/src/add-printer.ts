// `server.cjs add-printer`: pick the printer in a terminal (the installer asks this). Only the
// non-secret connection values (address, serial number, port…) are asked here; access codes,
// passwords and API keys are entered on the setup page from a computer, never typed on the device.
//   add-printer                         interactive
//   add-printer --model <id> [--name N] [--set key=value ...]   non-interactive (scripts, tests)
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { PRINTERS, type PrinterModel } from "@morphix/catalog";
import { checkHost, checkPort, checkSerialPort, checkText, type ConfigStore, type ConfiguredPrinter } from "@morphix/config";
import { getDriver, type ConnectionField } from "@morphix/printer";

export interface PrinterAnswers {
  modelId: string;
  name?: string;
  /** Non-secret connection values by field key, as typed. */
  values: Record<string, string>;
}

/** Parses one typed value for a field. Returns the value or a problem sentence. */
export function fieldValue(f: ConnectionField, raw: string): { value?: string | number | boolean; problem?: string } {
  const v = raw.trim();
  if (v === "") {
    if (f.default !== undefined) return { value: f.default };
    return f.required ? { problem: `${f.label} is required.` } : {};
  }
  switch (f.kind) {
    case "host": { const p = checkHost(v, f.label); return p ? { problem: p } : { value: v }; }
    case "port": { const p = checkPort(Number(v), f.label); return p ? { problem: p } : { value: Number(v) }; }
    case "number": return Number.isFinite(Number(v)) ? { value: Number(v) } : { problem: `${f.label} must be a number.` };
    case "boolean": return /^(y|yes|true|1|on)$/i.test(v) ? { value: true } : /^(n|no|false|0|off)$/i.test(v) ? { value: false } : { problem: `${f.label}: answer yes or no.` };
    case "serial-port": { const p = checkSerialPort(v, f.label); return p ? { problem: p } : { value: v }; }
    default: { const p = checkText(v, f.label, { min: 1, max: 200 }); return p ? { problem: p } : { value: v }; }
  }
}

/** Adds (and selects) the printer. Throws an Error with a plain sentence on bad input. */
export async function addPrinter(store: ConfigStore, a: PrinterAnswers): Promise<{ printer: ConfiguredPrinter; secretFields: ConnectionField[] }> {
  const model = PRINTERS.find((m) => m.id === a.modelId);
  if (!model) throw new Error(`Unknown printer model "${a.modelId}".`);
  const driver = getDriver(model.driver);
  if (!driver) throw new Error(`This version of Morphix has no ${model.driver} driver for the ${model.brand} ${model.model}.`);
  const connection: ConfiguredPrinter["connection"] = {};
  for (const f of driver.fields) {
    if (f.kind === "secret") continue;
    const r = fieldValue(f, a.values[f.key] ?? "");
    if (r.problem) throw new Error(r.problem);
    if (r.value !== undefined) connection[f.key] = r.value;
  }
  const name = (a.name ?? "").trim() || `${model.brand} ${model.model}`;
  const p = checkText(name, "Printer name", { min: 1, max: 60 });
  if (p) throw new Error(p);
  const printer: ConfiguredPrinter = { id: randomBytes(6).toString("hex"), name, modelId: model.id, driver: model.driver, connection };
  const config = await store.load();
  config.printers.push(printer);
  config.activePrinterId = printer.id;
  await store.save(config);
  return { printer, secretFields: driver.fields.filter((f) => f.kind === "secret") };
}

function parseFlags(argv: string[]): PrinterAnswers | null {
  const i = argv.indexOf("--model");
  if (i < 0) return null;
  const a: PrinterAnswers = { modelId: argv[i + 1] ?? "", values: {} };
  for (let k = 0; k < argv.length; k++) {
    if (argv[k] === "--name") a.name = argv[k + 1];
    if (argv[k] === "--set") {
      const [key, ...rest] = (argv[k + 1] ?? "").split("=");
      if (key) a.values[key] = rest.join("=");
    }
  }
  return a;
}

/** Runs the command; returns the process exit code. */
export async function addPrinterCli(store: ConfigStore, argv: string[]): Promise<number> {
  const flags = parseFlags(argv);
  try {
    const answers = flags ?? (await askInTerminal());
    if (!answers) return 0;
    const { printer, secretFields } = await addPrinter(store, answers);
    console.log(`\nSaved: ${printer.name} (${printer.driver}).`);
    if (secretFields.length) {
      console.log(`Still needed, on the setup page from your computer: ${secretFields.map((f) => f.label).join(", ")}.`);
    }
    return 0;
  } catch (e) {
    console.error(`add-printer: ${(e as Error).message}`);
    return 1;
  }
}

async function askInTerminal(): Promise<PrinterAnswers | null> {
  if (!process.stdin.isTTY) {
    console.error("add-printer: no terminal to ask in; use --model <id> --set key=value, or add the printer on the setup page.");
    return null;
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const pick = async <T>(title: string, items: T[], label: (t: T) => string): Promise<T | null> => {
      console.log(`\n${title}`);
      items.forEach((t, n) => console.log(`  ${String(n + 1).padStart(2)}) ${label(t)}`));
      for (;;) {
        const a = (await rl.question("Number (Enter to skip): ")).trim();
        if (a === "") return null;
        const n = Number(a);
        if (Number.isInteger(n) && n >= 1 && n <= items.length) return items[n - 1];
        console.log(`Type a number from 1 to ${items.length}.`);
      }
    };
    const brands = [...new Set(PRINTERS.map((p) => p.brand))].sort((x, y) => x.localeCompare(y));
    const brand = await pick("Which brand is your printer?", brands, (b) => b);
    if (!brand) { console.log("Skipped. Add the printer later on the setup page."); return null; }
    const models = PRINTERS.filter((p) => p.brand === brand);
    const model = await pick(`Which ${brand}?`, models, (m: PrinterModel) => `${m.model}${m.verified === "tested" ? "" : "  (not yet tried on real hardware)"}`);
    if (!model) { console.log("Skipped. Add the printer later on the setup page."); return null; }
    const driver = getDriver(model.driver);
    if (!driver) { console.log(`No ${model.driver} driver in this version; add it later on the setup page.`); return null; }
    console.log(`\n${driver.name}: ${driver.description}`);
    console.log(`How to connect it: https://github.com/JI-s-BS/morphix/blob/main/${model.setupDoc}`);
    const values: Record<string, string> = {};
    for (const f of driver.fields) {
      if (f.kind === "secret") continue;
      for (;;) {
        if (f.help) console.log(`  ${f.help}`);
        const def = f.default !== undefined ? ` [${f.default}]` : f.required ? "" : " (optional)";
        const raw = await rl.question(`${f.label}${def}: `);
        const r = fieldValue(f, raw);
        if (r.problem) { console.log(`  ${r.problem}`); continue; }
        values[f.key] = raw;
        break;
      }
    }
    const name = await rl.question(`Name for this printer [${model.brand} ${model.model}]: `);
    return { modelId: model.id, name, values };
  } finally {
    rl.close();
  }
}
