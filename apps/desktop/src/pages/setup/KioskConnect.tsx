// The device's own screen (kiosk, opened at /?kiosk=1): "connect here" with the address and a QR
// code. Setup, keys and everyday use happen from a computer or phone, never typed on the device.
import { useEffect, useState } from "react";

interface ConnectInfo {
  urls: string[];
  qr: string | null;
  setupComplete: boolean;
  printer: string | null;
}

export const KIOSK_USE_HERE = "morphix-kiosk-use-here";

export function isKioskScreen(): boolean {
  if (typeof window === "undefined") return false;
  if (!new URLSearchParams(window.location.search).has("kiosk")) return false;
  try {
    return sessionStorage.getItem(KIOSK_USE_HERE) !== "1";
  } catch {
    return true;
  }
}

export function KioskConnect({ onUseHere }: { onUseHere: () => void }) {
  const [info, setInfo] = useState<ConnectInfo | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch("/api/connect", { cache: "no-store" });
        if (!r.ok) throw new Error(String(r.status));
        const j = (await r.json()) as ConnectInfo;
        if (alive) { setInfo(j); setError(false); }
      } catch {
        if (alive) setError(true);
      }
    };
    void load();
    const t = setInterval(load, 15_000); // addresses can change (Wi-Fi reconnects)
    return () => { alive = false; clearInterval(t); };
  }, []);

  const main = info?.urls[0];
  return (
    <div className="su-screen kiosk-connect">
      <div className="kc-wrap">
        <div className="su-brand"><span>Morphix</span></div>
        <h1 className="kc-title">{info?.setupComplete ? "Connect to Morphix" : "Set up Morphix from your computer or phone"}</h1>
        {main ? (
          <div className="kc-body">
            {info?.qr && <img className="kc-qr" src={info.qr} alt={`QR code for ${main}`} />}
            <div className="kc-text">
              <div className="kc-step">Scan the QR code, or open this address in a browser on the same network:</div>
              <div className="kc-url">{main}</div>
              {info!.urls.slice(1).map((u) => <div key={u} className="kc-alt">or {u}</div>)}
              <div className="kc-note">
                {info?.setupComplete
                  ? info.printer ? `Printer: ${info.printer}` : "No printer added yet: add one in Settings → System setup."
                  : "You'll choose an admin password, add your API keys and connect your printer there. Nothing needs to be typed on this screen."}
              </div>
            </div>
          </div>
        ) : (
          <div className="kc-step">{error ? "Morphix isn't answering yet…" : info ? "This machine isn't on a network yet. Connect it to Wi-Fi or Ethernet." : "Starting Morphix…"}</div>
        )}
        {info?.setupComplete && <button className="btn ghost kc-here" onClick={onUseHere}>Use Morphix on this screen</button>}
      </div>
    </div>
  );
}
