// How to reach this Morphix from another device: shown full screen on the device's own display
// (the kiosk "connect here" page) so setup happens on a computer or phone, not on the device.
import { hostname, networkInterfaces } from "node:os";
import QRCode from "qrcode";
import type { ConfigStore } from "@morphix/config";

export interface ConnectInfo {
  /** Best first: LAN IPv4 addresses, then <hostname>.local. */
  urls: string[];
  /** QR code (PNG data URL) for urls[0]. */
  qr: string | null;
  setupComplete: boolean;
  printer: string | null;
}

export function lanUrls(port: number, https: boolean, ifaces = networkInterfaces(), host = hostname()): string[] {
  const scheme = https ? "https" : "http";
  const ips: string[] = [];
  for (const list of Object.values(ifaces)) {
    for (const a of list ?? []) {
      if (a.family !== "IPv4" || a.internal || a.address.startsWith("169.254.")) continue;
      ips.push(a.address);
    }
  }
  const urls = [...new Set(ips)].map((ip) => `${scheme}://${ip}:${port}`);
  if (host && host !== "localhost") urls.push(`${scheme}://${host}.local:${port}`);
  return urls;
}

export function connectInfo(o: { port: number; https: boolean; store: ConfigStore }) {
  let cache: { key: string; qr: string | null } | null = null;
  return async (): Promise<ConnectInfo> => {
    const urls = lanUrls(o.port, o.https);
    const config = await o.store.load().catch(() => null);
    const active = config?.printers.find((p) => p.id === config.activePrinterId) ?? config?.printers[0];
    if (urls[0] && cache?.key !== urls[0]) cache = { key: urls[0], qr: await QRCode.toDataURL(urls[0], { margin: 1, width: 360 }).catch(() => null) };
    return { urls, qr: urls[0] ? cache?.qr ?? null : null, setupComplete: Boolean(config?.setupComplete), printer: active?.name ?? null };
  };
}
